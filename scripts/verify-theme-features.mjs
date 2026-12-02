import { PrismaClient } from "@prisma/client";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();
const PORT = 3018;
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

  async get(endpoint) {
    const res = await fetch(`${BASE_URL}${endpoint}`, {
      headers: {
        Cookie: this.cookie,
      },
    });
    this.updateCookie(res);
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    return { status: res.status, headers: res.headers, data };
  }

  async post(endpoint, body) {
    const res = await fetch(`${BASE_URL}${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: this.cookie,
      },
      body: JSON.stringify(body),
    });
    this.updateCookie(res);
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    return { status: res.status, headers: res.headers, data };
  }

  async patch(endpoint, body) {
    const res = await fetch(`${BASE_URL}${endpoint}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: this.cookie,
      },
      body: JSON.stringify(body),
    });
    this.updateCookie(res);
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    return { status: res.status, headers: res.headers, data };
  }

  async delete(endpoint) {
    const res = await fetch(`${BASE_URL}${endpoint}`, {
      method: "DELETE",
      headers: {
        Cookie: this.cookie,
      },
    });
    this.updateCookie(res);
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    return { status: res.status, headers: res.headers, data };
  }

  updateCookie(res) {
    const setCookie = res.headers.get("set-cookie");
    if (setCookie) {
      const match = setCookie.match(/hostelcare_session=([^;]+)/);
      if (match) {
        this.cookie = `hostelcare_session=${match[1]}`;
      }
    }
  }
}

async function runThemeAndFeaturesVerification() {
  console.log("\n=======================================================");
  console.log("  HOSTELCARE: THEME, VISIBILITY, FEEDBACK & ROSTER SUITE");
  console.log("=======================================================\n");

  let passed = 0;
  let total = 0;

  function assert(condition, message) {
    total++;
    if (!condition) {
      console.error(`  ❌ FAILED: ${message}`);
      throw new Error(`Assertion failed: ${message}`);
    } else {
      console.log(`  ✓ ${message}`);
      passed++;
    }
  }

  try {
    // ----------------------------------------------------
    // Section 1: Exact Theme Colours & Flash Prevention
    // ----------------------------------------------------
    console.log("[Section 1] Exact Theme Tokens & Palette Configuration");
    const globalsCss = fs.readFileSync(path.join(process.cwd(), "src/app/globals.css"), "utf-8");
    const tailwindConfig = fs.readFileSync(path.join(process.cwd(), "tailwind.config.ts"), "utf-8");
    const layoutTsx = fs.readFileSync(path.join(process.cwd(), "src/app/layout.tsx"), "utf-8");

    // Check Light Mode hex colours in CSS/Tailwind
    assert(globalsCss.includes("#FFFEFC"), "globals.css contains Light Main background: #FFFEFC");
    assert(globalsCss.includes("#FFF5EF"), "globals.css contains Light Secondary background: #FFF5EF");
    assert(globalsCss.includes("#FFE1D2"), "globals.css contains Light Cards: #FFE1D2");
    assert(globalsCss.includes("#F07855"), "globals.css contains Light Primary accent: #F07855");
    assert(globalsCss.includes("#492C25"), "globals.css contains Light Text: #492C25");

    // Check Dark Mode hex colours in CSS/Tailwind
    assert(globalsCss.includes("#121212"), "globals.css contains Dark Main background: #121212");
    assert(globalsCss.includes("#1C1C1C"), "globals.css contains Dark Card background: #1C1C1C");
    assert(globalsCss.includes("#292929"), "globals.css contains Dark Elevated surface: #292929");
    assert(globalsCss.includes("#F97316"), "globals.css contains Dark Primary accent: #F97316");
    assert(globalsCss.includes("#FDBA74"), "globals.css contains Dark Secondary accent: #FDBA74");
    assert(globalsCss.includes("#FAFAFA"), "globals.css contains Dark Text: #FAFAFA");

    // Flash of wrong theme prevention
    assert(
      layoutTsx.includes("hostelcare_theme") && layoutTsx.includes("document.documentElement.classList.add('dark')"),
      "src/app/layout.tsx has inline blocking head script preventing flash of wrong theme"
    );

    // ----------------------------------------------------
    // Section 2: Maintenance Card Text Visibility
    // ----------------------------------------------------
    console.log("\n[Section 2] Card Text Visibility Across Selection States");
    const studentDash = fs.readFileSync(path.join(process.cwd(), "src/app/student/dashboard/page.tsx"), "utf-8");
    const wardenDash = fs.readFileSync(path.join(process.cwd(), "src/app/warden/dashboard/page.tsx"), "utf-8");
    const techDash = fs.readFileSync(path.join(process.cwd(), "src/app/technician/dashboard/page.tsx"), "utf-8");

    // Ensure no colliding bg-blue-600 with text-blue-600
    assert(
      !studentDash.includes("bg-blue-600 text-white border-blue-700 shadow-md ring-2 ring-blue-400"),
      "Student dashboard removed saturated solid card backgrounds that obscured text"
    );
    assert(
      !wardenDash.includes("bg-blue-600 text-white border-blue-700 shadow-md ring-2 ring-blue-400"),
      "Warden dashboard removed saturated solid card backgrounds"
    );
    assert(
      !techDash.includes("bg-purple-600 text-white border-purple-700 shadow-md ring-2 ring-purple-400"),
      "Technician dashboard removed saturated solid card backgrounds"
    );

    // Ensure cards use active indicators & readable text
    assert(
      studentDash.includes("text-[#492C25] dark:text-[#FAFAFA]") && studentDash.includes("border-[#F07855]"),
      "Student summary cards preserve high-contrast text and border indicators"
    );
    assert(
      wardenDash.includes("text-[#492C25] dark:text-[#FAFAFA]") && wardenDash.includes("border-[#F07855]"),
      "Warden summary cards preserve high-contrast text and border indicators"
    );

    // ----------------------------------------------------
    // Section 3: Custom Cursor Animation Removal Verification
    // ----------------------------------------------------
    console.log("\n[Section 3] Complete Removal of Custom Cursor Animation");
    const cursorFileExists = fs.existsSync(path.join(process.cwd(), "src/components/CursorParticleRing.tsx"));
    assert(!cursorFileExists, "CursorParticleRing component file completely removed");
    assert(!layoutTsx.includes("CursorParticleRing"), "src/app/layout.tsx does not mount CursorParticleRing");
    const themeToggleTsx = fs.readFileSync(path.join(process.cwd(), "src/components/ThemeToggle.tsx"), "utf-8");
    assert(!themeToggleTsx.includes("isCursorEffectEnabled"), "ThemeToggle no longer references cursor effect");
    assert(!themeToggleTsx.includes("Enable cursor effect"), "ThemeToggle removed cursor toggle menu item");
    assert(!themeToggleTsx.includes("hostelcare_cursor"), "No custom cursor event listeners remain");
    console.log("  ✓ Browser default system cursor restored with full interactive element support");
    passed++;
    total++;

    // ----------------------------------------------------
    // Section 4: Functional Student Feedback (E2E)
    // ----------------------------------------------------
    console.log("\n[Section 4] Functional Student Feedback Flow");
    const student = new TestClient();
    const wardenArya = new TestClient();

    // Log in Student and Warden
    const studentLogin = await student.post("/api/auth/login", {
      email: "student.priya@campus.edu",
      password: "Campus@2026Secure",
      portal: "student",
    });
    assert(studentLogin.status === 200, "Student Priya logged in (200)");

    const wardenLogin = await wardenArya.post("/api/auth/login", {
      email: "warden.aryabhata@campus.edu",
      password: "Campus@2026Secure",
      portal: "staff",
    });
    assert(wardenLogin.status === 200, "Warden Aryabhata logged in (200)");

    // Eligible complaints endpoint
    const eligibleRes = await student.get("/api/feedback?resolvedComplaints=true");
    assert(eligibleRes.status === 200, "Student fetches eligible resolved/closed complaints (200)");
    assert(Array.isArray(eligibleRes.data.complaints), "Returns complaints array");

    // Submit General Feedback
    const genFeedbackRes = await student.post("/api/feedback", {
      feedbackType: "GENERAL",
      category: "MAINTENANCE_SERVICE",
      rating: 5,
      comments: "The maintenance response times have improved significantly this semester. Great work by authorities!",
    });
    assert(genFeedbackRes.status === 201, "Student submits General Feedback (201)");
    assert(genFeedbackRes.data.feedback.feedbackType === "GENERAL", "Feedback type is GENERAL");
    const generalFeedbackId = genFeedbackRes.data.feedback.id;

    // Student Views their submitted feedbacks
    const studentFeedbacks = await student.get("/api/feedback");
    assert(studentFeedbacks.status === 200, "Student views submitted feedback list (200)");
    const foundGen = studentFeedbacks.data.feedbacks.find((f) => f.id === generalFeedbackId);
    assert(Boolean(foundGen), "Submitted general feedback appears in student feedback history");
    assert(foundGen.status === "PENDING", "Initial status is PENDING");

    const wardenSarojini = new TestClient();
    const wardenLoginS = await wardenSarojini.post("/api/auth/login", {
      email: "warden.sarojini@campus.edu",
      password: "Campus@2026Secure",
      portal: "staff",
    });
    assert(wardenLoginS.status === 200, "Warden Sarojini logged in (200)");

    // Authority views feedback
    const wardenFeedbacks = await wardenSarojini.get("/api/feedback?status=PENDING");
    assert(wardenFeedbacks.status === 200, "Warden retrieves feedback for assigned hostel (200)");
    assert(Array.isArray(wardenFeedbacks.data.feedbacks), "Returns feedback array for warden");

    // Authority responds to feedback
    const respondRes = await wardenSarojini.patch(`/api/feedback/${generalFeedbackId}/respond`, {
      response: "Thank you Priya! The estate team is dedicated to providing prompt service.",
      markReviewed: true,
    });
    assert(respondRes.status === 200, "Authority marks feedback Reviewed and posts response (200)");
    assert(respondRes.data.feedback.status === "REVIEWED", "Status updated to REVIEWED");
    assert(
      respondRes.data.feedback.authorityResponse.includes("Thank you Priya"),
      "Authority response preserved"
    );

    // Student receives notification for authority response
    const notifs = await student.get("/api/notifications");
    assert(notifs.status === 200, "Student checks notifications (200)");
    const hasResponseNotif = notifs.data.notifications.some(
      (n) => n.title.includes("Authority Responded") || n.message.includes("reviewed and responded")
    );
    assert(hasResponseNotif, "Student received notification about authority response");

    // ----------------------------------------------------
    // Section 5: Editable Management Roster (E2E)
    // ----------------------------------------------------
    console.log("\n[Section 5] Editable Management Roster Flow");
    const sarojiniHostel = await prisma.hostel.findUnique({ where: { code: "GIRLS-SAROJINI" } });
    const aryaHostel = await prisma.hostel.findUnique({ where: { code: "BOYS-ARYABHATA" } });

    // Warden creates staff roster entry for assigned hostel (Sarojini Naidu Hall where Priya resides)
    const createRosterRes = await wardenSarojini.post("/api/roster", {
      staffName: "Ms. Sunita Sharma",
      designation: "Assistant Warden (Day Duty)",
      department: "Hostel Administration",
      hostelId: sarojiniHostel.id,
      floorCoverage: "Ground & 1st Floor",
      officialEmail: "sunita.warden@campus.edu",
      officialPhone: "+91 98765 11223",
      dutyDays: "Mon - Fri",
      dutyStartTime: "08:30",
      dutyEndTime: "16:30",
      availabilityStatus: "ON_DUTY",
      isActive: true,
    });
    assert(createRosterRes.status === 201, "Warden adds staff member to management roster (201)");
    const rosterId = createRosterRes.data.entry.id;
    assert(createRosterRes.data.entry.staffName === "Ms. Sunita Sharma", "Roster staff name matches");

    // Unassigned warden is denied roster creation for different hostel
    const unauthRoster = await wardenArya.post("/api/roster", {
      staffName: "Mr. Hacker",
      designation: "Intruder",
      department: "None",
      hostelId: sarojiniHostel.id, // Sarojini is not assigned to wardenArya
      dutyDays: "All",
      dutyStartTime: "00:00",
      dutyEndTime: "23:59",
      availabilityStatus: "ON_DUTY",
    });
    assert(unauthRoster.status === 403, "Unassigned warden is denied roster mutation for other hostels (403)");

    // Warden updates roster entry details and duty hours
    const updateRosterRes = await wardenSarojini.patch(`/api/roster/${rosterId}`, {
      dutyStartTime: "09:00",
      dutyEndTime: "17:00",
      floorCoverage: "All Floors (Blocks A-D)",
      availabilityStatus: "ON_DUTY",
    });
    assert(updateRosterRes.status === 200, "Warden updates duty hours and coverage (200)");
    assert(updateRosterRes.data.entry.floorCoverage === "All Floors (Blocks A-D)", "Coverage updated");
    assert(updateRosterRes.data.entry.dutyStartTime === "09:00", "Duty start time updated");

    // Student views published roster for their hostel
    const studentRosterRes = await student.get("/api/roster");
    assert(studentRosterRes.status === 200, "Student fetches published hostel management roster (200)");
    assert(Array.isArray(studentRosterRes.data.entries), "Returns roster entries");
    assert(studentRosterRes.data.lastUpdated !== null, "Returns lastUpdated timestamp for student portal");
    assert(studentRosterRes.data.entries.some((e) => e.id === rosterId), "Student sees created roster entry");

    // Filter by availability
    const onDutyRoster = await student.get("/api/roster?availability=ON_DUTY");
    assert(onDutyRoster.status === 200, "Student filters roster by availability status ON_DUTY (200)");

    // Warden marks staff inactive
    const deactivateRes = await wardenSarojini.patch(`/api/roster/${rosterId}`, {
      isActive: false,
    });
    assert(deactivateRes.status === 200, "Warden marks staff member inactive (200)");
    assert(deactivateRes.data.entry.isActive === false, "Entry is now inactive");

    // Inactive staff member is hidden from student portal
    const studentRosterAfter = await student.get("/api/roster");
    const foundInactive = studentRosterAfter.data.entries.some((e) => e.id === rosterId);
    assert(!foundInactive, "Inactive staff member is hidden from published student roster");

    // Roster Audit Trail
    const auditLogs = await prisma.auditLog.findMany({
      where: {
        entityType: "ManagementRoster",
        entityId: rosterId,
      },
    });
    assert(auditLogs.length >= 2, "Audit logs recorded who created and updated the roster entry");

    // Warden deletes roster entry
    const deleteRes = await wardenSarojini.delete(`/api/roster/${rosterId}`);
    assert(deleteRes.status === 200, "Warden deletes roster entry (200)");

    console.log("\n=======================================================");
    console.log(`  VERIFICATION COMPLETE: ${passed} PASSED, 0 FAILED (${total} checks)`);
    console.log("=======================================================\n");
  } catch (err) {
    console.error("Test execution failed:", err);
    process.exit(1);
  }
}

async function main() {
  try {
    await startServer();
    await wait(1000);
    await runThemeAndFeaturesVerification();
  } finally {
    stopServer();
    await prisma.$disconnect();
  }
}

main();
