import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);

    // Option to fetch eligible resolved/closed complaints for the student
    if (searchParams.get("resolvedComplaints") === "true") {
      if (user.role !== "STUDENT") {
        return NextResponse.json(
          { error: "Only students can fetch their eligible complaints." },
          { status: 403 }
        );
      }

      const complaints = await prisma.complaint.findMany({
        where: {
          studentId: user.id,
          status: { in: ["RESOLVED", "CLOSED"] },
        },
        select: {
          id: true,
          complaintNumber: true,
          title: true,
          status: true,
          currentCycle: true,
          createdAt: true,
          feedbacks: {
            select: {
              cycleNumber: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      });

      const formatted = complaints.map((c) => ({
        id: c.id,
        complaintNumber: c.complaintNumber,
        title: c.title,
        status: c.status,
        currentCycle: c.currentCycle,
        createdAt: c.createdAt,
        hasFeedbackForCurrentCycle: c.feedbacks.some(
          (f) => f.cycleNumber === c.currentCycle
        ),
      }));

      return NextResponse.json({ complaints: formatted });
    }

    // Student: View own submitted feedback
    if (user.role === "STUDENT") {
      const feedbacks = await prisma.feedback.findMany({
        where: { studentId: user.id },
        include: {
          complaint: {
            select: {
              id: true,
              complaintNumber: true,
              title: true,
              status: true,
              createdAt: true,
            },
          },
          hostel: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
          authorityResponder: {
            select: {
              id: true,
              fullName: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      });

      return NextResponse.json({ feedbacks });
    }

    // Warden or Admin: View feedback for assigned hostels
    if (user.role === "WARDEN" || user.role === "ADMIN") {
      let allowedHostelIds: string[] = [];
      if (user.role === "WARDEN") {
        const assignments = await prisma.wardenHostelAssignment.findMany({
          where: { wardenId: user.id, isActive: true },
          select: { hostelId: true },
        });
        allowedHostelIds = assignments.map((a) => a.hostelId);
      }

      const typeFilter = searchParams.get("type"); // "COMPLAINT" | "GENERAL"
      const ratingFilter = searchParams.get("rating");
      const statusFilter = searchParams.get("status"); // "PENDING" | "REVIEWED"
      const hostelFilter = searchParams.get("hostelId");
      const complaintFilter = searchParams.get("complaintId");
      const dateFilter = searchParams.get("date"); // "today" | "week" | "month"

      const where: any = {};

      if (user.role === "WARDEN") {
        if (hostelFilter) {
          if (!allowedHostelIds.includes(hostelFilter)) {
            return NextResponse.json(
              { error: "Access denied to requested hostel feedback." },
              { status: 403 }
            );
          }
          where.hostelId = hostelFilter;
        } else {
          where.hostelId = { in: allowedHostelIds };
        }
      } else if (hostelFilter) {
        where.hostelId = hostelFilter;
      }

      if (typeFilter && (typeFilter === "COMPLAINT" || typeFilter === "GENERAL")) {
        where.feedbackType = typeFilter;
      }

      if (ratingFilter) {
        const r = parseInt(ratingFilter, 10);
        if (!isNaN(r)) where.rating = r;
      }

      if (statusFilter && (statusFilter === "PENDING" || statusFilter === "REVIEWED")) {
        where.status = statusFilter;
      }

      if (complaintFilter) {
        where.complaintId = complaintFilter;
      }

      if (dateFilter) {
        const now = new Date();
        if (dateFilter === "today") {
          const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          where.createdAt = { gte: startOfToday };
        } else if (dateFilter === "week") {
          const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          where.createdAt = { gte: weekAgo };
        } else if (dateFilter === "month") {
          const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          where.createdAt = { gte: monthAgo };
        }
      }

      const feedbacks = await prisma.feedback.findMany({
        where,
        include: {
          student: {
            select: {
              id: true,
              fullName: true,
              email: true,
              studentProfile: {
                select: {
                  rollNumber: true,
                  roomNumber: true,
                  floorNumber: true,
                },
              },
            },
          },
          complaint: {
            select: {
              id: true,
              complaintNumber: true,
              title: true,
              status: true,
              createdAt: true,
            },
          },
          hostel: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
          authorityResponder: {
            select: {
              id: true,
              fullName: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      });

      return NextResponse.json({ feedbacks });
    }

    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  } catch (error: any) {
    console.error("Error fetching feedbacks:", error);
    return NextResponse.json(
      { error: "Failed to retrieve feedback records." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (user.role !== "STUDENT") {
      return NextResponse.json(
        { error: "Only students can submit feedback." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      feedbackType = "COMPLAINT",
      complaintId,
      category,
      rating,
      qualityScore,
      timelinessScore,
      professionalismScore,
      cleanlinessScore,
      comments,
    } = body;

    // Validate rating
    const numericRating = parseInt(rating, 10);
    if (isNaN(numericRating) || numericRating < 1 || numericRating > 5) {
      return NextResponse.json(
        { error: "Rating must be an integer between 1 and 5." },
        { status: 400 }
      );
    }

    const studentProfile = await prisma.studentProfile.findUnique({
      where: { userId: user.id },
    });

    if (feedbackType === "GENERAL") {
      const validCategories = [
        "MAINTENANCE_SERVICE",
        "HOSTEL_MANAGEMENT",
        "WEBSITE_EXPERIENCE",
        "OTHER",
      ];

      if (!category || !validCategories.includes(category)) {
        return NextResponse.json(
          {
            error:
              "Category is required for general feedback. Choose from Maintenance Service, Hostel Management, Website Experience, or Other.",
          },
          { status: 400 }
        );
      }

      if (!comments || !comments.trim()) {
        return NextResponse.json(
          { error: "Message/comments are required for general feedback." },
          { status: 400 }
        );
      }

      const feedback = await prisma.$transaction(async (tx) => {
        const fb = await tx.feedback.create({
          data: {
            studentId: user.id,
            feedbackType: "GENERAL",
            category,
            hostelId: studentProfile?.hostelId || null,
            rating: numericRating,
            comments: comments.trim(),
            status: "PENDING",
            cycleNumber: 1,
          },
        });

        // Notify wardens for this hostel
        if (studentProfile?.hostelId) {
          const wardens = await tx.wardenHostelAssignment.findMany({
            where: { hostelId: studentProfile.hostelId, isActive: true },
            select: { wardenId: true },
          });

          for (const w of wardens) {
            await createNotification({
              userId: w.wardenId,
              title: "New General Feedback",
              message: `A student submitted general feedback regarding ${category.replace(/_/g, " ")}.`,
              type: "FEEDBACK_REQUEST",
              link: "/warden/feedback",
              dedupKey: `gen-feedback-${fb.id}-${w.wardenId}`,
              tx,
            });
          }
        }

        return fb;
      });

      await logAudit({
        userId: user.id,
        action: "GENERAL_FEEDBACK_SUBMITTED",
        entityType: "Feedback",
        entityId: feedback.id,
        details: { category, rating: numericRating },
      });

      return NextResponse.json(
        {
          success: true,
          message: "Thank you for your general feedback.",
          feedback,
        },
        { status: 201 }
      );
    }

    // Otherwise, COMPLAINT Feedback
    if (!complaintId) {
      return NextResponse.json(
        { error: "Complaint ID is required for complaint-specific feedback." },
        { status: 400 }
      );
    }

    const complaint = await prisma.complaint.findUnique({
      where: { id: complaintId },
    });

    if (!complaint) {
      return NextResponse.json(
        { error: "Complaint not found." },
        { status: 404 }
      );
    }

    if (complaint.studentId !== user.id) {
      return NextResponse.json(
        { error: "You can only submit feedback for your own complaints." },
        { status: 403 }
      );
    }

    if (complaint.status !== "RESOLVED" && complaint.status !== "CLOSED") {
      return NextResponse.json(
        { error: "Feedback can only be submitted after work is marked resolved or closed." },
        { status: 400 }
      );
    }

    const currentCycle = complaint.currentCycle || 1;

    // Check if feedback already exists for this cycle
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
        { error: `Feedback for cycle ${currentCycle} has already been recorded.` },
        { status: 409 }
      );
    }

    const parseSubScore = (s: any) => {
      if (s === undefined || s === null || s === "") return null;
      const num = parseInt(s, 10);
      return isNaN(num) || num < 1 || num > 5 ? null : num;
    };

    const feedback = await prisma.$transaction(async (tx) => {
      const fb = await tx.feedback.create({
        data: {
          complaintId: complaint.id,
          studentId: user.id,
          feedbackType: "COMPLAINT",
          hostelId: complaint.hostelId,
          rating: numericRating,
          qualityScore: parseSubScore(qualityScore),
          timelinessScore: parseSubScore(timelinessScore),
          professionalismScore: parseSubScore(professionalismScore),
          cleanlinessScore: parseSubScore(cleanlinessScore),
          comments: comments ? comments.trim() : null,
          cycleNumber: currentCycle,
          status: "PENDING",
        },
      });

      // Notify technician if assigned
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

      // Notify wardens
      const wardens = await tx.wardenHostelAssignment.findMany({
        where: { hostelId: complaint.hostelId, isActive: true },
        select: { wardenId: true },
      });

      for (const w of wardens) {
        await createNotification({
          userId: w.wardenId,
          title: `Feedback Logged: ${complaint.complaintNumber}`,
          message: `Student submitted feedback (${numericRating}/5) for cycle ${currentCycle}.`,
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
      action: "COMPLAINT_FEEDBACK_SUBMITTED",
      entityType: "Feedback",
      entityId: feedback.id,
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
        message: "Thank you for your feedback on this complaint resolution.",
        feedback,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Feedback creation error:", error);
    return NextResponse.json(
      { error: "Failed to submit feedback. Please try again." },
      { status: 500 }
    );
  }
}
