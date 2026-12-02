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

    if (user.role !== "TECHNICIAN" && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only assigned maintenance technicians can request estimate revisions." },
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
    const { requestedETA, requestedETAReason } = body;

    if (!requestedETA || !requestedETAReason || !requestedETAReason.trim()) {
      return NextResponse.json(
        { error: "Both proposed date/time and justification reason are required." },
        { status: 400 }
      );
    }

    const parsedDate = new Date(requestedETA);
    if (isNaN(parsedDate.getTime())) {
      return NextResponse.json(
        { error: "Invalid date/time format." },
        { status: 400 }
      );
    }

    const updated = await prisma.complaint.update({
      where: { id: complaint.id },
      data: {
        requestedETA: parsedDate,
        requestedETAReason: requestedETAReason.trim(),
      },
    });

    // Notify Warden(s)
    const wardensToNotify = complaint.assignedWardenId
      ? [{ wardenId: complaint.assignedWardenId }]
      : await prisma.wardenHostelAssignment.findMany({
          where: { hostelId: complaint.hostelId, isActive: true },
          select: { wardenId: true },
        });

    for (const w of wardensToNotify) {
      await createNotification({
        userId: w.wardenId,
        title: `ETA Revision Request: ${complaint.complaintNumber}`,
        message: `Technician ${user.fullName} requested target ETA revision to ${parsedDate.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}. Reason: ${requestedETAReason.trim()}`,
        type: "REMINDER",
        link: `/student/complaints/${complaint.id}`,
        complaintId: complaint.id,
        dedupKey: `eta-req-${complaint.id}-${parsedDate.getTime()}-${w.wardenId}`,
      });
    }

    await logAudit({
      userId: user.id,
      action: "TECHNICIAN_REQUEST_ETA_REVISION",
      entityType: "Complaint",
      entityId: complaint.id,
      details: {
        requestedETA: parsedDate,
        reason: requestedETAReason.trim(),
      },
    });

    return NextResponse.json({
      success: true,
      message: "Estimate revision request submitted to Hostel Warden for review.",
      complaint: updated,
    });
  } catch (error) {
    console.error("Estimate request error:", error);
    return NextResponse.json(
      { error: "Failed to submit estimate request." },
      { status: 500 }
    );
  }
}
