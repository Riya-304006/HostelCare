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

    const { allowed, complaint, reason } = await canAccessComplaint(user, params.id);
    if (!allowed || !complaint) {
      return NextResponse.json({ error: reason || "Forbidden" }, { status: 403 });
    }

    // Only the complaint owner (reporting student) can submit feedback
    if (complaint.studentId !== user.id) {
      return NextResponse.json(
        { error: "Only the student who reported this complaint can submit feedback." },
        { status: 403 }
      );
    }

    // Feedback can be submitted once resolved or closed
    if (complaint.status !== "RESOLVED" && complaint.status !== "CLOSED") {
      return NextResponse.json(
        { error: "Feedback can only be submitted after work is marked resolved or closed." },
        { status: 400 }
      );
    }

    const body = await req.json();
    const {
      rating,
      qualityScore,
      timelinessScore,
      professionalismScore,
      cleanlinessScore,
      comments,
    } = body;

    // Validate overall rating (mandatory: 1 to 5)
    const numericRating = parseInt(rating, 10);
    if (isNaN(numericRating) || numericRating < 1 || numericRating > 5) {
      return NextResponse.json(
        { error: "Overall rating must be an integer between 1 and 5." },
        { status: 400 }
      );
    }

    // Helper to validate optional 1-5 subscores
    const validateSubScore = (score: any, name: string) => {
      if (score === undefined || score === null || score === "") return null;
      const num = parseInt(score, 10);
      if (isNaN(num) || num < 1 || num > 5) {
        throw new Error(`${name} score must be between 1 and 5.`);
      }
      return num;
    };

    let quality: number | null = null;
    let timeliness: number | null = null;
    let professionalism: number | null = null;
    let cleanliness: number | null = null;

    try {
      quality = validateSubScore(qualityScore, "Quality");
      timeliness = validateSubScore(timelinessScore, "Timeliness");
      professionalism = validateSubScore(professionalismScore, "Professionalism");
      cleanliness = validateSubScore(cleanlinessScore, "Cleanliness");
    } catch (e: any) {
      return NextResponse.json({ error: e.message }, { status: 400 });
    }

    const currentCycle = complaint.currentCycle || 1;

    // Check if feedback already submitted for this specific cycle
    const existing = await prisma.feedback.findUnique({
      where: {
        complaintId_cycleNumber: {
          complaintId: complaint.id,
          cycleNumber: currentCycle,
        },
      },
    });

    if (existing) {
      return NextResponse.json(
        { error: `Feedback for maintenance cycle ${currentCycle} has already been recorded.` },
        { status: 409 }
      );
    }

    const newFeedback = await prisma.$transaction(async (tx) => {
      const fb = await tx.feedback.create({
        data: {
          complaintId: complaint.id,
          studentId: user.id,
          hostelId: complaint.hostelId,
          feedbackType: "COMPLAINT",
          rating: numericRating,
          qualityScore: quality,
          timelinessScore: timeliness,
          professionalismScore: professionalism,
          cleanlinessScore: cleanliness,
          comments: comments ? comments.trim() : null,
          cycleNumber: currentCycle,
        },
      });

      // Notify assigned technician if present
      if (complaint.assignedTechnicianId) {
        await createNotification({
          userId: complaint.assignedTechnicianId,
          title: `Student Feedback: ${complaint.complaintNumber}`,
          message: `Student left a ${numericRating}/5 rating for work cycle ${currentCycle}.`,
          type: "FEEDBACK_REQUEST",
          link: `/student/complaints/${complaint.id}`,
          complaintId: complaint.id,
          dedupKey: `feedback-tech-${complaint.id}-cycle-${currentCycle}`,
          tx,
        });
      }

      // Notify hostel wardens
      const wardens = await tx.wardenHostelAssignment.findMany({
        where: { hostelId: complaint.hostelId, isActive: true },
        select: { wardenId: true },
      });

      for (const w of wardens) {
        await createNotification({
          userId: w.wardenId,
          title: `Feedback Logged: ${complaint.complaintNumber}`,
          message: `Student submitted feedback (${numericRating}/5 stars) for cycle ${currentCycle}.`,
          type: "FEEDBACK_REQUEST",
          link: `/student/complaints/${complaint.id}`,
          complaintId: complaint.id,
          dedupKey: `feedback-warden-${complaint.id}-${w.wardenId}-cycle-${currentCycle}`,
          tx,
        });
      }

      return fb;
    });

    await logAudit({
      userId: user.id,
      action: "FEEDBACK_SUBMITTED",
      entityType: "Feedback",
      entityId: newFeedback.id,
      details: {
        complaintId: complaint.id,
        complaintNumber: complaint.complaintNumber,
        cycleNumber: currentCycle,
        rating: numericRating,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Thank you for providing feedback on your maintenance resolution.",
        feedback: newFeedback,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Feedback submission error:", error);
    return NextResponse.json(
      { error: "Failed to record feedback. Please try again." },
      { status: 500 }
    );
  }
}

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { allowed, complaint, reason } = await canAccessComplaint(user, params.id);
    if (!allowed || !complaint) {
      return NextResponse.json({ error: reason || "Forbidden" }, { status: 403 });
    }

    const feedbacks = await prisma.feedback.findMany({
      where: { complaintId: complaint.id },
      orderBy: { cycleNumber: "desc" },
    });

    return NextResponse.json({ feedbacks });
  } catch (error) {
    console.error("Error fetching feedback:", error);
    return NextResponse.json(
      { error: "Failed to load feedback." },
      { status: 500 }
    );
  }
}
