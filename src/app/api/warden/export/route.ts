import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateCsv } from "@/lib/csv";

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

    // Enforce assigned hostel boundaries strictly
    const assignedHostelIds = user.wardenAssignments?.map((a) => a.hostelId) || [];

    const complaints = await prisma.complaint.findMany({
      where: {
        hostelId: { in: assignedHostelIds },
        isDraft: false,
      },
      include: {
        hostel: { select: { name: true, code: true } },
        student: {
          select: {
            fullName: true,
            email: true,
            studentProfile: { select: { rollNumber: true } },
          },
        },
        assignedTechnician: {
          select: { fullName: true, email: true },
        },
        feedbacks: {
          orderBy: { cycleNumber: "desc" },
          take: 1,
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const headers = [
      "Complaint ID",
      "Title",
      "Category",
      "Priority/Urgency",
      "Status",
      "Student Name",
      "Student Roll Number",
      "Hostel Name",
      "Floor",
      "Room / Location",
      "Assigned Technician",
      "Submission Date (IST)",
      "Target ETA (IST)",
      "Resolved At (IST)",
      "Closed At (IST)",
      "Reopen Count",
      "Work Cycles",
      "Latest Feedback Rating",
      "Resolution Summary",
    ];

    const rows = complaints.map((c) => {
      const loc = c.roomSnapshot
        ? `Room ${c.roomSnapshot}`
        : c.sharedAreaDetails || "Shared Facility";

      const createdIST = new Date(c.createdAt).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
      });
      const etaIST = c.expectedResolutionDate
        ? new Date(c.expectedResolutionDate).toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata",
          })
        : "N/A";
      const resolvedIST = c.resolvedAt
        ? new Date(c.resolvedAt).toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata",
          })
        : "N/A";
      const closedIST = c.closedAt
        ? new Date(c.closedAt).toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata",
          })
        : "N/A";

      const latestFb = c.feedbacks && c.feedbacks.length > 0 ? `${c.feedbacks[0].rating}/5` : "N/A";

      return [
        c.complaintNumber,
        c.title,
        c.category,
        c.urgency,
        c.status,
        c.student?.fullName || "N/A",
        c.student?.studentProfile?.rollNumber || "N/A",
        c.hostelNameSnapshot,
        c.floorSnapshot,
        loc,
        c.assignedTechnician?.fullName || "Unassigned",
        createdIST,
        etaIST,
        resolvedIST,
        closedIST,
        c.reopenCount,
        c.currentCycle,
        latestFb,
        c.resolutionSummary || "N/A",
      ];
    });

    const csvContent = generateCsv(headers, rows);
    const filename = `hostelcare_complaints_${new Date().toISOString().slice(0, 10)}.csv`;

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("CSV export error:", error);
    return NextResponse.json(
      { error: "Failed to export complaint records." },
      { status: 500 }
    );
  }
}
