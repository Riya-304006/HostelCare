import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";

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
        { error: "Only wardens and administrators can respond to feedback." },
        { status: 403 }
      );
    }

    const feedback = await prisma.feedback.findUnique({
      where: { id: params.id },
      include: {
        complaint: true,
      },
    });

    if (!feedback) {
      return NextResponse.json(
        { error: "Feedback record not found." },
        { status: 404 }
      );
    }

    // Check hostel assignment for warden
    if (user.role === "WARDEN" && feedback.hostelId) {
      const assignment = await prisma.wardenHostelAssignment.findFirst({
        where: {
          wardenId: user.id,
          hostelId: feedback.hostelId,
          isActive: true,
        },
      });

      if (!assignment) {
        return NextResponse.json(
          { error: "You are not assigned to manage feedback for this hostel." },
          { status: 403 }
        );
      }
    }

    const body = await req.json();
    const { response, markReviewed = true } = body;

    if (!response || !response.trim()) {
      return NextResponse.json(
        { error: "Response text is required." },
        { status: 400 }
      );
    }

    const updatedFeedback = await prisma.$transaction(async (tx) => {
      const fb = await tx.feedback.update({
        where: { id: feedback.id },
        data: {
          status: markReviewed ? "REVIEWED" : feedback.status,
          authorityResponse: response.trim(),
          authorityRespondedAt: new Date(),
          authorityResponderId: user.id,
        },
        include: {
          authorityResponder: {
            select: { id: true, fullName: true },
          },
        },
      });

      // Dispatch notification to the student
      await createNotification({
        userId: feedback.studentId,
        title: "Authority Responded to Your Feedback",
        message: `An authority has reviewed and responded to your feedback${
          feedback.complaint ? ` for ${feedback.complaint.complaintNumber}` : ""
        }.`,
        type: "SYSTEM",
        link: "/student/feedback",
        complaintId: feedback.complaintId || undefined,
        tx,
      });

      return fb;
    });

    await logAudit({
      userId: user.id,
      action: "FEEDBACK_RESPONSE_POSTED",
      entityType: "Feedback",
      entityId: feedback.id,
      details: {
        feedbackId: feedback.id,
        studentId: feedback.studentId,
        responseSnippet: response.trim().substring(0, 100),
      },
    });

    return NextResponse.json({
      success: true,
      message: "Response recorded and student notified successfully.",
      feedback: updatedFeedback,
    });
  } catch (error: any) {
    console.error("Error responding to feedback:", error);
    return NextResponse.json(
      { error: "Failed to submit authority response." },
      { status: 500 }
    );
  }
}
