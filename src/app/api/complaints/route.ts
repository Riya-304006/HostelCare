import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { checkRateLimit } from "@/lib/rateLimit";
import { createNotification } from "@/lib/notifications";
import { APP_CONFIG } from "@/lib/config";

export const dynamic = "force-dynamic";


// Helper to generate formatted sequential complaint number e.g. HC-2026-0005
async function generateComplaintNumber(): Promise<string> {
  const currentYear = new Date().getFullYear();
  const prefix = `HC-${currentYear}-`;
  
  // Find highest complaint number for this year
  const highest = await prisma.complaint.findFirst({
    where: {
      complaintNumber: {
        startsWith: prefix,
      },
    },
    orderBy: {
      complaintNumber: "desc",
    },
    select: {
      complaintNumber: true,
    },
  });

  let nextNum = 1;
  if (highest && highest.complaintNumber) {
    const parts = highest.complaintNumber.split("-");
    const lastNum = parseInt(parts[parts.length - 1], 10);
    if (!isNaN(lastNum)) {
      nextNum = lastNum + 1;
    }
  }

  // Ensure uniqueness against collisions
  while (true) {
    const candidate = `${prefix}${String(nextNum).padStart(4, "0")}`;
    const exists = await prisma.complaint.findUnique({
      where: { complaintNumber: candidate },
      select: { id: true },
    });
    if (!exists) {
      return candidate;
    }
    nextNum++;
  }
}

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const category = searchParams.get("category");
    const status = searchParams.get("status");
    const urgency = searchParams.get("urgency");
    const hostelId = searchParams.get("hostelId");
    const floor = searchParams.get("floor");
    const technicianId = searchParams.get("technicianId");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const sort = searchParams.get("sort") || "newest";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.max(1, Math.min(100, parseInt(searchParams.get("limit") || "10", 10)));
    const isDraftParam = searchParams.get("isDraft");
    const isDraft = isDraftParam === "true";

    // Build base filter according to role permissions
    let baseWhere: any = { isDraft };

    if (user.role === "STUDENT") {
      baseWhere.studentId = user.id;
    } else if (user.role === "WARDEN") {
      const assignedHostelIds = user.wardenAssignments?.map((a) => a.hostelId) || [];
      if (hostelId && assignedHostelIds.includes(hostelId)) {
        baseWhere.hostelId = hostelId;
      } else {
        baseWhere.hostelId = { in: assignedHostelIds };
      }
    } else if (user.role === "TECHNICIAN") {
      baseWhere.OR = [
        { assignedTechnicianId: user.id },
        { workOrders: { some: { technicianId: user.id } } },
      ];
    }

    // Floor filter
    if (floor && floor !== "ALL") {
      baseWhere.floorSnapshot = floor;
    }

    // Technician filter
    if (technicianId && technicianId !== "ALL") {
      if (technicianId === "UNASSIGNED") {
        baseWhere.assignedTechnicianId = null;
      } else {
        baseWhere.assignedTechnicianId = technicianId;
      }
    }

    // Date range filter
    if (startDate || endDate) {
      baseWhere.createdAt = {};
      if (startDate) {
        baseWhere.createdAt.gte = new Date(startDate);
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        baseWhere.createdAt.lte = end;
      }
    }


    // Apply search query
    if (search.trim()) {
      const cleanSearch = search.trim();
      baseWhere.AND = [
        ...(baseWhere.AND || []),
        {
          OR: [
            { complaintNumber: { contains: cleanSearch } },
            { title: { contains: cleanSearch } },
            { description: { contains: cleanSearch } },
          ],
        },
      ];
    }

    // Apply category filter
    if (category && category !== "ALL") {
      baseWhere.category = category;
    }

    // Apply status filter
    if (status && status !== "ALL") {
      if (status === "AWAITING_VERIFICATION") {
        baseWhere.isAwaitingVerification = true;
      } else if (status === "OVERDUE") {
        baseWhere.isOverdue = true;
      } else {
        baseWhere.status = status;
      }
    }

    // Apply urgency filter
    if (urgency && urgency !== "ALL") {
      baseWhere.urgency = urgency;
    }

    // Determine sort order
    let orderBy: any = { createdAt: "desc" };
    if (sort === "oldest") {
      orderBy = { createdAt: "asc" };
    } else if (sort === "expected_date") {
      orderBy = { expectedResolutionDate: "asc" };
    }

    // Execute queries in parallel: complaints, total filtered count, and summary counts
    const skip = (page - 1) * limit;

    const [complaints, totalFiltered, allStudentComplaints] = await Promise.all([
      prisma.complaint.findMany({
        where: baseWhere,
        include: {
          attachments: { select: { id: true, fileName: true, fileType: true, fileSize: true, originalName: true } },
          hostel: { select: { id: true, name: true, code: true, type: true } },
          student: {
            select: {
              id: true,
              fullName: true,
              email: true,
              studentProfile: {
                select: {
                  rollNumber: true,
                  hostelType: true,
                  floorNumber: true,
                  roomNumber: true,
                  mobileNumber: true,
                },
              },
            },
          },
          assignedTechnician: {
            select: {
              id: true,
              fullName: true,
              email: true,
              technicianProfile: {
                select: { specialization: true, phone: true },
              },
            },
          },
          assignedWarden: {
            select: { id: true, fullName: true, email: true },
          },
        },
        orderBy,
        skip,
        take: limit,
      }),
      prisma.complaint.count({ where: baseWhere }),

      // Unfiltered summary counts for student/warden/technician (excluding drafts)
      prisma.complaint.findMany({
        where: {
          ...(user.role === "STUDENT"
            ? { studentId: user.id }
            : user.role === "WARDEN"
            ? { hostelId: { in: user.wardenAssignments?.map((a) => a.hostelId) || [] } }
            : {}),
          isDraft: false,
        },
        select: {
          status: true,
          isAwaitingVerification: true,
          isOverdue: true,
        },
      }),
    ]);

    // Calculate summary statistics
    const summary = {
      total: allStudentComplaints.length,
      submitted: allStudentComplaints.filter((c) => c.status === "SUBMITTED").length,
      assigned: allStudentComplaints.filter((c) => c.status === "ASSIGNED").length,
      inProgress: allStudentComplaints.filter((c) => c.status === "IN_PROGRESS").length,
      resolved: allStudentComplaints.filter((c) => c.status === "RESOLVED").length,
      closed: allStudentComplaints.filter((c) => c.status === "CLOSED").length,
      reopened: allStudentComplaints.filter((c) => c.status === "REOPENED").length,
      awaitingVerification: allStudentComplaints.filter((c) => c.isAwaitingVerification).length,
      overdue: allStudentComplaints.filter((c) => c.isOverdue).length,
    };

    return NextResponse.json({
      complaints,
      pagination: {
        page,
        limit,
        total: totalFiltered,
        totalPages: Math.ceil(totalFiltered / limit),
      },
      summary,
    });
  } catch (error) {
    console.error("Error fetching complaints:", error);
    return NextResponse.json(
      { error: "Failed to retrieve complaints." },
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
        { error: "Only students are permitted to register complaints." },
        { status: 403 }
      );
    }

    // Rate limit per student: max 15 submissions per minute
    const limit = checkRateLimit(`complaint:${user.id}`, 15, 60);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Too many submissions. Please wait ${limit.resetInSeconds} seconds before submitting again.` },
        { status: 429 }
      );
    }

    const body = await req.json();
    const {
      title,
      description,
      category,
      urgency = "NORMAL",
      locationType = "ROOM",
      hostelId,
      floorNumber,
      roomNumber,
      sharedAreaDetails,
      preferredVisitTime,
      attachmentIds = [],
      isDraft = false,
      idempotencyKey,
    } = body;

    // 1. Duplicate submission prevention via idempotency key
    if (idempotencyKey) {
      const existing = await prisma.complaint.findUnique({
        where: { idempotencyKey },
        include: { attachments: true },
      });
      if (existing) {
        return NextResponse.json({
          success: true,
          complaint: existing,
          isDuplicatePrevented: true,
          message: "Complaint already submitted previously with this request key.",
        });
      }
    }

    // 2. Validation for non-drafts
    if (!isDraft) {
      if (!title || !description || !category) {
        return NextResponse.json(
          { error: "Category, title, and detailed description are required." },
          { status: 400 }
        );
      }
    }

    // Determine location snapshot data
    // Prefill from student profile if not explicitly specified
    const targetHostelId = hostelId || user.studentProfile?.hostelId;
    if (!targetHostelId) {
      return NextResponse.json(
        { error: "Hostel block information is required." },
        { status: 400 }
      );
    }

    const hostel = await prisma.hostel.findUnique({
      where: { id: targetHostelId },
    });
    if (!hostel) {
      return NextResponse.json(
        { error: "Selected hostel does not exist." },
        { status: 404 }
      );
    }

    const effectiveFloor = floorNumber || user.studentProfile?.floorNumber || "Ground Floor";
    const effectiveRoom =
      locationType === "ROOM"
        ? roomNumber || user.studentProfile?.roomNumber || "Unspecified"
        : null;

    if (locationType === "SHARED" && !isDraft && !sharedAreaDetails) {
      return NextResponse.json(
        { error: "Please specify shared facility location details (e.g. Washroom, Common Room, Corridor)." },
        { status: 400 }
      );
    }

    // Generate unique complaint number
    const complaintNumber = await generateComplaintNumber();

    // Create complaint in transaction and associate attachments
    const newComplaint = await prisma.$transaction(async (tx) => {
      const created = await tx.complaint.create({
        data: {
          complaintNumber,
          studentId: user.id,
          title: title ? title.trim() : "Untitled Draft",
          description: description ? description.trim() : "",
          category: category || "ROOM_FACILITIES",
          urgency: urgency || "NORMAL",
          status: isDraft ? "SUBMITTED" : "SUBMITTED",
          isDraft: Boolean(isDraft),
          idempotencyKey: idempotencyKey || null,
          locationType,
          hostelId: hostel.id,
          // Immutable location snapshots
          hostelNameSnapshot: hostel.name,
          floorSnapshot: effectiveFloor,
          roomSnapshot: effectiveRoom,
          sharedAreaDetails: locationType === "SHARED" ? sharedAreaDetails : null,
          preferredVisitTime: preferredVisitTime ? new Date(preferredVisitTime) : null,
        },
      });

      // Associate pre-uploaded attachments
      if (Array.isArray(attachmentIds) && attachmentIds.length > 0) {
        const uniqueAttachmentIds = Array.from(new Set(attachmentIds));
        const updateResult = await tx.attachment.updateMany({
          where: {
            id: { in: uniqueAttachmentIds },
            uploaderId: user.id, // Only attachments uploaded by this student
            complaintId: null,   // Prevent reassignment: must not already be linked to a complaint
            workOrderId: null,   // Must not be associated with a work order
          },
          data: {
            complaintId: created.id,
          },
        });

        // Fail transaction if any attachment is missing, belongs to another user, or already assigned
        if (updateResult.count !== uniqueAttachmentIds.length) {
          throw new Error(
            `Attachment association failed: Expected ${uniqueAttachmentIds.length} unassigned attachments, but successfully associated ${updateResult.count}.`
          );
        }
      }

      // Record initial status history
      await tx.statusHistory.create({
        data: {
          complaintId: created.id,
          changedById: user.id,
          previousStatus: "SUBMITTED",
          newStatus: "SUBMITTED",
          remarks: isDraft
            ? "Complaint draft saved by student."
            : "Complaint submitted successfully by student.",
        },
      });

      // If submitted (not draft), notify student and hostel wardens
      if (!isDraft) {
        await createNotification({
          userId: user.id,
          title: `Complaint Registered: ${created.complaintNumber}`,
          message: `Your complaint "${created.title}" has been registered and queued for warden review.`,
          type: "STATUS_CHANGE",
          link: `/student/complaints/${created.id}`,
          complaintId: created.id,
          dedupKey: `submit-student-${created.id}`,
          tx,
          emailPayload: {
            to: user.email,
            subject: `Complaint Logged: ${created.complaintNumber}`,
            details: `Your complaint "${created.title}" at ${hostel.name} (${effectiveFloor}, Room ${effectiveRoom || "N/A"}) has been registered.`,
            actionUrl: `${APP_CONFIG.siteUrl}/student/complaints/${created.id}`,
            complaintNumber: created.complaintNumber,
            userPrefersEmail: user.emailNotifications,
          },
        });

        // Notify active wardens for this hostel
        const wardens = await tx.wardenHostelAssignment.findMany({
          where: { hostelId: hostel.id, isActive: true },
          include: { warden: { select: { id: true, email: true, emailNotifications: true } } },
        });

        for (const w of wardens) {
          await createNotification({
            userId: w.warden.id,
            title: `New Complaint: ${created.complaintNumber}`,
            message: `New ${created.category} complaint registered in ${hostel.name} by ${user.fullName}.`,
            type: "STATUS_CHANGE",
            link: `/student/complaints/${created.id}`,
            complaintId: created.id,
            dedupKey: `submit-warden-${created.id}-${w.warden.id}`,
            tx,
          });
        }
      }

      return created;
    });

    await logAudit({
      userId: user.id,
      action: isDraft ? "COMPLAINT_DRAFT_SAVE" : "COMPLAINT_SUBMIT",
      entityType: "Complaint",
      entityId: newComplaint.id,
      details: {
        complaintNumber: newComplaint.complaintNumber,
        category: newComplaint.category,
        urgency: newComplaint.urgency,
        location: `${newComplaint.hostelNameSnapshot} - ${newComplaint.floorSnapshot} - ${
          newComplaint.roomSnapshot || newComplaint.sharedAreaDetails
        }`,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: isDraft
          ? "Complaint draft saved successfully."
          : "Complaint registered successfully.",
        complaint: {
          id: newComplaint.id,
          complaintNumber: newComplaint.complaintNumber,
          status: newComplaint.status,
          recordedLocation: `${newComplaint.hostelNameSnapshot}, ${newComplaint.floorSnapshot}${
            newComplaint.roomSnapshot ? `, Room ${newComplaint.roomSnapshot}` : ""
          }${newComplaint.sharedAreaDetails ? ` (${newComplaint.sharedAreaDetails})` : ""}`,
          submittedAt: newComplaint.createdAt,
          detailsUrl: `/student/complaints/${newComplaint.id}`,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Complaint registration error:", error);
    if (error?.message?.startsWith("Attachment association failed")) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Failed to submit complaint. Please try again." },
      { status: 500 }
    );
  }
}
