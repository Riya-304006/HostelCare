import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { comparePassword, signSessionToken, getSessionCookieOptions } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { UserRole } from "@/types";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`login:${ip}`, 20, 60);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Too many authentication attempts. Please try again in ${limit.resetInSeconds} seconds.` },
        { status: 429 }
      );
    }

    const body = await req.json();
    const { email, password, portal } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email address and password are required." },
        { status: 400 }
      );
    }

    const cleanEmail = email.toLowerCase().trim();
    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
      include: {
        studentProfile: { include: { hostel: true } },
        wardenAssignments: { include: { hostel: true } },
        technicianProfile: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Invalid credentials. Please verify your email and password." },
        { status: 401 }
      );
    }

    const isMatch = await comparePassword(password, user.passwordHash);
    if (!isMatch) {
      return NextResponse.json(
        { error: "Invalid credentials. Please verify your email and password." },
        { status: 401 }
      );
    }

    // Strict Portal Authorization Enforcement
    // 1. Student Portal (/login) must only authenticate students
    if (portal === "student" && user.role !== "STUDENT") {
      return NextResponse.json(
        {
          error:
            "This portal is exclusively for students. Hostel Authorities and Staff must sign in through the Authority Login page.",
        },
        { status: 403 }
      );
    }

    // 2. Staff Portal (/staff-login) must only authenticate authorized authority/staff
    if (portal === "staff" && user.role === "STUDENT") {
      return NextResponse.json(
        {
          error:
            "Access denied: This portal is restricted to authorized hostel authorities and technicians. Student accounts are not permitted to log in here.",
        },
        { status: 403 }
      );
    }

    // Determine redirect path
    let redirectTo = "/student/dashboard";
    if (user.role === "WARDEN" || user.role === "ADMIN") {
      redirectTo = "/warden/dashboard";
    } else if (user.role === "TECHNICIAN") {
      redirectTo = "/technician/dashboard";
    }

    // Audit login
    await logAudit({
      userId: user.id,
      action: "USER_LOGIN",
      entityType: "User",
      entityId: user.id,
      details: { role: user.role, portal: portal || "default" },
    });

    // Create session token and set cookie
    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      role: user.role as UserRole,
    });

    const response = NextResponse.json({
      success: true,
      message: "Authentication successful.",
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        mustChangePassword: user.mustChangePassword,
      },
      mustChangePassword: user.mustChangePassword,
      redirectTo,
    });

    const cookieOptions = getSessionCookieOptions();
    response.cookies.set(cookieOptions.name, token, cookieOptions);

    return response;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred during login." },
      { status: 500 }
    );
  }
}
