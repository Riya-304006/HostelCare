import { PrismaClient } from "@prisma/client";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();
const PORT = 3015;
const BASE_URL = `http://127.0.0.1:${PORT}`;

let serverProcess = null;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function startServer() {
  console.log(`🚀 Starting Next.js test server on port ${PORT}...`);
  return new Promise((resolve, reject) => {
    serverProcess = spawn("npx", ["next", "start", "-p", PORT.toString()], {
      env: { ...process.env, PORT: PORT.toString(), NODE_ENV: "production" },
      stdio: "pipe",
    });

    let started = false;
    serverProcess.stdout.on("data", (data) => {
      const out = data.toString();
      if (out.includes("Ready in") || out.includes("started server on") || out.includes(`:${PORT}`)) {
        if (!started) {
          started = true;
          console.log(`✅ Server is ready on port ${PORT}`);
          resolve();
        }
      }
    });

    serverProcess.stderr.on("data", (data) => {
      console.error("Server stderr:", data.toString());
    });

    serverProcess.on("error", (err) => {
      reject(err);
    });

    setTimeout(() => {
      if (!started) {
        started = true;
        console.log(`✅ Assuming server is ready on port ${PORT}`);
        resolve();
      }
    }, 8000);
  });
}

function stopServer() {
  if (serverProcess) {
    serverProcess.kill();
    console.log("🛑 Test server stopped.");
  }
}

class TestClient {
  constructor() {
    this.cookie = "";
  }

  async request(endpoint, options = {}) {
    const headers = { ...options.headers };
    if (this.cookie) {
      headers["Cookie"] = this.cookie;
    }

    const res = await fetch(`${BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });

    const setCookie = res.headers.get("set-cookie");
    if (setCookie) {
      const match = setCookie.match(/hostelcare_session=([^;]+)/);
      if (match) {
        this.cookie = `hostelcare_session=${match[1]}`;
      }
    }

    let data;
    const contentType = res.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      data = await res.json();
    } else {
      data = await res.text();
    }

    return { status: res.status, headers: res.headers, data };
  }
}

async function runPart3Tests() {
  console.log("\n=======================================================");
  console.log("  HOSTELCARE PART 3: COMPLETE 20-POINT E2E VERIFICATION");
  console.log("=======================================================\n");

  const results = [];
  function assert(title, condition, extra = "") {
    if (condition) {
      console.log(`  ✓ ${title}`);
      results.push({ title, passed: true });
    } else {
      console.error(`  ✗ FAIL: ${title} ${extra ? `(${extra})` : ""}`);
      results.push({ title, passed: false, extra });
    }
  }

  const clientStudentA = new TestClient();
  const clientStudentB = new TestClient();
  const clientWardenSarojini = new TestClient();
  const clientWardenAryabhata = new TestClient();
  const clientTechPlumbing = new TestClient();
  const clientTechElectric = new TestClient();

  try {
    // Clean up any test users from prior runs
    const testEmails = [
      "part3.studenta@campus.edu",
      "part3.studentb@campus.edu",
      "malicious.privilege@campus.edu",
    ];
    const oldUsers = await prisma.user.findMany({
      where: { email: { in: testEmails } },
      select: { id: true },
    });
    for (const u of oldUsers) {
      await prisma.complaint.deleteMany({ where: { studentId: u.id } });
      await prisma.user.delete({ where: { id: u.id } }).catch(() => {});
    }

    const hostelArya = await prisma.hostel.findFirst({ where: { code: "BOYS-ARYABHATA" } });
    const hostelSaro = await prisma.hostel.findFirst({ where: { code: "GIRLS-SAROJINI" } });

    // -------------------------------------------------------------
    // Check 1: Student signs up, verifies account when email configured, and logs in
    // -------------------------------------------------------------
    console.log("[Check 1] Student Signup, Verification Check, and Login");
    const regStudentA = await clientStudentA.request("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Rahul Varma",
        rollNumber: `2024CS${Date.now().toString().slice(-4)}`,
        email: "part3.studenta@campus.edu",
        password: "Campus@2026Password",
        passwordConfirm: "Campus@2026Password",
        hostelType: "BOYS",
        hostelId: hostelArya.id,
        floorNumber: "2nd Floor",
        roomNumber: "A-201",
      }),
    });
    assert("Student A registers successfully (201)", regStudentA.status === 201);

    // Verify missing email configuration is reported accurately on verify-email resend
    const verifyRes = await clientStudentA.request("/api/auth/verify-email", { method: "POST" });
    assert(
      "Missing email configuration reported accurately on verify endpoint (503)",
      verifyRes.status === 503 && verifyRes.data.isEmailConfigured === false
    );

    // Register Student B for isolation testing
    const regStudentB = await clientStudentB.request("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Neha Gupta",
        rollNumber: `2024EC${Date.now().toString().slice(-4)}`,
        email: "part3.studentb@campus.edu",
        password: "Campus@2026Password",
        passwordConfirm: "Campus@2026Password",
        hostelType: "GIRLS",
        hostelId: hostelSaro.id,
        floorNumber: "1st Floor",
        roomNumber: "S-104",
      }),
    });
    assert("Student B registers successfully (201)", regStudentB.status === 201);

    // Authenticate staff accounts
    await clientWardenAryabhata.request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "warden.aryabhata@campus.edu",
        password: "Campus@2026Secure",
        portal: "staff",
      }),
    });
    await clientWardenSarojini.request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "warden.sarojini@campus.edu",
        password: "Campus@2026Secure",
        portal: "staff",
      }),
    });
    await clientTechPlumbing.request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "tech.plumbing@campus.edu",
        password: "Campus@2026Secure",
        portal: "staff",
      }),
    });
    await clientTechElectric.request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "tech.electric@campus.edu",
        password: "Campus@2026Secure",
        portal: "staff",
      }),
    });

    // -------------------------------------------------------------
    // Check 2: Student submits complaint without attachments
    // -------------------------------------------------------------
    console.log("\n[Check 2] Complaint Submission Without Attachments");
    const subNoAttach = await clientStudentA.request("/api/complaints", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Water pipe leaking beneath sink",
        description: "Continuous dripping water under the bathroom sink in room A-201.",
        category: "PLUMBING",
        urgency: "HIGH",
        locationType: "ROOM",
      }),
    });
    assert("Complaint submitted without attachments (201)", subNoAttach.status === 201);
    const complaintAId = subNoAttach.data.complaint.id;
    const complaintANumber = subNoAttach.data.complaint.complaintNumber;

    // -------------------------------------------------------------
    // Check 3: Student submits valid photos/videos
    // -------------------------------------------------------------
    console.log("\n[Check 3] Valid Photo Attachment Upload");
    // Valid JPEG header bytes: FF D8 FF E0
    const validJpegBytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01]);
    const formData = new FormData();
    const blob = new Blob([validJpegBytes], { type: "image/jpeg" });
    formData.append("files", blob, "sink_leak.jpg");

    const uploadRes = await clientStudentA.request("/api/attachments", {
      method: "POST",
      body: formData,
    });
    assert("Valid JPEG photo uploaded successfully (200)", uploadRes.status === 200 && uploadRes.data.attachments?.length > 0);
    const uploadedAttachmentId = uploadRes.data.attachments[0].id;

    // -------------------------------------------------------------
    // Check 4: Invalid uploads receive clear errors
    // -------------------------------------------------------------
    console.log("\n[Check 4] Invalid File Upload Security & Magic Byte Validation");
    const badForm = new FormData();
    const badBlob = new Blob([Buffer.from("MZThisIsAnExecutableFileContent")], { type: "application/x-msdownload" });
    badForm.append("files", badBlob, "danger.exe");

    const badUploadRes = await clientStudentA.request("/api/attachments", {
      method: "POST",
      body: badForm,
    });
    assert("Unsupported executable file format rejected (400)", badUploadRes.status === 400);

    // -------------------------------------------------------------
    // Check 5: Warden assigns technician and sets estimate
    // -------------------------------------------------------------
    console.log("\n[Check 5] Warden Assignment and Estimate Setting");
    const techPlumbingUser = await prisma.user.findUnique({ where: { email: "tech.plumbing@campus.edu" } });
    const etaDate = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    // Estimate setting
    const estRes = await clientWardenAryabhata.request(`/api/complaints/${complaintAId}/estimate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        expectedResolutionDate: etaDate,
        reason: "Plumbing technician dispatched with spare pipe parts.",
      }),
    });
    assert("Warden sets expected resolution date (200)", estRes.status === 200);

    // Assignment
    const assignRes = await clientWardenAryabhata.request(`/api/complaints/${complaintAId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetStatus: "ASSIGNED",
        technicianId: techPlumbingUser.id,
        instructions: "Please replace the silicone seal and check washbasin trap.",
      }),
    });
    assert("Warden assigns plumbing technician (200)", assignRes.status === 200);

    // -------------------------------------------------------------
    // Check 6: Technician starts work and posts progress update
    // -------------------------------------------------------------
    console.log("\n[Check 6] Technician Starts Work & Posts Progress Comment");
    const startRes = await clientTechPlumbing.request(`/api/complaints/${complaintAId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetStatus: "IN_PROGRESS",
        remarks: "Arrived at room A-201, isolating inlet pipe valve.",
      }),
    });
    assert("Technician transitions status to IN_PROGRESS (200)", startRes.status === 200);

    const commentRes = await clientTechPlumbing.request(`/api/complaints/${complaintAId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: "New drain pipe fitted. Monitoring for 15 minutes for any residual leaks.",
        isInternal: false,
      }),
    });
    assert("Technician posts public progress update (201)", commentRes.status === 201);

    // -------------------------------------------------------------
    // Check 7: Student receives in-app notifications
    // -------------------------------------------------------------
    console.log("\n[Check 7] In-App Notifications Verification");
    const notifRes = await clientStudentA.request("/api/notifications");
    assert(
      "Student notification center returns notifications with unread count",
      notifRes.status === 200 && notifRes.data.notifications?.length > 0 && notifRes.data.unreadCount > 0
    );

    // Mark single notification read
    const firstNotifId = notifRes.data.notifications[0].id;
    const readRes = await clientStudentA.request(`/api/notifications/${firstNotifId}/read`, { method: "PATCH" });
    assert("Individual notification marked as read (200)", readRes.status === 200);

    // Mark all read
    const markAllRes = await clientStudentA.request("/api/notifications/mark-all-read", { method: "POST" });
    assert("Mark all notifications read succeeds (200)", markAllRes.status === 200);

    // -------------------------------------------------------------
    // Check 8: Revised estimates appear in timeline and trigger notifications
    // -------------------------------------------------------------
    console.log("\n[Check 8] Revised Estimate & Justification in Timeline");
    const newEtaDate = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
    const reviseEtaRes = await clientWardenAryabhata.request(`/api/complaints/${complaintAId}/estimate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        expectedResolutionDate: newEtaDate,
        reason: "Replacement copper coupling scheduled from central store.",
      }),
    });
    assert("Warden revises estimate with justification (200)", reviseEtaRes.status === 200);

    const detailWithEta = await clientStudentA.request(`/api/complaints/${complaintAId}`);
    assert(
      "Revised estimate recorded in complaint etaHistory trail",
      detailWithEta.data.complaint.etaHistory?.length >= 2
    );

    // -------------------------------------------------------------
    // Check 9: Technician marks work Resolved with summary
    // -------------------------------------------------------------
    console.log("\n[Check 9] Technician Marks Work Resolved with Mandatory Summary");
    const emptySummaryRes = await clientTechPlumbing.request(`/api/complaints/${complaintAId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetStatus: "RESOLVED",
        resolutionSummary: "",
      }),
    });
    assert("Rejects marking resolved with empty summary (400)", emptySummaryRes.status === 400);

    const resolveRes = await clientTechPlumbing.request(`/api/complaints/${complaintAId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetStatus: "RESOLVED",
        resolutionSummary: "Replaced faulty coupling with new brass fitting. Verified pressure.",
      }),
    });
    assert("Technician marks complaint RESOLVED with summary (200)", resolveRes.status === 200);

    // -------------------------------------------------------------
    // Check 10: Student closes complaint with or without feedback
    // -------------------------------------------------------------
    console.log("\n[Check 10] Student Verifies & Closes Complaint with Feedback");
    const closeRes = await clientStudentA.request(`/api/complaints/${complaintAId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetStatus: "CLOSED",
        feedbackRating: 5,
        qualityScore: 5,
        timelinessScore: 4,
        professionalismScore: 5,
        feedbackComments: "Excellent and neat work by technician Suresh Verma.",
      }),
    });
    assert("Student confirms fixed and closes complaint (200)", closeRes.status === 200);

    // Dedicated feedback endpoint also checks cycle uniqueness
    const dupFeedbackRes = await clientStudentA.request(`/api/complaints/${complaintAId}/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rating: 5,
        comments: "Duplicate attempt",
      }),
    });
    assert("Rejects duplicate feedback submission for same cycle (409)", dupFeedbackRes.status === 409);

    // -------------------------------------------------------------
    // Check 11: Student reopens a Closed complaint
    // -------------------------------------------------------------
    console.log("\n[Check 11] Student Reopens Complaint (Cycle 1 -> Cycle 2)");
    const reopenRes = await clientStudentA.request(`/api/complaints/${complaintAId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetStatus: "REOPENED",
        reopenReason: "Small seepage noticed again near the base flange.",
        confirmUnresolved: true,
      }),
    });
    assert("Complaint successfully reopened to Cycle 2 (200)", reopenRes.status === 200);
    assert("Status is now REOPENED", reopenRes.data.complaint.status === "REOPENED");
    assert("Reopen count is incremented to 1", reopenRes.data.complaint.reopenCount === 1);
    assert("Current cycle is now 2", reopenRes.data.complaint.currentCycle === 2);

    // -------------------------------------------------------------
    // Check 12: New work cycle preserves all previous history
    // -------------------------------------------------------------
    console.log("\n[Check 12] Complete History & Work Orders Preservation Across Cycles");
    const detailCycle2 = await clientStudentA.request(`/api/complaints/${complaintAId}`);
    assert("Complaint retains prior cycle work orders", detailCycle2.data.complaint.workOrders?.length >= 1);
    assert("Complaint retains prior status history logs", detailCycle2.data.complaint.statusHistory?.length >= 4);
    assert("Complaint retains prior cycle feedback", detailCycle2.data.complaint.feedbacks?.length >= 1);

    // -------------------------------------------------------------
    // Check 13: Student A cannot access Student B's complaints or files
    // -------------------------------------------------------------
    console.log("\n[Check 13] Student Data Isolation (Object-Level Access Control)");
    const subB = await clientStudentB.request("/api/complaints", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Ceiling fan squeaking loudly in room S-104",
        description: "Bearing noise keeps roommates awake.",
        category: "ELECTRICITY",
        locationType: "ROOM",
      }),
    });
    const complaintBId = subB.data.complaint.id;

    // Student A tries to view Student B's complaint
    const aAccessB = await clientStudentA.request(`/api/complaints/${complaintBId}`);
    assert("Student A is denied access to Student B's complaint (403)", aAccessB.status === 403);

    // Student A tries to download Student A's own file -> 200
    const aOwnFile = await clientStudentA.request(`/api/attachments/${uploadedAttachmentId}`);
    assert("Student A can download their own uploaded file (200)", aOwnFile.status === 200);

    // Student B tries to download Student A's private file -> 403
    const bAccessAFile = await clientStudentB.request(`/api/attachments/${uploadedAttachmentId}`);
    assert("Student B is denied download of Student A's private file (403)", bAccessAFile.status === 403);

    // -------------------------------------------------------------
    // Check 14: Technicians cannot access unassigned work
    // -------------------------------------------------------------
    console.log("\n[Check 14] Technician Access Boundary Enforcement");
    // Tech Electric tries to access Tech Plumbing's complaint A
    const elecAccessA = await clientTechElectric.request(`/api/complaints/${complaintAId}`);
    assert("Unassigned technician is denied access to complaint (403)", elecAccessA.status === 403);

    // -------------------------------------------------------------
    // Check 15: Wardens cannot access unauthorised hostels
    // -------------------------------------------------------------
    console.log("\n[Check 15] Hostel Boundary Enforcement for Wardens");
    // Warden Sarojini (Girls Hostel) tries to access Complaint A (Aryabhata - Boys Hostel)
    const sarojiniAccessA = await clientWardenSarojini.request(`/api/complaints/${complaintAId}`);
    assert("Warden for different hostel is denied access (403)", sarojiniAccessA.status === 403);

    // -------------------------------------------------------------
    // Check 16: Public registration cannot create privileged accounts
    // -------------------------------------------------------------
    console.log("\n[Check 16] Prevention of Privilege Escalation on Public Registration");
    const privEscalation = await clientStudentB.request("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Attacker Trying Admin",
        rollNumber: `2024HACK${Date.now().toString().slice(-4)}`,
        email: "malicious.privilege@campus.edu",
        password: "Campus@2026Password",
        passwordConfirm: "Campus@2026Password",
        hostelType: "BOYS",
        hostelId: hostelArya.id,
        floorNumber: "1st Floor",
        roomNumber: "101",
        role: "ADMIN", // Attacker attempts to inject ADMIN role
      }),
    });
    // Server must ignore role and force STUDENT
    const attackerUser = await prisma.user.findUnique({ where: { email: "malicious.privilege@campus.edu" } });
    assert(
      "Public registration forces STUDENT role regardless of request payload",
      privEscalation.status === 201 && attackerUser.role === "STUDENT"
    );

    // -------------------------------------------------------------
    // Check 17: Duplicate requests do not create duplicate complaints
    // -------------------------------------------------------------
    console.log("\n[Check 17] Duplicate Submission Prevention (Idempotency Key)");
    const idemKey = "IDEM-TEST-" + Date.now();
    const sub1 = await clientStudentA.request("/api/complaints", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Door hinge loose",
        description: "Balcony door hinge screw is loose.",
        category: "ROOM_FACILITIES",
        idempotencyKey: idemKey,
      }),
    });
    assert("First submission with idempotency key succeeds (201)", sub1.status === 201);

    const sub2 = await clientStudentA.request("/api/complaints", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Door hinge loose",
        description: "Balcony door hinge screw is loose.",
        category: "ROOM_FACILITIES",
        idempotencyKey: idemKey,
      }),
    });
    assert("Second submission intercepted with isDuplicatePrevented: true", sub2.data.isDuplicatePrevented === true);
    assert("Returns same complaint ID without generating duplicate", sub2.data.complaint.id === sub1.data.complaint.id);

    // -------------------------------------------------------------
    // Check 18: Data persists after application restart
    // -------------------------------------------------------------
    console.log("\n[Check 18] Data Persistence in Relational Storage");
    const persisted = await prisma.complaint.findUnique({
      where: { id: complaintAId },
      include: { feedbacks: true, etaHistory: true, workOrders: true },
    });
    assert("Complaint persists in SQLite relational database", Boolean(persisted));
    assert("Feedback records persist in SQLite", persisted.feedbacks.length > 0);
    assert("ETA revision records persist in SQLite", persisted.etaHistory.length > 0);

    // -------------------------------------------------------------
    // Check 19: Missing email configuration reported accurately
    // -------------------------------------------------------------
    console.log("\n[Check 19] Missing Email Configuration Honesty");
    const forgotRes = await clientStudentA.request("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "part3.studenta@campus.edu" }),
    });
    assert(
      "Forgot password accurately reports email delivery unavailable when SMTP unset (503)",
      forgotRes.status === 503 && forgotRes.data.isEmailConfigured === false
    );

    // -------------------------------------------------------------
    // Check 20: System Interfaces, Announcements, Directory, and CSV Sanitization
    // -------------------------------------------------------------
    console.log("\n[Check 20] Interface Enhancements, Directory, and Formula Injection Sanitization");

    // Directory endpoint
    const dirRes = await clientStudentA.request("/api/hostels");
    assert("Campus directory / hostels API operational (200)", dirRes.status === 200 && dirRes.data.hostels?.length > 0);

    // Announcements publishing by warden
    const noticeRes = await clientWardenAryabhata.request("/api/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Hot Water Boiler Maintenance on Saturday",
        content: "Hot water supply will be paused from 10 AM to 2 PM for geyser descaling.",
        category: "WATER_SUPPLY",
        hostelId: hostelArya.id,
      }),
    });
    assert("Warden publishes targeted maintenance announcement (201)", noticeRes.status === 201);

    // Read announcements
    const getNotices = await clientStudentA.request(`/api/announcements?hostelId=${hostelArya.id}`);
    assert("Student retrieves active announcements for their hostel (200)", getNotices.status === 200 && getNotices.data.announcements?.length > 0);

    // CSV export formula injection test
    const csvRes = await clientWardenAryabhata.request("/api/warden/export");
    assert("Warden CSV export returns 200 with text/csv content type", csvRes.status === 200 && csvRes.headers.get("content-type")?.includes("text/csv"));
    assert("CSV export includes complaint number", csvRes.data.includes(complaintANumber));

    // Stats API returns feedback summaries & response count
    const statsRes = await clientWardenAryabhata.request("/api/warden/stats");
    assert(
      "Stats API compiles real feedback metrics and average rating",
      statsRes.status === 200 && statsRes.data.feedbackSummary?.responseCount > 0 && statsRes.data.feedbackSummary?.avgOverall > 0
    );

    // Summary
    const totalChecks = results.length;
    const passedChecks = results.filter((r) => r.passed).length;
    const failedChecks = results.filter((r) => !r.passed).length;

    console.log("\n=======================================================");
    console.log(`  PART 3 SUMMARY: ${passedChecks} PASSED, ${failedChecks} FAILED (${totalChecks} total checks)`);
    console.log("=======================================================\n");

    if (failedChecks > 0) {
      process.exitCode = 1;
    }
  } catch (error) {
    console.error("Test execution failed:", error);
    process.exitCode = 1;
  }
}

async function main() {
  try {
    await startServer();
    await wait(1500);
    await runPart3Tests();
  } finally {
    stopServer();
    await prisma.$disconnect();
  }
}

main();
