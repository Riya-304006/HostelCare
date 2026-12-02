import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccessComplaint } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";

export const dynamic = "force-dynamic";

export async function POST(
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
        { error: "Only Hostel Wardens and Administrators can set or revise resolution estimates." },
        { status: 403 }
      );
    }

    const { allowed, complaint, reason: accessReason } = await canAccessComplaint(
      user,
      params.id
    );

    if (!allowed || !complaint) {
      return NextResponse.json(
        { error: accessReason || "Forbidden" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { expectedResolutionDate, reason } = body;

    if (!expectedResolutionDate) {
      return NextResponse.json(
        { error: "Expected resolution date and time is required." },
        { status: 400 }
      );
    }

    const newETA = new Date(expectedResolutionDate);
    if (isNaN(newETA.getTime())) {
      return NextResponse.json(
        { error: "Invalid date/time format provided." },
        { status: 400 }
      );
    }

    // If revising an existing estimate, reason is mandatory
    if (complaint.expectedResolutionDate && (!reason || !reason.trim())) {
      return NextResponse.json(
        { error: "A mandatory justification reason must be provided when revising an existing resolution estimate." },
        { status: 400 }
      );
    }

    const justification = reason?.trim() || "Initial resolution estimate determined by hostel authority";

    const updatedComplaint = await prisma.$transaction(async (tx) => {
      // 1. Record in ETAHistory
      await tx.eTAHistory.create({
        data: {
          complaintId: complaint.id,
          changedById: user.id,
          previousETA: complaint.expectedResolutionDate,
          newETA,
          reason: justification,
        },
      });

      // 2. Update complaint
      const updated = await tx.complaint.update({
        where: { id: complaint.id },
        data: {
          expectedResolutionDate: newETA,
          requestedETA: null, // Clear technician request if resolved
          requestedETAReason: null,
        },
      });

      // 3. Notify Student
      await createNotification({
        userId: complaint.studentId,
        title: `Resolution Estimate Updated: ${complaint.complaintNumber}`,
        message: `Hostel Authority updated target resolution to ${newETA.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}. Reason: ${justification}`,
        type: "STATUS_CHANGE",
        link: `/student/complaints/${complaint.id}`,
        complaintId: complaint.id,
        dedupKey: `eta-update-student-${complaint.id}-${newETA.getTime()}`,
        tx,
      });

      // 4. Notify Technician if assigned
      if (complaint.assignedTechnicianId) {
        await createNotification({
          userId: complaint.assignedTechnicianId,
          title: `Resolution Estimate Updated: ${complaint.complaintNumber}`,
          message: `Warden set target resolution to ${newETA.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}. Reason: ${justification}`,
          type: "STATUS_CHANGE",
          link: `/technician/dashboard`,
          complaintId: complaint.id,
          dedupKey: `eta-update-tech-${complaint.id}-${newETA.getTime()}`,
          tx,
        });
      }

      return updated;
    });

    await logAudit({
      userId: user.id,
      action: "COMPLAINT_ETA_REVISED",
      entityType: "Complaint",
      entityId: complaint.id,
      details: {
        previousETA: complaint.expectedResolutionDate,
        newETA,
        reason: justification,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Expected resolution estimate successfully recorded.",
      complaint: updatedComplaint,
    });
  } catch (error) {
    console.error("Error setting resolution estimate:", error);
    return NextResponse.json(
      { error: "Failed to update resolution estimate." },
      { status: 500 }
    );
  }
}
