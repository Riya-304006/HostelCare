import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccessComplaint, validateStateTransition } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";
import { APP_CONFIG } from "@/lib/config";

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

    const { allowed, complaint: existingComplaint, reason: accessReason } =
      await canAccessComplaint(user, params.id);

    if (!allowed || !existingComplaint) {
      return NextResponse.json(
        { error: accessReason || "Forbidden" },
        { status: 403 }
      );
    }

    const body = await req.json();
    let {
      targetStatus,
      remarks,
      // For ASSIGNED / Technician switch
      technicianId,
      instructions,
      scheduledFor,
      expectedResolutionDate,
      // For RESOLVED
      resolutionSummary,
      completionAttachmentIds = [],
      // For CLOSED
      feedbackRating,
      feedbackComments,
      timelinessScore,
      cleanlinessScore,
      // For REOPENED
      reopenReason,
      confirmUnresolved,
      reopenAttachmentIds = [],
    } = body;

    const isAuthority = user.role === "WARDEN" || user.role === "ADMIN";

    // Allow switching technician directly from the complaint management table
    if (!targetStatus && technicianId !== undefined) {
      if (technicianId === "UNASSIGNED" || !technicianId) {
        targetStatus = existingComplaint.status === "ASSIGNED" ? "SUBMITTED" : existingComplaint.status;
      } else {
        targetStatus = existingComplaint.status === "SUBMITTED" ? "ASSIGNED" : existingComplaint.status;
      }
    }

    if (!targetStatus) {
      return NextResponse.json(
        { error: "Target status is required." },
        { status: 400 }
      );
    }

    const isOwnerStudent = user.id === existingComplaint.studentId;

    // 1. Validate State Machine Transition
    const transitionCheck = validateStateTransition({
      currentStatus: existingComplaint.status,
      targetStatus,
      role: user.role,
      isOwnerStudent,
    });

    if (!transitionCheck.valid) {
      return NextResponse.json(
        { error: transitionCheck.reason || "Invalid status transition" },
        { status: 400 }
      );
    }

    // 2. Specific Validation Rules
    if (targetStatus === "ASSIGNED") {
      if (technicianId === "UNASSIGNED") {
        targetStatus = "SUBMITTED";
      } else if (!technicianId) {
        if (existingComplaint.assignedTechnicianId) {
          technicianId = existingComplaint.assignedTechnicianId;
        } else if (isAuthority) {
          const firstTech = await prisma.user.findFirst({
            where: { role: "TECHNICIAN", technicianProfile: { isAvailable: true } },
          });
          if (firstTech) {
            technicianId = firstTech.id;
          } else {
            return NextResponse.json(
              { error: "No available technician found to assign." },
              { status: 400 }
            );
          }
        } else {
          return NextResponse.json(
            { error: "A technician must be assigned." },
            { status: 400 }
          );
        }
      }

      if (technicianId && technicianId !== "UNASSIGNED") {
        const techUser = await prisma.user.findFirst({
          where: { id: technicianId, role: "TECHNICIAN" },
          include: { technicianProfile: true },
        });
        if (!techUser) {
          return NextResponse.json(
            { error: "Selected technician was not found or is invalid." },
            { status: 404 }
          );
        }
      }
    }

    if (targetStatus === "RESOLVED") {
      if (!resolutionSummary || !resolutionSummary.trim()) {
        if (isAuthority) {
          resolutionSummary = remarks || "Marked as resolved by Hostel Authority.";
        } else {
          return NextResponse.json(
            { error: "Mandatory resolution summary must be provided by the technician before marking resolved." },
            { status: 400 }
          );
        }
      }
    }

    if (targetStatus === "REOPENED") {
      if (!reopenReason || !reopenReason.trim()) {
        if (isAuthority) {
          reopenReason = remarks || "Reopened by Hostel Authority for review/maintenance follow-up.";
          confirmUnresolved = true;
        } else {
          return NextResponse.json(
            { error: "Mandatory reason for reopening the complaint must be provided." },
            { status: 400 }
          );
        }
      }
      if (!confirmUnresolved) {
        return NextResponse.json(
          { error: "You must confirm that the problem remains unresolved or has recurred." },
          { status: 400 }
        );
      }
    }

    // 3. Atomic Database Update using Transaction with Optimistic Check
    const updatedComplaint = await prisma.$transaction(async (tx) => {
      // Re-fetch with lock/current status verification to handle simultaneous updates
      const current = await tx.complaint.findUnique({
        where: { id: params.id },
      });

      if (!current) {
        throw new Error("Complaint not found");
      }

      if (current.status !== existingComplaint.status) {
        throw new Error("CONFLICT_STATUS_CHANGED");
      }

      const updateData: any = {
        status: targetStatus,
      };

      let historyRemarks = remarks || `Status changed from ${current.status} to ${targetStatus}`;

      // Handle SUBMITTED
      if (targetStatus === "SUBMITTED") {
        updateData.assignedTechnicianId = null;
        updateData.isAwaitingVerification = false;
        updateData.resolvedAt = null;
        updateData.closedAt = null;
        historyRemarks = remarks || "Status updated to Submitted (Unassigned) by Authority";
      }

      // Handle ASSIGNED
      if (targetStatus === "ASSIGNED") {
        updateData.assignedWardenId = user.id;
        updateData.assignedTechnicianId = technicianId;
        updateData.isAwaitingVerification = false;
        if (expectedResolutionDate) {
          updateData.expectedResolutionDate = new Date(expectedResolutionDate);
        }

        // Create or update WorkOrder for this cycle
        const workOrder = await tx.workOrder.create({
          data: {
            complaintId: current.id,
            technicianId: technicianId,
            assignedByWardenId: user.id,
            cycleNumber: current.currentCycle,
            status: "PENDING",
            instructions: instructions || null,
            scheduledFor: scheduledFor ? new Date(scheduledFor) : null,
          },
        });

        // Record in ETAHistory if estimate was provided
        if (expectedResolutionDate) {
          await tx.eTAHistory.create({
            data: {
              complaintId: current.id,
              changedById: user.id,
              previousETA: current.expectedResolutionDate,
              newETA: new Date(expectedResolutionDate),
              reason: "Initial resolution estimate set upon technician assignment",
            },
          });
        }

        // Notify Technician
        await createNotification({
          userId: technicianId,
          title: `New Work Order: ${current.complaintNumber}`,
          message: `You have been assigned complaint "${current.title}" at ${current.hostelNameSnapshot}, ${current.floorSnapshot}.`,
          type: "ASSIGNMENT",
          link: `/technician/dashboard`,
          complaintId: current.id,
          dedupKey: `assign-tech-${current.id}-cycle-${current.currentCycle}-${technicianId}`,
          tx,
        });

        // Notify Student
        await createNotification({
          userId: current.studentId,
          title: `Complaint Assigned: ${current.complaintNumber}`,
          message: `Your complaint has been assigned to a maintenance technician.`,
          type: "STATUS_CHANGE",
          link: `/student/complaints/${current.id}`,
          complaintId: current.id,
          dedupKey: `assign-student-${current.id}-cycle-${current.currentCycle}`,
          tx,
        });

        historyRemarks = instructions
          ? `Assigned to technician with instructions: ${instructions}`
          : `Assigned to technician by Warden`;
      } else if (technicianId !== undefined && targetStatus !== "SUBMITTED") {
        if (technicianId === "UNASSIGNED" || !technicianId) {
          updateData.assignedTechnicianId = null;
        } else if (technicianId !== current.assignedTechnicianId) {
          updateData.assignedTechnicianId = technicianId;
          updateData.assignedWardenId = user.id;
          await tx.workOrder.create({
            data: {
              complaintId: current.id,
              technicianId: technicianId,
              assignedByWardenId: user.id,
              cycleNumber: current.currentCycle,
              status: targetStatus === "IN_PROGRESS" ? "IN_PROGRESS" : "PENDING",
              instructions: instructions || "Reassigned by Authority",
              scheduledFor: scheduledFor ? new Date(scheduledFor) : null,
            },
          });
          await createNotification({
            userId: technicianId,
            title: `New Work Order: ${current.complaintNumber}`,
            message: `You have been assigned complaint "${current.title}" at ${current.hostelNameSnapshot}, ${current.floorSnapshot}.`,
            type: "ASSIGNMENT",
            link: `/technician/dashboard`,
            complaintId: current.id,
            dedupKey: `assign-tech-${current.id}-cycle-${current.currentCycle}-${technicianId}`,
            tx,
          });
        }
      }

      // Handle IN_PROGRESS
      if (targetStatus === "IN_PROGRESS") {
        updateData.isBlocked = false;
        updateData.blockerReason = null;

        // Update active work order
        await tx.workOrder.updateMany({
          where: {
            complaintId: current.id,
            cycleNumber: current.currentCycle,
            status: "PENDING",
          },
          data: {
            status: "IN_PROGRESS",
          },
        });

        // Notify Student
        await createNotification({
          userId: current.studentId,
          title: `Work Commenced: ${current.complaintNumber}`,
          message: `Technician has begun maintenance work on your complaint.`,
          type: "STATUS_CHANGE",
          link: `/student/complaints/${current.id}`,
          complaintId: current.id,
          dedupKey: `inprogress-student-${current.id}-cycle-${current.currentCycle}`,
          tx,
        });

        historyRemarks = remarks || "Technician commenced maintenance repair work";
      }

      // Handle RESOLVED
      if (targetStatus === "RESOLVED") {
        updateData.resolvedAt = new Date();
        updateData.isAwaitingVerification = true;
        updateData.resolutionSummary = resolutionSummary.trim();
        updateData.isBlocked = false;
        updateData.blockerReason = null;

        // Complete active work orders
        await tx.workOrder.updateMany({
          where: {
            complaintId: current.id,
            cycleNumber: current.currentCycle,
            status: "IN_PROGRESS",
          },
          data: {
            status: "COMPLETED",
            completedAt: new Date(),
            resolutionSummary: resolutionSummary.trim(),
          },
        });

        // Link completion attachments
        if (Array.isArray(completionAttachmentIds) && completionAttachmentIds.length > 0) {
          const uniqueCompletionIds = Array.from(new Set(completionAttachmentIds));
          const updateResult = await tx.attachment.updateMany({
            where: {
              id: { in: uniqueCompletionIds },
              uploaderId: user.id,
              complaintId: null,   // Prevent reassignment: must not already be linked to a complaint
              workOrderId: null,   // Must not be associated with a work order
            },
            data: {
              complaintId: current.id,
            },
          });

          // Fail transaction if any attachment is missing, belongs to another user, or already assigned
          if (updateResult.count !== uniqueCompletionIds.length) {
            throw new Error(
              `Attachment association failed: Expected ${uniqueCompletionIds.length} unassigned completion attachments, but successfully associated ${updateResult.count}.`
            );
          }
        }

        // Notify Student to verify
        await createNotification({
          userId: current.studentId,
          title: `Repair Completed — Verification Required: ${current.complaintNumber}`,
          message: `Maintenance has completed repair work: "${resolutionSummary.trim()}". Please inspect and confirm closure.`,
          type: "STATUS_CHANGE",
          link: `/student/complaints/${current.id}`,
          complaintId: current.id,
          dedupKey: `resolved-student-${current.id}-cycle-${current.currentCycle}`,
          tx,
        });

        historyRemarks = `Marked Resolved by technician. Summary: ${resolutionSummary.trim()}`;
      }

      // Handle CLOSED (Student Confirm Fixed & Close)
      if (targetStatus === "CLOSED") {
        updateData.closedAt = new Date();
        updateData.isAwaitingVerification = false;

        // Record feedback if provided
        if (feedbackRating && feedbackRating >= 1 && feedbackRating <= 5) {
          await tx.feedback.upsert({
            where: {
              complaintId_cycleNumber: {
                complaintId: current.id,
                cycleNumber: current.currentCycle,
              },
            },
            update: {
              rating: feedbackRating,
              comments: feedbackComments || null,
              timelinessScore: timelinessScore || null,
              cleanlinessScore: cleanlinessScore || null,
            },
            create: {
              complaintId: current.id,
              studentId: user.id,
              rating: feedbackRating,
              comments: feedbackComments || null,
              timelinessScore: timelinessScore || null,
              cleanlinessScore: cleanlinessScore || null,
              cycleNumber: current.currentCycle,
            },
          });
        }

        // Notify Assigned Technician
        if (current.assignedTechnicianId) {
          await createNotification({
            userId: current.assignedTechnicianId,
            title: `Complaint Verified & Closed: ${current.complaintNumber}`,
            message: `Student verified the repair and closed ticket ${current.complaintNumber}.`,
            type: "STATUS_CHANGE",
            link: `/technician/dashboard`,
            complaintId: current.id,
            dedupKey: `closed-tech-${current.id}-cycle-${current.currentCycle}`,
            tx,
          });
        }

        // Notify Warden(s)
        const wardensToNotify = current.assignedWardenId
          ? [{ wardenId: current.assignedWardenId }]
          : await tx.wardenHostelAssignment.findMany({
              where: { hostelId: current.hostelId, isActive: true },
              select: { wardenId: true },
            });

        for (const w of wardensToNotify) {
          await createNotification({
            userId: w.wardenId,
            title: `Complaint Verified & Closed: ${current.complaintNumber}`,
            message: `Student verified the repair and closed ticket ${current.complaintNumber}.`,
            type: "STATUS_CHANGE",
            link: `/student/complaints/${current.id}`,
            complaintId: current.id,
            dedupKey: `closed-warden-${current.id}-${w.wardenId}-cycle-${current.currentCycle}`,
            tx,
          });
        }

        historyRemarks = feedbackRating
          ? `Student verified repair and closed ticket. Rating: ${feedbackRating}/5`
          : `Student verified repair and closed ticket.`;
      }

      // Handle REOPENED
      if (targetStatus === "REOPENED") {
        updateData.reopenCount = current.reopenCount + 1;
        updateData.currentCycle = current.currentCycle + 1;
        updateData.reopenedAt = new Date();
        updateData.reopenReason = reopenReason.trim();
        updateData.isAwaitingVerification = false;
        updateData.isBlocked = false;
        updateData.blockerReason = null;
        updateData.assignedTechnicianId = null; // Needs new warden assignment!

        // Link any newly uploaded reopen evidence attachments
        if (Array.isArray(reopenAttachmentIds) && reopenAttachmentIds.length > 0) {
          const uniqueReopenIds = Array.from(new Set(reopenAttachmentIds));
          const updateResult = await tx.attachment.updateMany({
            where: {
              id: { in: uniqueReopenIds },
              uploaderId: user.id,
              complaintId: null,   // Prevent reassignment: must not already be linked to a complaint
              workOrderId: null,   // Must not be associated with a work order
            },
            data: {
              complaintId: current.id,
            },
          });

          // Fail transaction if any attachment is missing, belongs to another user, or already assigned
          if (updateResult.count !== uniqueReopenIds.length) {
            throw new Error(
              `Attachment association failed: Expected ${uniqueReopenIds.length} unassigned reopen attachments, but successfully associated ${updateResult.count}.`
            );
          }
        }

        // Notify Hostel Wardens of reopened complaint
        const wardensToNotify = current.assignedWardenId
          ? [{ wardenId: current.assignedWardenId }]
          : await tx.wardenHostelAssignment.findMany({
              where: { hostelId: current.hostelId, isActive: true },
              select: { wardenId: true },
            });

        for (const w of wardensToNotify) {
          await createNotification({
            userId: w.wardenId,
            title: `Complaint Reopened: ${current.complaintNumber}`,
            message: `Student reported issue not fixed: "${reopenReason.trim()}". Reassignment required for Cycle ${current.currentCycle + 1}.`,
            type: "STATUS_CHANGE",
            link: `/student/complaints/${current.id}`,
            complaintId: current.id,
            dedupKey: `reopened-warden-${current.id}-${w.wardenId}-cycle-${current.currentCycle + 1}`,
            tx,
          });
        }

        // Notify previously assigned technician
        if (current.assignedTechnicianId) {
          await createNotification({
            userId: current.assignedTechnicianId,
            title: `Complaint Reopened: ${current.complaintNumber}`,
            message: `Ticket ${current.complaintNumber} previously assigned to you was reopened by student for further attention.`,
            type: "STATUS_CHANGE",
            link: `/technician/dashboard`,
            complaintId: current.id,
            dedupKey: `reopened-prev-tech-${current.id}-${current.assignedTechnicianId}-cycle-${current.currentCycle + 1}`,
            tx,
          });
        }

        historyRemarks = `Reopened by student (Cycle ${current.currentCycle + 1}). Reason: ${reopenReason.trim()}`;
      }

      // Update complaint
      const saved = await tx.complaint.update({
        where: { id: current.id },
        data: updateData,
      });

      // Record in StatusHistory
      await tx.statusHistory.create({
        data: {
          complaintId: current.id,
          changedById: user.id,
          previousStatus: current.status,
          newStatus: targetStatus,
          remarks: historyRemarks,
        },
      });

      return saved;
    });

    await logAudit({
      userId: user.id,
      action: `COMPLAINT_STATUS_${targetStatus}`,
      entityType: "Complaint",
      entityId: updatedComplaint.id,
      details: {
        previousStatus: existingComplaint.status,
        newStatus: targetStatus,
        remarks: remarks || null,
        reopenCount: updatedComplaint.reopenCount,
      },
    });

    return NextResponse.json({
      success: true,
      message: `Complaint successfully updated to ${targetStatus}.`,
      complaint: updatedComplaint,
    });
  } catch (error: any) {
    if (error.message === "CONFLICT_STATUS_CHANGED") {
      return NextResponse.json(
        { error: "Conflict: The complaint status was modified concurrently by another user. Please reload the page." },
        { status: 409 }
      );
    }
    if (error?.message?.startsWith("Attachment association failed")) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Status update error:", error);
    return NextResponse.json(
      { error: "Failed to update complaint status. Please try again." },
      { status: 500 }
    );
  }
}
