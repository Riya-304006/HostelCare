import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";


export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const fullUser = await prisma.user.findUnique({
    where: { id: user.id },
    include: {
      studentProfile: {
        include: { hostel: true },
      },
    },
  });

  return NextResponse.json({ user: fullUser });
}

export async function PUT(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      mobileNumber,
      floorNumber,
      roomNumber,
      emailNotifications,
      inAppNotifications,
    } = body;

    // Update notification preferences on User model
    await prisma.user.update({
      where: { id: user.id },
      data: {
        emailNotifications: typeof emailNotifications === "boolean" ? emailNotifications : undefined,
        inAppNotifications: typeof inAppNotifications === "boolean" ? inAppNotifications : undefined,
      },
    });

    // If student, update profile location fields (room/floor/mobile)
    // IMPORTANT: This only updates their profile. Historical complaints retain their immutable location snapshots.
    if (user.role === "STUDENT" && user.studentProfile) {
      await prisma.studentProfile.update({
        where: { userId: user.id },
        data: {
          floorNumber: floorNumber ? floorNumber.trim() : undefined,
          roomNumber: roomNumber ? roomNumber.trim() : undefined,
          mobileNumber: mobileNumber !== undefined ? (mobileNumber ? mobileNumber.trim() : null) : undefined,
        },
      });
    }

    await logAudit({
      userId: user.id,
      action: "PROFILE_UPDATE",
      entityType: "User",
      entityId: user.id,
      details: {
        floorNumber,
        roomNumber,
        mobileNumber,
        emailNotifications,
        inAppNotifications,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Profile and notification preferences updated successfully. Previous complaint locations remain preserved.",
    });
  } catch (error) {
    console.error("Profile update error:", error);
    return NextResponse.json(
      { error: "Failed to update profile settings." },
      { status: 500 }
    );
  }
}
