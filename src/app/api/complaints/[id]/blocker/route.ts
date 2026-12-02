import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccessComplaint } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";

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

    if (user.role !== "TECHNICIAN" && user.role !== "WARDEN" && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only assigned maintenance personnel or wardens can report maintenance blockers." },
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
    const { isBlocked, blockerReason } = body;

    if (isBlocked && (!blockerReason || !blockerReason.trim())) {
      return NextResponse.json(
        { error: "A detailed explanation must be provided when flagging a repair as blocked." },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.complaint.update({
        where: { id: complaint.id },
        data: {
          isBlocked: Boolean(isBlocked),
          blockerReason: isBlocked ? blockerReason.trim() : null,
        },
      });

      // Record in StatusHistory as an event without modifying the primary state status
      await tx.statusHistory.create({
        data: {
          complaintId: complaint.id,
          changedById: user.id,
          previousStatus: complaint.status,
          newStatus: complaint.status,
          remarks: isBlocked
            ? `Maintenance Blocked reported by ${user.fullName}: ${blockerReason.trim()}`
            : `Maintenance Block cleared by ${user.fullName}`,
        },
      });

      // If blocked, notify Warden
      if (isBlocked && complaint.assignedWardenId) {
        await tx.notification.create({
          data: {
            userId: complaint.assignedWardenId,
            title: `Repair Blocked: ${complaint.complaintNumber}`,
            message: `Work on "${complaint.title}" is blocked: ${blockerReason.trim()}`,
            type: "REMINDER",
            link: `/warden/dashboard`,
          },
        });
      }

      return saved;
    });

    await logAudit({
      userId: user.id,
      action: isBlocked ? "COMPLAINT_BLOCKED" : "COMPLAINT_UNBLOCKED",
      entityType: "Complaint",
      entityId: complaint.id,
      details: { isBlocked, blockerReason: blockerReason || null },
    });

    return NextResponse.json({
      success: true,
      message: isBlocked ? "Maintenance blocker recorded." : "Blocker resolved.",
      complaint: updated,
    });
  } catch (error) {
    console.error("Blocker report error:", error);
    return NextResponse.json(
      { error: "Failed to update blocker status." },
      { status: 500 }
    );
  }
}
