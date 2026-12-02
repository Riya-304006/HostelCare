import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, signSessionToken, getSessionCookieOptions } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { sendEmail, buildVerificationEmail, isEmailConfigured } from "@/lib/email";
import { APP_CONFIG } from "@/lib/config";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`register:${ip}`, 10, 60);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Too many registration attempts. Please try again in ${limit.resetInSeconds} seconds.` },
        { status: 429 }
      );
    }

    const body = await req.json();
    const {
      fullName,
      rollNumber,
      email,
      password,
      passwordConfirm,
      hostelType,
      hostelId,
      floorNumber,
      roomNumber,
      mobileNumber,
    } = body;

    // 1. Validation: Required fields
    if (
      !fullName ||
      !rollNumber ||
      !email ||
      !password ||
      !passwordConfirm ||
      !hostelType ||
      !floorNumber ||
      !roomNumber
    ) {
      return NextResponse.json(
        { error: "All required registration fields must be provided." },
        { status: 400 }
      );
    }

    // 2. Email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: "Invalid institutional email address format." },
        { status: 400 }
      );
    }

    // 3. Password match and length validation
    if (password !== passwordConfirm) {
      return NextResponse.json(
        { error: "Passwords do not match." },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    // 4. Verify unique email and unique roll number
    const existingEmail = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });
    if (existingEmail) {
      return NextResponse.json(
        { error: "An account with this email address is already registered." },
        { status: 409 }
      );
    }

    const cleanRollNumber = rollNumber.toUpperCase().trim();
    const existingRoll = await prisma.studentProfile.findUnique({
      where: { rollNumber: cleanRollNumber },
    });
    if (existingRoll) {
      return NextResponse.json(
        { error: "A student profile with this roll number already exists." },
        { status: 409 }
      );
    }

    // 5. Verify hostel exists (from provided hostelId or unambiguously derived from hostelType)
    let hostel = null;
    if (hostelId) {
      hostel = await prisma.hostel.findUnique({
        where: { id: hostelId },
      });
    } else {
      const normalizedType = hostelType === "GIRLS" ? "GIRLS" : "BOYS";
      const matchingHostels = await prisma.hostel.findMany({
        where: { type: normalizedType, isActive: true },
      });
      if (matchingHostels.length === 1) {
        hostel = matchingHostels[0];
      }
    }

    if (!hostel) {
      return NextResponse.json(
        { error: "Could not find an active hostel for the selected hostel type." },
        { status: 404 }
      );
    }

    // 6. Security Rule: Public registration MUST create student accounts only
    const userRole = "STUDENT";
    const passwordHash = await hashPassword(password);

    // Create user and profile in a transaction
    const newUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          fullName: fullName.trim(),
          email: email.toLowerCase().trim(),
          passwordHash,
          role: userRole,
          isEmailVerified: false,
        },
      });

      const profile = await tx.studentProfile.create({
        data: {
          userId: user.id,
          rollNumber: cleanRollNumber,
          hostelType: hostelType === "GIRLS" ? "GIRLS" : "BOYS",
          hostelId: hostel.id,
          floorNumber: floorNumber.trim(),
          roomNumber: roomNumber.trim(),
          mobileNumber: mobileNumber ? mobileNumber.trim() : null,
        },
      });

      return { ...user, studentProfile: profile };
    });

    // 7. Audit log registration
    await logAudit({
      userId: newUser.id,
      action: "USER_REGISTER",
      entityType: "User",
      entityId: newUser.id,
      details: {
        role: "STUDENT",
        rollNumber: cleanRollNumber,
        hostelName: hostel.name,
      },
    });

    // 8. Sign session token and set HttpOnly cookie
    const token = await signSessionToken({
      userId: newUser.id,
      email: newUser.email,
      role: "STUDENT",
    });

    const response = NextResponse.json(
      {
        success: true,
        message: "Registration successful. Welcome to HostelCare!",
        user: {
          id: newUser.id,
          fullName: newUser.fullName,
          email: newUser.email,
          role: newUser.role,
        },
      },
      { status: 201 }
    );

    const cookieOptions = getSessionCookieOptions();
    response.cookies.set(cookieOptions.name, token, cookieOptions);

    return response;
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred during registration. Please try again." },
      { status: 500 }
    );
  }
}
