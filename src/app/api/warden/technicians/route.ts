import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (user.role !== "WARDEN" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Get all technicians with their profile and count of active complaints
    const technicians = await prisma.user.findMany({
      where: { role: "TECHNICIAN" },
      select: {
        id: true,
        fullName: true,
        email: true,
        technicianProfile: {
          select: {
            id: true,
            specialization: true,
            phone: true,
            isAvailable: true,
          },
        },
        _count: {
          select: {
            assignedTechnicianComplaints: {
              where: {
                status: { in: ["ASSIGNED", "IN_PROGRESS"] },
              },
            },
          },
        },
      },
      orderBy: { fullName: "asc" },
    });

    const formatted = technicians.map((t) => ({
      id: t.id,
      fullName: t.fullName,
      email: t.email,
      specialization: t.technicianProfile?.specialization || "GENERAL",
      phone: t.technicianProfile?.phone || null,
      isAvailable: t.technicianProfile?.isAvailable ?? true,
      activeJobsCount: t._count.assignedTechnicianComplaints,
    }));

    return NextResponse.json({ technicians: formatted });
  } catch (error) {
    console.error("Error fetching technicians:", error);
    return NextResponse.json(
      { error: "Failed to load technician roster." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (user.role !== "WARDEN" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const { technicianUserId, isAvailable, specialization, phone } = body;

    if (!technicianUserId) {
      return NextResponse.json(
        { error: "Technician User ID is required." },
        { status: 400 }
      );
    }

    const techUser = await prisma.user.findUnique({
      where: { id: technicianUserId },
      include: { technicianProfile: true },
    });

    if (!techUser || techUser.role !== "TECHNICIAN") {
      return NextResponse.json(
        { error: "Technician account not found." },
        { status: 404 }
      );
    }

    const updatedProfile = await prisma.technicianProfile.upsert({
      where: { userId: technicianUserId },
      update: {
        isAvailable: typeof isAvailable === "boolean" ? isAvailable : undefined,
        specialization: specialization || undefined,
        phone: phone !== undefined ? phone : undefined,
      },
      create: {
        userId: technicianUserId,
        specialization: specialization || "GENERAL",
        isAvailable: typeof isAvailable === "boolean" ? isAvailable : true,
        phone: phone || null,
      },
    });

    await logAudit({
      userId: user.id,
      action: "WARDEN_UPDATE_TECHNICIAN",
      entityType: "TechnicianProfile",
      entityId: updatedProfile.id,
      details: { technicianUserId, isAvailable, specialization },
    });

    return NextResponse.json({
      success: true,
      message: "Technician status and details updated successfully.",
      technician: updatedProfile,
    });
  } catch (error) {
    console.error("Error updating technician:", error);
    return NextResponse.json(
      { error: "Failed to update technician." },
      { status: 500 }
    );
  }
}
