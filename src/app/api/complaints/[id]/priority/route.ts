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

    if (user.role !== "WARDEN" && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only Hostel Wardens and Administrators can adjust complaint priority." },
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

    const { urgency, remarks } = await req.json();

    if (!["LOW", "NORMAL", "HIGH", "URGENT"].includes(urgency)) {
      return NextResponse.json(
        { error: "Invalid priority/urgency level." },
        { status: 400 }
      );
    }

    const oldUrgency = complaint.urgency;

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.complaint.update({
        where: { id: complaint.id },
        data: { urgency },
      });

      await tx.statusHistory.create({
        data: {
          complaintId: complaint.id,
          changedById: user.id,
          previousStatus: complaint.status,
          newStatus: complaint.status,
          remarks: remarks?.trim() || `Priority updated from ${oldUrgency} to ${urgency} by Warden`,
        },
      });

      return saved;
    });

    await logAudit({
      userId: user.id,
      action: "COMPLAINT_PRIORITY_REVISED",
      entityType: "Complaint",
      entityId: complaint.id,
      details: { previousUrgency: oldUrgency, newUrgency: urgency },
    });

    return NextResponse.json({
      success: true,
      message: `Priority updated to ${urgency}.`,
      complaint: updated,
    });
  } catch (error) {
    console.error("Priority update error:", error);
    return NextResponse.json(
      { error: "Failed to update priority." },
      { status: 500 }
    );
  }
}
