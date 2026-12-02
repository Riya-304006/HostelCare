import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma } from "./prisma";
import { SessionUser, UserRole } from "@/types";

const COOKIE_NAME = "hostelcare_session";
const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "hostelcare-session-secret-change-in-production-32-bytes"
);

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function signSessionToken(payload: {
  userId: string;
  email: string;
  role: UserRole;
}): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(JWT_SECRET);
}

export async function verifySessionToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    return payload as { userId: string; email: string; role: UserRole };
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return null;

    const payload = await verifySessionToken(token);
    if (!payload?.userId) return null;

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      include: {
        studentProfile: {
          include: {
            hostel: true,
          },
        },
        wardenAssignments: {
          where: { isActive: true },
          include: {
            hostel: true,
          },
        },
        technicianProfile: true,
      },
    });

    if (!user) return null;

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role as UserRole,
      isEmailVerified: user.isEmailVerified,
      mustChangePassword: user.mustChangePassword,
      emailNotifications: user.emailNotifications,
      inAppNotifications: user.inAppNotifications,
      studentProfile: user.studentProfile
        ? {
            rollNumber: user.studentProfile.rollNumber,
            hostelType: user.studentProfile.hostelType as "BOYS" | "GIRLS",
            hostelId: user.studentProfile.hostelId,
            hostelName: user.studentProfile.hostel.name,
            floorNumber: user.studentProfile.floorNumber,
            roomNumber: user.studentProfile.roomNumber,
            mobileNumber: user.studentProfile.mobileNumber,
          }
        : null,
      wardenAssignments: user.wardenAssignments.map((a) => ({
        hostelId: a.hostelId,
        hostelName: a.hostel.name,
      })),
      technicianProfile: user.technicianProfile
        ? {
            specialization: user.technicianProfile.specialization,
            phone: user.technicianProfile.phone,
            isAvailable: user.technicianProfile.isAvailable,
          }
        : null,
    };
  } catch (error) {
    console.error("Error in getCurrentUser:", error);
    return null;
  }
}

export function getSessionCookieOptions() {
  const isProduction = process.env.NODE_ENV === "production";
  return {
    name: COOKIE_NAME,
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax" as const,
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  };
}
