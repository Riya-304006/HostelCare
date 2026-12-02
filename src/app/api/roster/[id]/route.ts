import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (user.role !== "WARDEN" && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only wardens and administrators can edit roster entries." },
        { status: 403 }
      );
    }

    const existing = await prisma.managementRoster.findUnique({
      where: { id: params.id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Roster entry not found." },
        { status: 404 }
      );
    }

    // Check hostel assignment for warden
    if (user.role === "WARDEN") {
      const assignment = await prisma.wardenHostelAssignment.findFirst({
        where: { wardenId: user.id, hostelId: existing.hostelId, isActive: true },
      });
      if (!assignment) {
        return NextResponse.json(
          { error: "You are not assigned to manage the roster for this hostel." },
          { status: 403 }
        );
      }
    }

    const body = await req.json();
    const updateData: any = {
      updatedById: user.id,
    };

    if (body.staffName !== undefined) updateData.staffName = body.staffName.trim();
    if (body.designation !== undefined) updateData.designation = body.designation.trim();
    if (body.department !== undefined) updateData.department = body.department.trim();
    if (body.floorCoverage !== undefined) updateData.floorCoverage = body.floorCoverage?.trim() || null;
    if (body.officialEmail !== undefined) updateData.officialEmail = body.officialEmail?.trim() || null;
    if (body.officialPhone !== undefined) updateData.officialPhone = body.officialPhone?.trim() || null;
    if (body.dutyDays !== undefined) updateData.dutyDays = body.dutyDays.trim();
    if (body.dutyStartTime !== undefined) updateData.dutyStartTime = body.dutyStartTime.trim();
    if (body.dutyEndTime !== undefined) updateData.dutyEndTime = body.dutyEndTime.trim();
    if (body.availabilityStatus !== undefined) updateData.availabilityStatus = body.availabilityStatus;
    if (body.isActive !== undefined) updateData.isActive = Boolean(body.isActive);
    if (body.effectiveStartDate !== undefined) {
      updateData.effectiveStartDate = body.effectiveStartDate ? new Date(body.effectiveStartDate) : null;
    }
    if (body.effectiveEndDate !== undefined) {
      updateData.effectiveEndDate = body.effectiveEndDate ? new Date(body.effectiveEndDate) : null;
    }

    const updated = await prisma.managementRoster.update({
      where: { id: existing.id },
      data: updateData,
      include: {
        hostel: {
          select: { id: true, name: true, code: true },
        },
        updatedBy: {
          select: { id: true, fullName: true },
        },
      },
    });

    await logAudit({
      userId: user.id,
      action: "ROSTER_ENTRY_UPDATED",
      entityType: "ManagementRoster",
      entityId: updated.id,
      details: {
        staffName: updated.staffName,
        changes: Object.keys(updateData),
      },
    });

    return NextResponse.json({
      success: true,
      message: "Roster entry updated successfully.",
      entry: updated,
    });
  } catch (error: any) {
    console.error("Error updating roster entry:", error);
    return NextResponse.json(
      { error: "Failed to update roster entry." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (user.role !== "WARDEN" && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only wardens and administrators can delete roster entries." },
        { status: 403 }
      );
    }

    const existing = await prisma.managementRoster.findUnique({
      where: { id: params.id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Roster entry not found." },
        { status: 404 }
      );
    }

    // Check hostel assignment for warden
    if (user.role === "WARDEN") {
      const assignment = await prisma.wardenHostelAssignment.findFirst({
        where: { wardenId: user.id, hostelId: existing.hostelId, isActive: true },
      });
      if (!assignment) {
        return NextResponse.json(
          { error: "You are not assigned to manage the roster for this hostel." },
          { status: 403 }
        );
      }
    }

    await prisma.managementRoster.delete({
      where: { id: existing.id },
    });

    await logAudit({
      userId: user.id,
      action: "ROSTER_ENTRY_DELETED",
      entityType: "ManagementRoster",
      entityId: existing.id,
      details: {
        staffName: existing.staffName,
        designation: existing.designation,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Staff member removed from roster.",
    });
  } catch (error: any) {
    console.error("Error deleting roster entry:", error);
    return NextResponse.json(
      { error: "Failed to remove roster entry." },
      { status: 500 }
    );
  }
}
