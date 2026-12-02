import { PrismaClient } from "@prisma/client";
import { spawn } from "child_process";

const prisma = new PrismaClient();
const PORT = 3011;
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

    serverProcess.on("error", (err) => {
      reject(err);
    });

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

async function runPart2Tests() {
  console.log("\n=======================================================");
  console.log("  HOSTELCARE PART 2: FULL LIFECYCLE VERIFICATION SUITE");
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

  const clientStudent = new TestClient();
  const clientWardenSarojini = new TestClient();
  const clientWardenAryabhata = new TestClient();
  const clientTechPlumbing = new TestClient();
  const clientTechElectric = new TestClient();

  try {
    // 1. Authenticate all participants
    console.log("[Auth] Authenticating student, wardens, and technicians...");

    const loginStudent = await clientStudent.request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "student.priya@campus.edu",
        password: "Campus@2026Secure",
        portal: "student",
      }),
    });
    assert("Student Priya logs in successfully", loginStudent.status === 200);

    const loginWardenS = await clientWardenSarojini.request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "warden.sarojini@campus.edu",
        password: "Campus@2026Secure",
        portal: "staff",
      }),
    });
    assert("Warden for Sarojini Naidu Hall logs in", loginWardenS.status === 200);

    const loginWardenA = await clientWardenAryabhata.request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "warden.aryabhata@campus.edu",
        password: "Campus@2026Secure",
        portal: "staff",
      }),
    });
    assert("Warden for Aryabhata Block logs in", loginWardenA.status === 200);

    const loginTechP = await clientTechPlumbing.request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "tech.plumbing@campus.edu",
        password: "Campus@2026Secure",
        portal: "staff",
      }),
    });
    assert("Technician Suresh Verma (Plumbing) logs in", loginTechP.status === 200);

    const techPlumbingId = loginTechP.data.user.id;

    const loginTechE = await clientTechElectric.request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "tech.electric@campus.edu",
        password: "Campus@2026Secure",
        portal: "staff",
      }),
    });
    assert("Technician Rajesh Kumar (Electricity) logs in", loginTechE.status === 200);

    // -------------------------------------------------------------------
    // STEP 1: Student Submits Complaint
    // -------------------------------------------------------------------
    console.log("\n[Step 1] Student Submits Complaint");
    const subRes = await clientStudent.request("/api/complaints", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Water geyser leaking hot water under basin",
        description: "Hot water is leaking from the pressure valve into the bathroom floor in Room A-204.",
        category: "PLUMBING",
        urgency: "NORMAL",
        locationType: "ROOM",
      }),
    });
    assert("Student submits complaint (status: SUBMITTED)", subRes.status === 201 && subRes.data.complaint?.status === "SUBMITTED");
    const complaintId = subRes.data.complaint.id;
    const complaintNumber = subRes.data.complaint.complaintNumber;

    // -------------------------------------------------------------------
    // STEP 2: Warden Reviews, Sets Estimate & Assigns Technician
    // -------------------------------------------------------------------
    console.log("\n[Step 2] Warden Reviews, Sets Estimate & Assigns Technician");

    // Scope check: Warden for Aryabhata attempts to assign Sarojini complaint -> Rejected!
    const unauthAssign = await clientWardenAryabhata.request(`/api/complaints/${complaintId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetStatus: "ASSIGNED",
        technicianId: techPlumbingId,
      }),
    });
    assert("Warden for a different hostel is denied assignment (403)", unauthAssign.status === 403);

    // Warden for Sarojini sets resolution estimate
    const targetETA = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
    const etaRes = await clientWardenSarojini.request(`/api/complaints/${complaintId}/estimate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        expectedResolutionDate: targetETA,
        reason: "Initial assessment based on plumbing parts availability",
      }),
    });
    assert("Warden sets initial resolution estimate", etaRes.status === 200);

    // Warden upgrades priority to HIGH
    const prioRes = await clientWardenSarojini.request(`/api/complaints/${complaintId}/priority`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        urgency: "HIGH",
        remarks: "Upgraded due to hot water leak burn hazard",
      }),
    });
    assert("Warden revises complaint priority to HIGH", prioRes.status === 200 && prioRes.data.complaint?.urgency === "HIGH");

    // Warden assigns technician Suresh Verma
    const assignRes = await clientWardenSarojini.request(`/api/complaints/${complaintId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetStatus: "ASSIGNED",
        technicianId: techPlumbingId,
        instructions: "Inspect pressure relief valve and replace Teflon sealing tape.",
      }),
    });
    assert("Warden assigns technician -> status becomes ASSIGNED", assignRes.status === 200 && assignRes.data.complaint?.status === "ASSIGNED");

    // -------------------------------------------------------------------
    // STEP 3: Technician Execution & Blocker Reporting
    // -------------------------------------------------------------------
    console.log("\n[Step 3] Technician Commences Work & Reports Blocker");

    // Unauthorized technician (Rajesh) attempts to start work -> Rejected!
    const unauthTechStart = await clientTechElectric.request(`/api/complaints/${complaintId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetStatus: "IN_PROGRESS",
      }),
    });
    assert("Unassigned technician is denied access (403)", unauthTechStart.status === 403);

    // Assigned technician Suresh starts work
    const startRes = await clientTechPlumbing.request(`/api/complaints/${complaintId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetStatus: "IN_PROGRESS",
      }),
    });
    assert("Assigned technician starts work -> status becomes IN_PROGRESS", startRes.status === 200 && startRes.data.complaint?.status === "IN_PROGRESS");

    // Technician reports a maintenance blocker
    const blockRes = await clientTechPlumbing.request(`/api/complaints/${complaintId}/blocker`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        isBlocked: true,
        blockerReason: "Hostel main cold-water inlet shut down for campus reservoir maintenance.",
      }),
    });
    assert("Technician reports blocker (status remains IN_PROGRESS)", blockRes.status === 200 && blockRes.data.complaint?.isBlocked === true);

    // Technician clears blocker
    const unblockRes = await clientTechPlumbing.request(`/api/complaints/${complaintId}/blocker`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        isBlocked: false,
      }),
    });
    assert("Technician clears blocker", unblockRes.status === 200 && unblockRes.data.complaint?.isBlocked === false);

    // -------------------------------------------------------------------
    // STEP 4: Technician Marks Resolved
    // -------------------------------------------------------------------
    console.log("\n[Step 4] Technician Marks Resolved with Mandatory Summary");

    // Attempt to mark resolved without summary -> Rejected!
    const missingSummRes = await clientTechPlumbing.request(`/api/complaints/${complaintId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetStatus: "RESOLVED",
        resolutionSummary: "",
      }),
    });
    assert("Rejects marking resolved without mandatory resolution summary (400)", missingSummRes.status === 400);

    // Mark resolved with valid summary
    const resolvedRes = await clientTechPlumbing.request(`/api/complaints/${complaintId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetStatus: "RESOLVED",
        resolutionSummary: "Replaced degraded 0.5-inch pressure release valve gasket and tightened brass union coupling.",
      }),
    });
    assert("Technician marks complaint RESOLVED with summary", resolvedRes.status === 200 && resolvedRes.data.complaint?.status === "RESOLVED");
    assert("Complaint is marked awaiting verification", resolvedRes.data.complaint?.isAwaitingVerification === true);

    // -------------------------------------------------------------------
    // STEP 5: Unauthorized Closure Rejection Check
    // -------------------------------------------------------------------
    console.log("\n[Step 5] Technician Cannot Close Complaint on Behalf of Student");

    const techCloseRes = await clientTechPlumbing.request(`/api/complaints/${complaintId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetStatus: "CLOSED",
      }),
    });
    assert("Technician is rejected when attempting to close ticket on behalf of student (400)", techCloseRes.status === 400);

    // -------------------------------------------------------------------
    // STEP 6: Student Reopens from RESOLVED (Cycle 1 -> Cycle 2)
    // -------------------------------------------------------------------
    console.log("\n[Step 6] Student Reopens from RESOLVED (Issue Not Fixed)");

    // Reopen without confirmation checkbox -> Rejected
    const badReopen1 = await clientStudent.request(`/api/complaints/${complaintId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetStatus: "REOPENED",
        reopenReason: "Still dripping slowly",
        confirmUnresolved: false,
      }),
    });
    assert("Rejects reopen when confirmation checkbox is unchecked (400)", badReopen1.status === 400);

    // Valid reopen
    const reopenRes1 = await clientStudent.request(`/api/complaints/${complaintId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetStatus: "REOPENED",
        reopenReason: "Small drip resumed once geyser reached maximum temperature of 70C.",
        confirmUnresolved: true,
      }),
    });
    assert("Student reopens complaint -> status becomes REOPENED", reopenRes1.status === 200 && reopenRes1.data.complaint?.status === "REOPENED");
    assert("Reopen count incremented to 1", reopenRes1.data.complaint?.reopenCount === 1);
    assert("Current work cycle incremented to 2", reopenRes1.data.complaint?.currentCycle === 2);

    // -------------------------------------------------------------------
    // STEP 7: Warden Reassigns Cycle 2 & Revises Estimate
    // -------------------------------------------------------------------
    console.log("\n[Step 7] Warden Reassigns Reopened Complaint & Revises Estimate");

    // Revising estimate without reason -> Rejected
    const badReviseETA = await clientWardenSarojini.request(`/api/complaints/${complaintId}/estimate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        expectedResolutionDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        reason: "", // missing mandatory revision reason
      }),
    });
    assert("Rejects ETA revision when justification reason is missing (400)", badReviseETA.status === 400);

    // Valid ETA revision
    const revisedETADate = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const goodReviseETA = await clientWardenSarojini.request(`/api/complaints/${complaintId}/estimate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        expectedResolutionDate: revisedETADate,
        reason: "Secondary inspection scheduled with high-temperature silicone seal kit",
      }),
    });
    assert("Warden revises ETA with mandatory reason", goodReviseETA.status === 200);

    // Warden reassigns technician for Cycle 2
    const reassignRes = await clientWardenSarojini.request(`/api/complaints/${complaintId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetStatus: "ASSIGNED",
        technicianId: techPlumbingId,
        instructions: "Reopened ticket: fit high-temp silicone seal rated for 90C.",
      }),
    });
    assert("Warden assigns Cycle 2 -> status becomes ASSIGNED", reassignRes.status === 200 && reassignRes.data.complaint?.status === "ASSIGNED");

    // -------------------------------------------------------------------
    // STEP 8: Technician Completes Cycle 2 & Student Verifies & Closes
    // -------------------------------------------------------------------
    console.log("\n[Step 8] Technician Completes Cycle 2 & Student Verifies and Closes");

    await clientTechPlumbing.request(`/api/complaints/${complaintId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetStatus: "IN_PROGRESS" }),
    });

    const resCycle2 = await clientTechPlumbing.request(`/api/complaints/${complaintId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetStatus: "RESOLVED",
        resolutionSummary: "Installed high-temp heat-resistant silicone gasket rated for 90C; tested under peak water pressure with zero leakage.",
      }),
    });
    assert("Technician marks Cycle 2 RESOLVED", resCycle2.status === 200);

    // Student confirms fixed and closes
    const closeRes = await clientStudent.request(`/api/complaints/${complaintId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetStatus: "CLOSED",
        feedbackRating: 5,
        feedbackComments: "Second repair was completely successful. Very prompt response from warden and technician.",
      }),
    });
    assert("Student confirms fixed and closes ticket -> status becomes CLOSED", closeRes.status === 200 && closeRes.data.complaint?.status === "CLOSED");

    // -------------------------------------------------------------------
    // STEP 9: Student Reopens from CLOSED
    // -------------------------------------------------------------------
    console.log("\n[Step 9] Student Reopens from CLOSED");

    const reopenFromClosed = await clientStudent.request(`/api/complaints/${complaintId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetStatus: "REOPENED",
        reopenReason: "Small drip recurred after 2 days of regular use.",
        confirmUnresolved: true,
      }),
    });
    assert("Student reopens from CLOSED -> status becomes REOPENED", reopenFromClosed.status === 200 && reopenFromClosed.data.complaint?.status === "REOPENED");
    assert("Reopen count is now 2", reopenFromClosed.data.complaint?.reopenCount === 2);
    assert("Current work cycle is now 3", reopenFromClosed.data.complaint?.currentCycle === 3);

    // -------------------------------------------------------------------
    // STEP 10: Comments and Internal Notes Isolation
    // -------------------------------------------------------------------
    console.log("\n[Step 10] Comments and Internal Notes Isolation");

    // Warden posts internal note
    const wardenInternal = await clientWardenSarojini.request(`/api/complaints/${complaintId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: "INTERNAL WARDEN NOTE: If issue recurs again, recommend full geyser replacement under warranty.",
        isInternal: true,
      }),
    });
    assert("Warden posts internal note (isInternal: true)", wardenInternal.status === 201 && wardenInternal.data.comment?.isInternal === true);

    // Student posts public comment
    const studentComment = await clientStudent.request(`/api/complaints/${complaintId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: "Thank you for looking into this, please let me know when technician will visit.",
        isInternal: false,
      }),
    });
    assert("Student posts public comment", studentComment.status === 201);

    // Student attempts to fetch comments -> Internal note MUST NOT be returned!
    const studentFetchComments = await clientStudent.request(`/api/complaints/${complaintId}/comments`);
    const studentSeesInternal = studentFetchComments.data.comments?.some((c) => c.isInternal === true);
    assert("Internal notes are completely filtered out from student view", studentSeesInternal === false);

    // Warden fetches comments -> Can see both internal note and public comment
    const wardenFetchComments = await clientWardenSarojini.request(`/api/complaints/${complaintId}/comments`);
    const wardenSeesInternal = wardenFetchComments.data.comments?.some((c) => c.isInternal === true);
    assert("Warden can access internal notes and student comments", wardenSeesInternal === true);

    // -------------------------------------------------------------------
    // STEP 11: Work Cycle and History Preservation
    // -------------------------------------------------------------------
    console.log("\n[Step 11] Work Cycle and Complete History Preservation");

    const fullComplaintRes = await clientWardenSarojini.request(`/api/complaints/${complaintId}`);
    const compData = fullComplaintRes.data.complaint;

    assert("Complaint retains all work order records across cycles", compData.workOrders?.length >= 2);
    assert("Status history recorded all transitions", compData.statusHistory?.length >= 8);
    assert("ETA history recorded all target adjustments with reasons", compData.etaHistory?.length >= 2);

    // -------------------------------------------------------------------
    // STEP 12: Warden CSV Export
    // -------------------------------------------------------------------
    console.log("\n[Step 12] Warden CSV Export & Hostel Boundaries");

    const csvRes = await clientWardenSarojini.request("/api/warden/export");
    assert("CSV export endpoint returns 200 with text/csv header", csvRes.status === 200 && csvRes.headers.get("content-type")?.includes("text/csv"));
    assert("CSV export includes the complaint number", csvRes.data.includes(complaintNumber));
    assert("CSV export does NOT leak internal staff notes", !csvRes.data.includes("INTERNAL WARDEN NOTE"));

    // -------------------------------------------------------------------
    // STEP 13: Real Metrics Calculation Check
    // -------------------------------------------------------------------
    console.log("\n[Step 13] Real Resolution Metrics Compilation");

    const statsRes = await clientWardenSarojini.request("/api/warden/stats");
    assert("Stats API returns genuine computed resolution metrics", statsRes.status === 200 && statsRes.data.resolutionMetrics !== undefined);
    assert("Category breakdown reflects database records", typeof statsRes.data.categoryCounts?.PLUMBING === "number");

    console.log("\n=======================================================");
    const passed = results.filter((r) => r.passed).length;
    const failed = results.filter((r) => !r.passed).length;
    console.log(`  PART 2 SUMMARY: ${passed} PASSED, ${failed} FAILED (${results.length} total checks)`);
    console.log("=======================================================\n");

    if (failed > 0) process.exitCode = 1;
  } catch (err) {
    console.error("Test execution failed:", err);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
    stopServer();
  }
}

async function main() {
  await startServer();
  await wait(1000);
  await runPart2Tests();
}

main().catch((err) => {
  console.error("Fatal:", err);
  stopServer();
  process.exit(1);
});
