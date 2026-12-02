import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (user.role !== "WARDEN" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const startDateParam = searchParams.get("startDate");
    const endDateParam = searchParams.get("endDate");

    // Determine assigned hostels for this warden
    const assignedHostelIds = user.wardenAssignments?.map((a) => a.hostelId) || [];
    const baseWhere: any = {
      hostelId: { in: assignedHostelIds },
      isDraft: false,
    };

    if (startDateParam || endDateParam) {
      baseWhere.createdAt = {};
      if (startDateParam) baseWhere.createdAt.gte = new Date(startDateParam);
      if (endDateParam) baseWhere.createdAt.lte = new Date(endDateParam);
    }

    const now = new Date();

    const [allComplaints, resolvedComplaints, workOrders, feedbacks] = await Promise.all([
      prisma.complaint.findMany({
        where: baseWhere,
        select: {
          id: true,
          status: true,
          category: true,
          urgency: true,
          expectedResolutionDate: true,
          isAwaitingVerification: true,
          isBlocked: true,
          reopenCount: true,
          createdAt: true,
        },
      }),
      prisma.complaint.findMany({
        where: {
          ...baseWhere,
          resolvedAt: { not: null },
        },
        select: {
          createdAt: true,
          resolvedAt: true,
          closedAt: true,
        },
      }),
      prisma.workOrder.findMany({
        where: {
          complaint: { hostelId: { in: assignedHostelIds } },
          status: "COMPLETED",
          completedAt: { not: null },
        },
        select: {
          createdAt: true,
          completedAt: true,
          cycleNumber: true,
        },
      }),
      prisma.feedback.findMany({
        where: {
          complaint: { hostelId: { in: assignedHostelIds } },
        },
        include: {
          complaint: { select: { complaintNumber: true, title: true } },
          student: { select: { fullName: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
    ]);

    // Counts by status
    const statusCounts = {
      total: allComplaints.length,
      submitted: allComplaints.filter((c) => c.status === "SUBMITTED").length,
      assigned: allComplaints.filter((c) => c.status === "ASSIGNED").length,
      inProgress: allComplaints.filter((c) => c.status === "IN_PROGRESS").length,
      resolved: allComplaints.filter((c) => c.status === "RESOLVED").length,
      closed: allComplaints.filter((c) => c.status === "CLOSED").length,
      reopened: allComplaints.filter((c) => c.status === "REOPENED").length,
      unassigned: allComplaints.filter((c) => c.status === "SUBMITTED").length,
      reopenedAwaitingReassign: allComplaints.filter((c) => c.status === "REOPENED").length,
      awaitingVerification: allComplaints.filter((c) => c.isAwaitingVerification || c.status === "RESOLVED").length,
      overdue: allComplaints.filter((c) => {
        if (c.status === "RESOLVED" || c.status === "CLOSED") return false;
        return c.expectedResolutionDate && new Date(c.expectedResolutionDate) < now;
      }).length,
      blocked: allComplaints.filter((c) => c.isBlocked).length,
      totalReopenEvents: allComplaints.reduce((acc, c) => acc + (c.reopenCount || 0), 0),
    };

    // Category breakdown
    const categoryCounts = {
      ELECTRICITY: allComplaints.filter((c) => c.category === "ELECTRICITY").length,
      PLUMBING: allComplaints.filter((c) => c.category === "PLUMBING").length,
      INTERNET: allComplaints.filter((c) => c.category === "INTERNET").length,
      ROOM_FACILITIES: allComplaints.filter((c) => c.category === "ROOM_FACILITIES").length,
    };

    // 1. Total Complaint Lifetime Resolution Metrics
    // Formula: (resolvedAt - createdAt) across complaints
    let resolutionMetrics = {
      hasData: false,
      sampleSize: resolvedComplaints.length,
      avgHours: 0,
      minHours: 0,
      maxHours: 0,
      formattedAvg: "No resolved records yet",
      calculationMethod: "Total elapsed time from complaint submission to technician resolution (hours).",
    };

    if (resolvedComplaints.length > 0) {
      const durations = resolvedComplaints.map((c) => {
        const ms = new Date(c.resolvedAt!).getTime() - new Date(c.createdAt).getTime();
        return Math.max(0.1, ms / (1000 * 60 * 60));
      });

      const sum = durations.reduce((acc, d) => acc + d, 0);
      const avg = sum / durations.length;
      const min = Math.min(...durations);
      const max = Math.max(...durations);

      let formattedAvg = "";
      if (avg < 24) {
        formattedAvg = `${avg.toFixed(1)} hours`;
      } else {
        formattedAvg = `${(avg / 24).toFixed(1)} days (${avg.toFixed(0)} hrs)`;
      }

      resolutionMetrics = {
        hasData: true,
        sampleSize: durations.length,
        avgHours: parseFloat(avg.toFixed(1)),
        minHours: parseFloat(min.toFixed(1)),
        maxHours: parseFloat(max.toFixed(1)),
        formattedAvg,
        calculationMethod: "Total elapsed time from complaint submission to technician resolution (hours).",
      };
    }

    // 2. Specific Work-Order Cycle Resolution Time
    // Formula: (workOrder.completedAt - workOrder.createdAt) per work cycle
    let cycleResolutionMetrics = {
      hasData: false,
      sampleSize: workOrders.length,
      avgHours: 0,
      formattedAvg: "No completed work orders yet",
      calculationMethod: "Technician active execution duration per individual work order cycle (hours).",
    };

    if (workOrders.length > 0) {
      const cycleDurations = workOrders.map((wo) => {
        const ms = new Date(wo.completedAt!).getTime() - new Date(wo.createdAt).getTime();
        return Math.max(0.1, ms / (1000 * 60 * 60));
      });
      const cSum = cycleDurations.reduce((acc, d) => acc + d, 0);
      const cAvg = cSum / cycleDurations.length;

      cycleResolutionMetrics = {
        hasData: true,
        sampleSize: cycleDurations.length,
        avgHours: parseFloat(cAvg.toFixed(1)),
        formattedAvg: cAvg < 24 ? `${cAvg.toFixed(1)} hrs` : `${(cAvg / 24).toFixed(1)} days`,
        calculationMethod: "Technician active execution duration per individual work order cycle (hours).",
      };
    }

    // 3. Feedback Analytics (Calculated from actual student submissions)
    const feedbackList = await prisma.feedback.findMany({
      where: {
        complaint: { hostelId: { in: assignedHostelIds } },
      },
      select: {
        rating: true,
        qualityScore: true,
        timelinessScore: true,
        professionalismScore: true,
      },
    });

    const responseCount = feedbackList.length;
    let feedbackSummary = {
      hasData: false,
      responseCount: 0,
      avgOverall: 0,
      avgQuality: 0,
      avgTimeliness: 0,
      avgProfessionalism: 0,
      recentFeedback: [] as any[],
    };

    if (responseCount > 0) {
      const avg = (arr: (number | null)[]) => {
        const valid = arr.filter((n): n is number => n !== null && n !== undefined);
        return valid.length > 0 ? parseFloat((valid.reduce((a, b) => a + b, 0) / valid.length).toFixed(1)) : 0;
      };

      feedbackSummary = {
        hasData: true,
        responseCount,
        avgOverall: avg(feedbackList.map((f) => f.rating)),
        avgQuality: avg(feedbackList.map((f) => f.qualityScore)),
        avgTimeliness: avg(feedbackList.map((f) => f.timelinessScore)),
        avgProfessionalism: avg(feedbackList.map((f) => f.professionalismScore)),
        recentFeedback: feedbacks.map((f) => ({
          id: f.id,
          complaintNumber: f.complaint?.complaintNumber || "General",
          complaintTitle: f.complaint?.title || (f.category ? f.category.replace(/_/g, " ") : "General Feedback"),
          studentName: f.student.fullName,
          rating: f.rating,
          qualityScore: f.qualityScore,
          timelinessScore: f.timelinessScore,
          professionalismScore: f.professionalismScore,
          comments: f.comments,
          cycleNumber: f.cycleNumber,
          createdAt: f.createdAt,
        })),
      };
    }

    return NextResponse.json({
      statusCounts,
      categoryCounts,
      resolutionMetrics,
      cycleResolutionMetrics,
      feedbackSummary,
    });
  } catch (error) {
    console.error("Warden stats error:", error);
    return NextResponse.json(
      { error: "Failed to compile warden metrics." },
      { status: 500 }
    );
  }
}
