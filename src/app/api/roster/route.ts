import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.toLowerCase().trim();
    const availability = searchParams.get("availability"); // "ON_DUTY" | "OFF_DUTY" | "ON_LEAVE" | "EMERGENCY_ONLY"
    const requestedHostelId = searchParams.get("hostelId");

    let hostelIds: string[] = [];
    let onlyActive = true;

    if (user.role === "STUDENT") {
      const studentProfile = await prisma.studentProfile.findUnique({
        where: { userId: user.id },
      });
      if (!studentProfile) {
        return NextResponse.json(
          { error: "Student profile not found." },
          { status: 404 }
        );
      }
      hostelIds = [studentProfile.hostelId];
      onlyActive = true; // Students only see active published roster
    } else if (user.role === "WARDEN") {
      const assignments = await prisma.wardenHostelAssignment.findMany({
        where: { wardenId: user.id, isActive: true },
        select: { hostelId: true },
      });
      const assignedIds = assignments.map((a) => a.hostelId);

      if (requestedHostelId) {
        if (!assignedIds.includes(requestedHostelId)) {
          return NextResponse.json(
            { error: "Access denied to requested hostel roster." },
            { status: 403 }
          );
        }
        hostelIds = [requestedHostelId];
      } else {
        hostelIds = assignedIds;
      }
      // Wardens can see both active and inactive entries
      onlyActive = searchParams.get("includeInactive") === "false";
    } else if (user.role === "ADMIN" || user.role === "TECHNICIAN") {
      if (requestedHostelId) {
        hostelIds = [requestedHostelId];
      } else {
        const allHostels = await prisma.hostel.findMany({
          select: { id: true },
        });
        hostelIds = allHostels.map((h) => h.id);
      }
      onlyActive = user.role === "TECHNICIAN";
    }

    const where: any = {
      hostelId: { in: hostelIds },
    };

    if (onlyActive) {
      where.isActive = true;
    }

    if (availability) {
      where.availabilityStatus = availability;
    }

    const entries = await prisma.managementRoster.findMany({
      where,
      include: {
        hostel: {
          select: { id: true, name: true, code: true },
        },
        createdBy: {
          select: { id: true, fullName: true },
        },
        updatedBy: {
          select: { id: true, fullName: true },
        },
      },
      orderBy: [
        { availabilityStatus: "asc" },
        { designation: "asc" },
        { staffName: "asc" },
      ],
    });

    // Client-side or in-memory search across text fields if specified
    const filteredEntries = search
      ? entries.filter(
          (e) =>
            e.staffName.toLowerCase().includes(search) ||
            e.designation.toLowerCase().includes(search) ||
            e.department.toLowerCase().includes(search) ||
            (e.floorCoverage && e.floorCoverage.toLowerCase().includes(search)) ||
            (e.officialEmail && e.officialEmail.toLowerCase().includes(search)) ||
            (e.officialPhone && e.officialPhone.toLowerCase().includes(search))
        )
      : entries;

    // Find the latest update timestamp
    let lastUpdated: Date | null = null;
    for (const e of entries) {
      if (!lastUpdated || e.updatedAt > lastUpdated) {
        lastUpdated = e.updatedAt;
      }
    }

    return NextResponse.json({
      entries: filteredEntries,
      total: filteredEntries.length,
      lastUpdated: lastUpdated ? lastUpdated.toISOString() : null,
    });
  } catch (error: any) {
    console.error("Error fetching roster:", error);
    return NextResponse.json(
      { error: "Failed to retrieve management roster." },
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

    if (user.role !== "WARDEN" && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only wardens and administrators can manage the staff roster." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      staffName,
      designation,
      department,
      hostelId,
      floorCoverage,
      officialEmail,
      officialPhone,
      dutyDays,
      dutyStartTime,
      dutyEndTime,
      availabilityStatus = "ON_DUTY",
      effectiveStartDate,
      effectiveEndDate,
      isActive = true,
    } = body;

    // Validation
    if (!staffName || !staffName.trim()) {
      return NextResponse.json({ error: "Staff name is required." }, { status: 400 });
    }
    if (!designation || !designation.trim()) {
      return NextResponse.json({ error: "Designation/role is required." }, { status: 400 });
    }
    if (!department || !department.trim()) {
      return NextResponse.json({ error: "Department is required." }, { status: 400 });
    }
    if (!hostelId) {
      return NextResponse.json({ error: "Assigned hostel is required." }, { status: 400 });
    }
    if (!dutyDays || !dutyDays.trim()) {
      return NextResponse.json({ error: "Duty days are required (e.g., Mon - Fri)." }, { status: 400 });
    }
    if (!dutyStartTime || !dutyEndTime) {
      return NextResponse.json({ error: "Duty start and end times are required." }, { status: 400 });
    }

    // Check hostel assignment for warden
    if (user.role === "WARDEN") {
      const assignment = await prisma.wardenHostelAssignment.findFirst({
        where: { wardenId: user.id, hostelId, isActive: true },
      });
      if (!assignment) {
        return NextResponse.json(
          { error: "You are not assigned to manage the roster for this hostel." },
          { status: 403 }
        );
      }
    }

    const entry = await prisma.managementRoster.create({
      data: {
        staffName: staffName.trim(),
        designation: designation.trim(),
        department: department.trim(),
        hostelId,
        floorCoverage: floorCoverage ? floorCoverage.trim() : null,
        officialEmail: officialEmail ? officialEmail.trim() : null,
        officialPhone: officialPhone ? officialPhone.trim() : null,
        dutyDays: dutyDays.trim(),
        dutyStartTime: dutyStartTime.trim(),
        dutyEndTime: dutyEndTime.trim(),
        availabilityStatus,
        effectiveStartDate: effectiveStartDate ? new Date(effectiveStartDate) : null,
        effectiveEndDate: effectiveEndDate ? new Date(effectiveEndDate) : null,
        isActive: Boolean(isActive),
        createdById: user.id,
      },
      include: {
        hostel: {
          select: { id: true, name: true, code: true },
        },
      },
    });

    await logAudit({
      userId: user.id,
      action: "ROSTER_ENTRY_CREATED",
      entityType: "ManagementRoster",
      entityId: entry.id,
      details: {
        staffName: entry.staffName,
        designation: entry.designation,
        hostelId: entry.hostelId,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Staff member added to roster successfully.",
        entry,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Error creating roster entry:", error);
    return NextResponse.json(
      { error: "Failed to create roster entry." },
      { status: 500 }
    );
  }
}
