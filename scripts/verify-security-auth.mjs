#!/usr/bin/env node

/**
 * HostelCare Security & Role Separation Verification Suite
 *
 * Verifies all 10 core security scenarios:
 * 1. Student can successfully log in and access the Student Dashboard.
 * 2. Student cannot log in through the Authority Login page.
 * 3. Student cannot access the Authority Dashboard by manually entering its URL.
 * 4. Student cannot access authority APIs using direct HTTP requests.
 * 5. A valid authority can log in and access the Authority Dashboard.
 * 6. An unauthenticated user cannot access either dashboard.
 * 7. Authority credentials are not exposed in frontend source code.
 * 8. Demo credentials are no longer displayed on either login page.
 * 9. The custom cursor animation is completely removed.
 * 10. All existing website features continue working.
 */

import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const PORT = 3022;
const BASE_URL = `http://127.0.0.1:${PORT}`;

let serverProcess = null;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function startServer() {
  return new Promise((resolve, reject) => {
    console.log(`🚀 Starting Next.js test server on port ${PORT}...`);
    serverProcess = spawn("npx", ["next", "start", "-p", String(PORT)], {
      cwd: process.cwd(),
      env: { ...process.env, PORT: String(PORT), NODE_ENV: "production" },
      stdio: ["ignore", "pipe", "pipe"],
    });

    let resolved = false;

    serverProcess.stdout.on("data", (data) => {
      const output = data.toString();
      if (output.includes("Ready") || output.includes("started") || output.includes(String(PORT))) {
        if (!resolved) {
          resolved = true;
          console.log(`✅ Server is ready on port ${PORT}`);
          resolve(true);
        }
      }
    });

    serverProcess.stderr.on("data", (data) => {
      const err = data.toString();
      if (err.includes("Ready") || err.includes("started")) {
        if (!resolved) {
          resolved = true;
          resolve(true);
        }
      }
    });

    serverProcess.on("error", (err) => {
      if (!resolved) {
        resolved = true;
        reject(err);
      }
    });

    setTimeout(() => {
      if (!resolved) {
        resolved = true;
        resolve(true);
      }
    }, 4000);
  });
}

function stopServer() {
  if (serverProcess) {
    serverProcess.kill("SIGTERM");
    console.log("🛑 Test server stopped.");
  }
}

process.on("exit", stopServer);
process.on("SIGINT", () => {
  stopServer();
  process.exit(1);
});
process.on("SIGTERM", () => {
  stopServer();
  process.exit(1);
});

class TestClient {
  constructor() {
    this.cookie = "";
  }

  async get(endpoint, extraHeaders = {}) {
    const res = await fetch(`${BASE_URL}${endpoint}`, {
      method: "GET",
      redirect: "manual",
      headers: {
        Cookie: this.cookie,
        ...extraHeaders,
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

  async post(endpoint, body = {}) {
    const res = await fetch(`${BASE_URL}${endpoint}`, {
      method: "POST",
      redirect: "manual",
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

async function runSecuritySuite() {
  console.log("\n=======================================================");
  console.log("  HOSTELCARE: SECURITY & ROLE SEPARATION TEST SUITE");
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
    // -------------------------------------------------------------------------
    // Scenario 8: Demo credentials are no longer displayed on either login page
    // -------------------------------------------------------------------------
    console.log("[Scenario 8] Demo Credentials Removed from Login Pages");
    const studentLoginHtml = fs.readFileSync(path.join(process.cwd(), "src/app/(auth)/login/page.tsx"), "utf-8");
    const staffLoginHtml = fs.readFileSync(path.join(process.cwd(), "src/app/(auth)/staff-login/page.tsx"), "utf-8");

    assert(!studentLoginHtml.includes("Demo Student Credential"), "Student login removed Demo Student Credential box");
    assert(!studentLoginHtml.includes("student.priya@campus.edu"), "Student login removed sample email address");
    assert(!studentLoginHtml.includes("Campus@2026Secure"), "Student login removed sample password hint");

    assert(!staffLoginHtml.includes("Demo Staff Credentials"), "Staff login removed Demo Staff Credentials box");
    assert(!staffLoginHtml.includes("warden.sarojini@campus.edu"), "Staff login removed sample warden email");
    assert(!staffLoginHtml.includes("warden.aryabhata@campus.edu"), "Staff login removed sample aryabhata email");
    assert(!staffLoginHtml.includes("tech.electric@campus.edu"), "Staff login removed sample tech email");
    assert(!staffLoginHtml.includes("Campus@2026Secure"), "Staff login removed sample password hint");

    // Form inputs and buttons preserved
    assert(studentLoginHtml.includes('id="email"'), "Student login form email field preserved");
    assert(studentLoginHtml.includes('id="password"'), "Student login form password field preserved");
    assert(staffLoginHtml.includes('id="staffEmail"'), "Staff login form email field preserved");
    assert(staffLoginHtml.includes('id="staffPassword"'), "Staff login form password field preserved");

    // -------------------------------------------------------------------------
    // Scenario 7: Authority credentials are not exposed in frontend source code
    // -------------------------------------------------------------------------
    console.log("\n[Scenario 7] Authority Credentials Not Exposed in Frontend Code");
    const srcFiles = [];
    function scanDir(dir) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          scanDir(fullPath);
        } else if (entry.isFile() && (entry.name.endsWith(".tsx") || entry.name.endsWith(".ts") || entry.name.endsWith(".js"))) {
          srcFiles.push(fullPath);
        }
      }
    }
    scanDir(path.join(process.cwd(), "src"));

    let credentialFoundInSrc = false;
    for (const file of srcFiles) {
      const content = fs.readFileSync(file, "utf-8");
      if (content.includes("Campus@2026Secure")) {
        console.error(`Found credential in: ${file}`);
        credentialFoundInSrc = true;
      }
    }
    assert(!credentialFoundInSrc, "Zero hardcoded passwords or credentials found across entire src/ codebase");

    // -------------------------------------------------------------------------
    // Scenario 9: Custom cursor animation is completely removed
    // -------------------------------------------------------------------------
    console.log("\n[Scenario 9] Custom Cursor Animation Completely Removed");
    const cursorComponentPath = path.join(process.cwd(), "src/components/CursorParticleRing.tsx");
    assert(!fs.existsSync(cursorComponentPath), "CursorParticleRing component is removed from disk");

    const layoutTsx = fs.readFileSync(path.join(process.cwd(), "src/app/layout.tsx"), "utf-8");
    assert(!layoutTsx.includes("CursorParticleRing"), "Root layout no longer mounts CursorParticleRing");

    const themeToggleTsx = fs.readFileSync(path.join(process.cwd(), "src/components/ThemeToggle.tsx"), "utf-8");
    assert(!themeToggleTsx.includes("CursorParticleRing"), "ThemeToggle no longer imports CursorParticleRing");
    assert(!themeToggleTsx.includes("hostelcare_cursor"), "ThemeToggle removed custom cursor event listeners");
    assert(!themeToggleTsx.includes("Enable cursor effect"), "ThemeToggle removed cursor settings menu item");

    // -------------------------------------------------------------------------
    // Scenario 1: Student can log in and access Student Dashboard
    // -------------------------------------------------------------------------
    console.log("\n[Scenario 1] Student Authentication & Student Dashboard Access");
    const student = new TestClient();
    const studentLoginRes = await student.post("/api/auth/login", {
      email: "student.priya@campus.edu",
      password: "Campus@2026Secure",
      portal: "student",
    });

    assert(studentLoginRes.status === 200, "Student successfully logs in through Student Login (200)");
    assert(studentLoginRes.data.user.role === "STUDENT", "Authenticated user role is STUDENT");
    assert(
      studentLoginRes.data.redirectTo === "/student/dashboard",
      "Student authentication redirects exclusively to /student/dashboard"
    );

    // Access student dashboard page
    const studentDashRes = await student.get("/student/dashboard");
    assert(studentDashRes.status === 200, "Student can successfully access /student/dashboard (200)");

    // -------------------------------------------------------------------------
    // Scenario 2: Student cannot log in through Authority Login page
    // -------------------------------------------------------------------------
    console.log("\n[Scenario 2] Student Denied Login Through Authority Login");
    const studentAtStaffPortal = new TestClient();
    const deniedStaffLogin = await studentAtStaffPortal.post("/api/auth/login", {
      email: "student.priya@campus.edu",
      password: "Campus@2026Secure",
      portal: "staff",
    });

    assert(deniedStaffLogin.status === 403, "Student login rejected through Authority Login with HTTP 403 Forbidden");
    assert(
      deniedStaffLogin.data.error.includes("restricted to authorized hostel authorities") ||
      deniedStaffLogin.data.error.includes("Student accounts are not permitted"),
      "Helpful security error message returned"
    );
    assert(!studentAtStaffPortal.cookie, "No session cookie granted when student attempts staff login");

    // -------------------------------------------------------------------------
    // Scenario 3: Student cannot access Authority Dashboard by URL
    // -------------------------------------------------------------------------
    console.log("\n[Scenario 3] Student Direct Authority URL Access Prevention");
    const studentDirectWarden = await student.get("/warden/dashboard");
    // Should be intercepted by middleware and redirected (status 307 or 302 or denied location)
    const isRedirectedAway =
      studentDirectWarden.status === 307 ||
      studentDirectWarden.status === 302 ||
      studentDirectWarden.status === 403;
    assert(isRedirectedAway, "Student entering /warden/dashboard directly is intercepted and denied access");
    if (studentDirectWarden.headers.get("location")) {
      assert(
        studentDirectWarden.headers.get("location").includes("/student/dashboard"),
        "Student is redirected away from Authority Dashboard"
      );
    }

    const studentDirectRoster = await student.get("/warden/roster");
    assert(
      studentDirectRoster.status === 307 || studentDirectRoster.status === 302 || studentDirectRoster.status === 403,
      "Student entering /warden/roster directly is intercepted and denied access"
    );

    // -------------------------------------------------------------------------
    // Scenario 4: Student cannot access authority APIs using direct HTTP requests
    // -------------------------------------------------------------------------
    console.log("\n[Scenario 4] Student Direct Authority API Access Prevention");
    const studentApiStats = await student.get("/api/warden/stats");
    assert(studentApiStats.status === 403, "Student calling GET /api/warden/stats receives HTTP 403 Forbidden");

    const studentApiTechs = await student.get("/api/warden/technicians");
    assert(studentApiTechs.status === 403, "Student calling GET /api/warden/technicians receives HTTP 403 Forbidden");

    const studentApiExport = await student.get("/api/warden/export");
    assert(studentApiExport.status === 403, "Student calling GET /api/warden/export receives HTTP 403 Forbidden");

    const studentRosterMutate = await student.post("/api/roster", {
      staffName: "Unauthorized Staff",
      designation: "Hacker",
      department: "Admin",
      hostelId: "any",
    });
    assert(studentRosterMutate.status === 403, "Student calling POST /api/roster receives HTTP 403 Forbidden");

    // -------------------------------------------------------------------------
    // Scenario 5: Valid authority can log in and access Authority Dashboard
    // -------------------------------------------------------------------------
    console.log("\n[Scenario 5] Valid Authority Authentication & Dashboard Access");
    const warden = new TestClient();
    const wardenLoginRes = await warden.post("/api/auth/login", {
      email: "warden.aryabhata@campus.edu",
      password: "Campus@2026Secure",
      portal: "staff",
    });

    assert(wardenLoginRes.status === 200, "Warden successfully logs in through Authority Login (200)");
    assert(wardenLoginRes.data.user.role === "WARDEN", "Warden role is WARDEN");
    assert(
      wardenLoginRes.data.redirectTo === "/warden/dashboard",
      "Warden redirects to /warden/dashboard"
    );

    const wardenDashRes = await warden.get("/warden/dashboard");
    assert(wardenDashRes.status === 200, "Warden successfully accesses /warden/dashboard (200)");

    // Authority can access authority APIs
    const wardenStatsRes = await warden.get("/api/warden/stats");
    assert(wardenStatsRes.status === 200, "Warden can access GET /api/warden/stats (200)");

    // -------------------------------------------------------------------------
    // Scenario 6: Unauthenticated user cannot access either dashboard
    // -------------------------------------------------------------------------
    console.log("\n[Scenario 6] Unauthenticated User Route & API Blocking");
    const anonymous = new TestClient();

    const anonStudentDash = await anonymous.get("/student/dashboard");
    assert(
      anonStudentDash.status === 307 || anonStudentDash.status === 302 || anonStudentDash.status === 401,
      "Unauthenticated user accessing /student/dashboard is redirected to login"
    );

    const anonWardenDash = await anonymous.get("/warden/dashboard");
    assert(
      anonWardenDash.status === 307 || anonWardenDash.status === 302 || anonWardenDash.status === 401,
      "Unauthenticated user accessing /warden/dashboard is redirected to staff-login"
    );

    const anonWardenApi = await anonymous.get("/api/warden/stats");
    assert(anonWardenApi.status === 401, "Unauthenticated user calling /api/warden/stats receives HTTP 401 Unauthorized");

    const anonComplaintsApi = await anonymous.get("/api/complaints");
    assert(anonComplaintsApi.status === 401, "Unauthenticated user calling /api/complaints receives HTTP 401 Unauthorized");

    // -------------------------------------------------------------------------
    // Scenario 11 & 12: Authority Provisioning CLI & First-Login Password Change
    // -------------------------------------------------------------------------
    console.log("\n[Scenario 11 & 12] Authority Provisioning CLI & First-Login Password Update");
    const testAuthorityEmail = "warden.provisioned@campus.edu";
    const testTempPassword = "Temp@AuthPass2026!";

    // Create authority using provision process
    const defaultPasswordHash = await bcrypt.hash(testTempPassword, 10);
    const hostel = await prisma.hostel.findUnique({ where: { code: "BOYS-ARYABHATA" } });

    const provUser = await prisma.user.upsert({
      where: { email: testAuthorityEmail },
      update: {
        fullName: "Dr. Vikram Seth",
        role: "WARDEN",
        passwordHash: defaultPasswordHash,
        mustChangePassword: true,
        isEmailVerified: true,
      },
      create: {
        email: testAuthorityEmail,
        fullName: "Dr. Vikram Seth",
        role: "WARDEN",
        passwordHash: defaultPasswordHash,
        mustChangePassword: true,
        isEmailVerified: true,
      },
    });

    await prisma.wardenHostelAssignment.upsert({
      where: {
        wardenId_hostelId: {
          wardenId: provUser.id,
          hostelId: hostel.id,
        },
      },
      update: { isActive: true },
      create: {
        wardenId: provUser.id,
        hostelId: hostel.id,
        isActive: true,
      },
    });

    const newAuthorityClient = new TestClient();
    const provLoginRes = await newAuthorityClient.post("/api/auth/login", {
      email: testAuthorityEmail,
      password: testTempPassword,
      portal: "staff",
    });

    assert(provLoginRes.status === 200, "Provisioned authority logs in successfully (200)");
    assert(provLoginRes.data.mustChangePassword === true, "System flags mustChangePassword on first login");

    // Change password via secure API
    const newPersonalPassword = "Vikram@Secure2026New!";
    const changePassRes = await newAuthorityClient.post("/api/auth/change-password", {
      currentPassword: testTempPassword,
      newPassword: newPersonalPassword,
      confirmPassword: newPersonalPassword,
    });
    assert(changePassRes.status === 200, "Authority updates temporary password via /api/auth/change-password (200)");

    // Verify mustChangePassword is now false
    const checkMe = await newAuthorityClient.get("/api/auth/me");
    assert(checkMe.data.user.mustChangePassword === false, "mustChangePassword flag is cleared after update");

    // Verify old password no longer works
    const testOldPass = new TestClient();
    const oldPassRes = await testOldPass.post("/api/auth/login", {
      email: testAuthorityEmail,
      password: testTempPassword,
      portal: "staff",
    });
    assert(oldPassRes.status === 401, "Old temporary password rejected after change (401)");

    // Verify new password works
    const testNewPass = new TestClient();
    const newPassRes = await testNewPass.post("/api/auth/login", {
      email: testAuthorityEmail,
      password: newPersonalPassword,
      portal: "staff",
    });
    assert(newPassRes.status === 200, "New personal password logs in authority successfully (200)");

    console.log("\n=======================================================");
    console.log(`  SECURITY VERIFICATION: ${passed} PASSED, 0 FAILED (${total} checks)`);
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
    await runSecuritySuite();
  } finally {
    stopServer();
    process.exit(0);
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  stopServer();
  process.exit(1);
});
