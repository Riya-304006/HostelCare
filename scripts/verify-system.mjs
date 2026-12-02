import { PrismaClient } from "@prisma/client";
import { spawn } from "child_process";
import fs from "fs/promises";
import path from "path";

const prisma = new PrismaClient();
const PORT = 3009;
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
      // console.error("Server stderr:", data.toString());
    });

    serverProcess.on("error", (err) => {
      reject(err);
    });

    // Timeout fallback
    setTimeout(() => {
      if (!started) {
        started = true;
        console.log(`✅ Assuming server is ready on port ${PORT}`);
        resolve();
      }
    }, 6000);
  });
}

function stopServer() {
  if (serverProcess) {
    serverProcess.kill();
    console.log("🛑 Test server stopped.");
  }
}

// Helper to make fetch calls with cookie tracking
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
      // Extract hostelcare_session cookie value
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

async function runTests() {
  console.log("\n=======================================================");
  console.log("  HOSTELCARE SYSTEM VERIFICATION & COMPLIANCE SUITE");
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

  const clientA = new TestClient(); // Student A
  const clientB = new TestClient(); // Student B (Isolation test)
  const clientWarden = new TestClient(); // Warden
  const clientOtherWarden = new TestClient(); // Warden for different hostel

  try {
    // Fetch hostel list
    const hostelRes = await clientA.request("/api/hostels");
    assert("Public Hostels API returns active hostels", hostelRes.status === 200 && hostelRes.data.hostels?.length > 0);
    const aryabhataHostel = hostelRes.data.hostels.find((h) => h.code === "BOYS-ARYABHATA");
    const sarojiniHostel = hostelRes.data.hostels.find((h) => h.code === "GIRLS-SAROJINI");

    // Clean up test students from prior runs for idempotency
    const testEmails = ["aarav.cs24@campus.edu", "devika.ee24@campus.edu", "test.studentA@campus.edu", "another.cs24@campus.edu"];
    const existingUsers = await prisma.user.findMany({
      where: { email: { in: testEmails } },
      select: { id: true },
    });
    for (const u of existingUsers) {
      // Deleting complaints cascades attachments, comments, statusHistory, eTAHistory, workOrders
      await prisma.complaint.deleteMany({ where: { studentId: u.id } });
      await prisma.user.delete({ where: { id: u.id } }).catch(() => {});
    }

    // -------------------------------------------------------------------
    // TEST 1: Student Registration Validation & Role Enforcement
    // -------------------------------------------------------------------
    console.log("\n[Test 1] Student Registration & Server Role Enforcement");

    // Attempt registration with mismatching passwords
    const badPass = await clientA.request("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Test Student A",
        rollNumber: "2024TEST01",
        email: "test.studentA@campus.edu",
        password: "Password123",
        passwordConfirm: "MismatchPass456",
        hostelType: "BOYS",
        hostelId: aryabhataHostel.id,
        floorNumber: "1st Floor",
        roomNumber: "101",
      }),
    });
    assert("Rejects registration when password confirmation mismatches (400)", badPass.status === 400);

    // Successful registration of Student A
    const regA = await clientA.request("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Aarav Sharma",
        rollNumber: "2024CS0099",
        email: "aarav.cs24@campus.edu",
        password: "Campus@2026Aarav",
        passwordConfirm: "Campus@2026Aarav",
        hostelType: "BOYS",
        hostelId: aryabhataHostel.id,
        floorNumber: "1st Floor",
        roomNumber: "B-105",
        mobileNumber: "9876543210",
      }),
    });
    assert("Registers Student A with role STUDENT and sets session cookie (201)", regA.status === 201 && clientA.cookie.includes("hostelcare_session"));

    // Attempt duplicate roll number registration
    const dupRoll = await clientB.request("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Another Person",
        rollNumber: "2024CS0099", // duplicate roll number
        email: "another.cs24@campus.edu",
        password: "Campus@2026Aarav",
        passwordConfirm: "Campus@2026Aarav",
        hostelType: "BOYS",
        hostelId: aryabhataHostel.id,
        floorNumber: "1st Floor",
        roomNumber: "B-106",
      }),
    });
    assert("Rejects duplicate roll number registration (409)", dupRoll.status === 409);

    // Register Student B (for isolation testing)
    const regB = await clientB.request("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Devika Rao",
        rollNumber: "2024EE0042",
        email: "devika.ee24@campus.edu",
        password: "Campus@2026Devika",
        passwordConfirm: "Campus@2026Devika",
        hostelType: "GIRLS",
        hostelId: sarojiniHostel.id,
        floorNumber: "3rd Floor",
        roomNumber: "C-302",
      }),
    });
    assert("Registers Student B successfully (201)", regB.status === 201);

    // -------------------------------------------------------------------
    // TEST 2: Login, Session Verification, and Logout
    // -------------------------------------------------------------------
    console.log("\n[Test 2] Authentication, Roles, and Session Management");

    const meA = await clientA.request("/api/auth/me");
    assert("Session cookie returns authenticated student profile", meA.status === 200 && meA.data.user.fullName === "Aarav Sharma");

    // Login as Warden for Aryabhata Block
    const wardenLogin = await clientWarden.request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "warden.aryabhata@campus.edu",
        password: "Campus@2026Secure",
        portal: "staff",
      }),
    });
    assert("Warden logs in successfully with redirect to /warden/dashboard", wardenLogin.status === 200 && wardenLogin.data.redirectTo === "/warden/dashboard");

    // Login as Warden for Sarojini Naidu Hall (Other hostel)
    await clientOtherWarden.request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "warden.sarojini@campus.edu",
        password: "Campus@2026Secure",
        portal: "staff",
      }),
    });

    // -------------------------------------------------------------------
    // TEST 3: Complaint Submission Without Attachments
    // -------------------------------------------------------------------
    console.log("\n[Test 3] Complaint Submission Without Attachments");

    const comp1 = await clientA.request("/api/complaints", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Study lamp socket sparking on touch",
        description: "The 3-pin wall socket near study desk sparks when lamp plug is inserted.",
        category: "ELECTRICITY",
        urgency: "HIGH",
        locationType: "ROOM",
        hostelId: aryabhataHostel.id,
      }),
    });
    assert("Student submits complaint without attachments (201)", comp1.status === 201);
    assert("Returns formatted complaintNumber (e.g. HC-2026-XXXX)", Boolean(comp1.data.complaint?.complaintNumber?.startsWith("HC-")));
    assert("Initial status is SUBMITTED", comp1.data.complaint?.status === "SUBMITTED");
    assert("Recorded location snapshot preserved", comp1.data.complaint?.recordedLocation?.includes("Aryabhata Block"));

    const complaintA_Id = comp1.data.complaint.id;

    // -------------------------------------------------------------------
    // TEST 4: Invalid Upload Rejections
    // -------------------------------------------------------------------
    console.log("\n[Test 4] Attachment Validation & Upload Security");

    // 1. Upload with invalid file format (.exe / fake mime)
    const fakeExeFormData = new FormData();
    const fakeExeBlob = new Blob(["MZ...fake executable content"], { type: "application/x-msdownload" });
    fakeExeFormData.append("files", fakeExeBlob, "malware.exe");

    const badExtRes = await clientA.request("/api/attachments", {
      method: "POST",
      body: fakeExeFormData,
    });
    assert("Rejects unsupported file format application/x-msdownload (400)", badExtRes.status === 400);

    // 2. Upload with mismatched magic bytes (claimed image/jpeg but corrupted/text bytes)
    const badBytesFormData = new FormData();
    const badBytesBlob = new Blob(["NOT_A_REAL_JPEG_HEADER"], { type: "image/jpeg" });
    badBytesFormData.append("files", badBytesBlob, "fake_image.jpg");

    const badBytesRes = await clientA.request("/api/attachments", {
      method: "POST",
      body: badBytesFormData,
    });
    assert("Rejects file with invalid magic bytes claiming to be image/jpeg (400)", badBytesRes.status === 400);

    // 3. Upload valid JPEG file (with genuine JPEG magic bytes: FF D8 FF E0 00 10 4A 46 49 46 00 01)
    const validJpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01, 0x00, 0x48]);
    const validJpegBlob = new Blob([validJpegBytes], { type: "image/jpeg" });

    const goodFormData = new FormData();
    goodFormData.append("files", validJpegBlob, "switch_board_photo.jpg");

    const goodUploadRes = await clientA.request("/api/attachments", {
      method: "POST",
      body: goodFormData,
    });
    assert("Accepts valid verified JPEG photo upload (200)", goodUploadRes.status === 200 && goodUploadRes.data.attachments?.length === 1);
    const uploadedAttachmentId = goodUploadRes.data.attachments?.[0]?.id;

    // -------------------------------------------------------------------
    // TEST 5: Complaint Submission With Valid Attachments
    // -------------------------------------------------------------------
    console.log("\n[Test 5] Complaint Submission With Attachments");

    const comp2 = await clientA.request("/api/complaints", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Bathroom pipe valve leaking under sink",
        description: "Significant drip under the basin; water pooling on the floor.",
        category: "PLUMBING",
        urgency: "NORMAL",
        locationType: "ROOM",
        attachmentIds: [uploadedAttachmentId],
      }),
    });
    assert("Creates complaint and links pre-uploaded attachment (201)", comp2.status === 201);
    const complaintWithAttachmentId = comp2.data.complaint.id;

    // -------------------------------------------------------------------
    // TEST 6: Duplicate Submission Prevention (Idempotency Key)
    // -------------------------------------------------------------------
    console.log("\n[Test 6] Duplicate Submission Prevention");

    const testIdempotencyKey = "IDEMP-KEY-TEST-" + Date.now();
    const firstSubmission = await clientA.request("/api/complaints", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Ceiling fan speed stuck on 5",
        description: "Regulator switch is jammed on max speed.",
        category: "ELECTRICITY",
        urgency: "LOW",
        locationType: "ROOM",
        idempotencyKey: testIdempotencyKey,
      }),
    });
    assert("Initial submission with idempotency key succeeds (201)", firstSubmission.status === 201, `status: ${firstSubmission.status}, data: ${JSON.stringify(firstSubmission.data)}`);

    // Repeated submission with same idempotency key
    const duplicateSubmission = await clientA.request("/api/complaints", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Ceiling fan speed stuck on 5",
        description: "Regulator switch is jammed on max speed.",
        category: "ELECTRICITY",
        urgency: "LOW",
        locationType: "ROOM",
        idempotencyKey: testIdempotencyKey,
      }),
    });
    assert("Second submission with same key is intercepted as duplicate", duplicateSubmission.data.isDuplicatePrevented === true);
    assert("Returns existing complaint ID without creating duplicate", duplicateSubmission.data.complaint.id === firstSubmission.data.complaint.id);

    // -------------------------------------------------------------------
    // TEST 7: Record and Attachment Isolation (Server-Side Access Control)
    // -------------------------------------------------------------------
    console.log("\n[Test 7] Server-Side Record & Attachment Isolation");

    // Student A accessing own complaint -> 200 OK
    const aAccessA = await clientA.request(`/api/complaints/${complaintWithAttachmentId}`);
    assert("Student A can access their own complaint (200)", aAccessA.status === 200);

    // Student B attempting to access Student A's complaint -> 403 Forbidden!
    const bAccessA = await clientB.request(`/api/complaints/${complaintWithAttachmentId}`);
    assert("Student B is denied access to Student A's complaint (403)", bAccessA.status === 403);

    // Student B attempting to download Student A's attachment -> 403 Forbidden!
    const bDownloadA = await clientB.request(`/api/attachments/${uploadedAttachmentId}`);
    assert("Student B is denied download of Student A's private attachment (403)", bDownloadA.status === 403);

    // Student A downloading own attachment -> 200 OK
    const aDownloadA = await clientA.request(`/api/attachments/${uploadedAttachmentId}`);
    assert("Student A can download their own attachment (200)", aDownloadA.status === 200);

    // Warden for Aryabhata (assigned hostel) accessing complaint -> 200 OK
    const wardenAccess = await clientWarden.request(`/api/complaints/${complaintWithAttachmentId}`);
    assert("Assigned hostel warden can access complaint (200)", wardenAccess.status === 200);

    // Warden for Sarojini Naidu Hall (different hostel) accessing complaint -> 403 Forbidden!
    const unassignedWardenAccess = await clientOtherWarden.request(`/api/complaints/${complaintWithAttachmentId}`);
    assert("Unassigned warden for a different hostel is denied access (403)", unassignedWardenAccess.status === 403);

    // -------------------------------------------------------------------
    // TEST 8: Location Snapshot Immutability on Profile Edit
    // -------------------------------------------------------------------
    console.log("\n[Test 8] Location Snapshot Immutability Verification");

    // Student A updates their profile room from B-105 to A-310
    const updateProfile = await clientA.request("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        roomNumber: "A-310",
        floorNumber: "3rd Floor",
        mobileNumber: "9998887776",
        emailNotifications: false,
        inAppNotifications: true,
      }),
    });
    assert("Student A updates profile room to A-310 (200)", updateProfile.status === 200);

    // Inspect previous complaint A -> verify historical snapshot still has room B-105
    const compA_Reloaded = await prisma.complaint.findUnique({
      where: { id: complaintA_Id },
    });
    assert("Historical complaint retains previous room snapshot B-105 (not mutated)", compA_Reloaded.roomSnapshot === "B-105");

    // -------------------------------------------------------------------
    // TEST 9: Persistent Database Verification
    // -------------------------------------------------------------------
    console.log("\n[Test 9] Data Persistence in Relational Storage");

    const totalDbComplaints = await prisma.complaint.count();
    const totalDbUsers = await prisma.user.count();
    const totalDbAttachments = await prisma.attachment.count();
    const totalDbAuditLogs = await prisma.auditLog.count();

    assert("Database has persistent complaints stored", totalDbComplaints >= 3);
    assert("Database has persistent users stored", totalDbUsers >= 4);
    assert("Database has persistent attachments stored", totalDbAttachments >= 1);
    assert("AuditLog table records activity", totalDbAuditLogs >= 3);

    console.log("\n=======================================================");
    const passedCount = results.filter((r) => r.passed).length;
    const failedCount = results.filter((r) => !r.passed).length;
    console.log(`  SUMMARY: ${passedCount} PASSED, ${failedCount} FAILED (${results.length} total tests)`);
    console.log("=======================================================\n");

    if (failedCount > 0) {
      process.exitCode = 1;
    }
  } catch (err) {
    console.error("Test execution encountered an error:", err);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
    stopServer();
  }
}

async function main() {
  await startServer();
  await wait(1000);
  await runTests();
}

main().catch((err) => {
  console.error("Fatal:", err);
  stopServer();
  process.exit(1);
});
