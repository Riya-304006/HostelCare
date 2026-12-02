import { SessionUser, UserRole } from "@/types";
import { prisma } from "./prisma";

export async function canAccessComplaint(
  user: SessionUser,
  complaintId: string
): Promise<{ allowed: boolean; complaint?: any; reason?: string }> {
  const complaint = await prisma.complaint.findUnique({
    where: { id: complaintId },
    include: {
      attachments: true,
      statusHistory: {
        include: { changedBy: { select: { id: true, fullName: true, role: true } } },
        orderBy: { createdAt: "asc" },
      },
      etaHistory: {
        include: { changedBy: { select: { id: true, fullName: true, role: true } } },
        orderBy: { createdAt: "asc" },
      },
      comments: {
        include: { author: { select: { id: true, fullName: true, role: true } } },
        orderBy: { createdAt: "asc" },
      },
      feedbacks: {
        orderBy: { cycleNumber: "asc" },
      },
      workOrders: {
        include: {
          technician: {
            select: {
              id: true,
              fullName: true,
              email: true,
              technicianProfile: true,
            },
          },
          assignedByWarden: {
            select: { id: true, fullName: true },
          },
          attachments: true,
        },
        orderBy: { cycleNumber: "asc" },
      },
      assignedWarden: { select: { id: true, fullName: true, email: true } },
      assignedTechnician: {
        select: {
          id: true,
          fullName: true,
          email: true,
          technicianProfile: true,
        },
      },
      student: {
        select: {
          id: true,
          fullName: true,
          email: true,
          studentProfile: {
            include: { hostel: true },
          },
        },
      },
      hostel: true,
    },
  });

  if (!complaint) {
    return { allowed: false, reason: "Complaint not found" };
  }

  // Filter out internal notes for students (never expose internal notes to students)
  if (user.role === "STUDENT") {
    complaint.comments = complaint.comments.filter((c: any) => !c.isInternal);
  }

  // Admin has full access
  if (user.role === "ADMIN") {
    return { allowed: true, complaint };
  }

  // Students access only their own complaints
  if (user.role === "STUDENT") {
    if (complaint.studentId === user.id) {
      return { allowed: true, complaint };
    }
    return { allowed: false, reason: "Students may only access their own records" };
  }

  // Wardens access only complaints within their assigned hostels
  if (user.role === "WARDEN") {
    const isAssignedHostel = user.wardenAssignments?.some(
      (a) => a.hostelId === complaint.hostelId
    );
    if (isAssignedHostel || complaint.assignedWardenId === user.id) {
      return { allowed: true, complaint };
    }
    return {
      allowed: false,
      reason: "Wardens may only access complaints for their assigned hostels",
    };
  }

  // Technicians access only complaints assigned to them or associated with their work orders
  if (user.role === "TECHNICIAN") {
    const isAssignedDirectly = complaint.assignedTechnicianId === user.id;
    const hasWorkOrder = complaint.workOrders.some(
      (wo: any) => wo.technicianId === user.id
    );
    if (isAssignedDirectly || hasWorkOrder) {
      return { allowed: true, complaint };
    }
    return {
      allowed: false,
      reason: "Technicians may only access work orders assigned to them",
    };
  }

  return { allowed: false, reason: "Unauthorized access" };
}

interface AuthorizableComplaint {
  studentId: string;
  hostelId: string;
  assignedWardenId: string | null;
  assignedTechnicianId: string | null;
  workOrders?: { technicianId: string }[];
}

function verifyComplaintAccess(
  user: SessionUser,
  complaint: AuthorizableComplaint
): { allowed: boolean; reason?: string } {
  // Admin has full access
  if (user.role === "ADMIN") {
    return { allowed: true };
  }

  // Students access only their own complaints
  if (user.role === "STUDENT") {
    if (complaint.studentId === user.id) {
      return { allowed: true };
    }
    return { allowed: false, reason: "Students may only access their own records" };
  }

  // Wardens access only complaints within their assigned hostels
  if (user.role === "WARDEN") {
    const isAssignedHostel = user.wardenAssignments?.some(
      (a) => a.hostelId === complaint.hostelId
    );
    if (isAssignedHostel || complaint.assignedWardenId === user.id) {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: "Wardens may only access complaints for their assigned hostels",
    };
  }

  // Technicians access only complaints assigned to them or associated with their work orders
  if (user.role === "TECHNICIAN") {
    const isAssignedDirectly = complaint.assignedTechnicianId === user.id;
    const hasWorkOrder = complaint.workOrders?.some(
      (wo) => wo.technicianId === user.id
    );
    if (isAssignedDirectly || hasWorkOrder) {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: "Technicians may only access work orders assigned to them",
    };
  }

  return { allowed: false, reason: "Unauthorized access" };
}

export async function canAccessAttachment(
  user: SessionUser,
  attachmentId: string
): Promise<{ allowed: boolean; attachment?: any; reason?: string }> {
  // Optimized single query: fetch attachment and only minimal fields needed for authorization
  // Avoids running canAccessComplaint with heavy relations (comments, feedbacks, histories, etc.)
  const attachment = await prisma.attachment.findUnique({
    where: { id: attachmentId },
    include: {
      complaint: {
        select: {
          id: true,
          studentId: true,
          hostelId: true,
          assignedWardenId: true,
          assignedTechnicianId: true,
          workOrders: {
            select: { technicianId: true },
          },
        },
      },
      workOrder: {
        select: {
          id: true,
          technicianId: true,
          assignedByWardenId: true,
          complaintId: true,
          complaint: {
            select: {
              id: true,
              studentId: true,
              hostelId: true,
              assignedWardenId: true,
              assignedTechnicianId: true,
              workOrders: {
                select: { technicianId: true },
              },
            },
          },
        },
      },
    },
  });

  if (!attachment) {
    return { allowed: false, reason: "Attachment not found" };
  }

  // Admin has full access
  if (user.role === "ADMIN") {
    return { allowed: true, attachment };
  }

  // Uploader always has access
  if (attachment.uploaderId === user.id) {
    return { allowed: true, attachment };
  }

  // If tied to a complaint, check complaint access permissions without extra queries
  if (attachment.complaintId && attachment.complaint) {
    const complaintCheck = verifyComplaintAccess(user, attachment.complaint);
    if (complaintCheck.allowed) {
      return { allowed: true, attachment };
    }
    return { allowed: false, reason: complaintCheck.reason };
  }

  // If tied to a work order
  if (attachment.workOrderId && attachment.workOrder) {
    if (attachment.workOrder.technicianId === user.id) {
      return { allowed: true, attachment };
    }
    if (attachment.workOrder.assignedByWardenId === user.id) {
      return { allowed: true, attachment };
    }
    if (attachment.workOrder.complaint) {
      const complaintCheck = verifyComplaintAccess(user, attachment.workOrder.complaint);
      if (complaintCheck.allowed) {
        return { allowed: true, attachment };
      }
      return { allowed: false, reason: complaintCheck.reason };
    }
  }

  return { allowed: false, reason: "Forbidden: You do not have permission to access this attachment" };
}

/**
 * Validates state machine transitions according to Part 2 specifications:
 * Submitted → Assigned → In Progress → Resolved → Closed
 * Reopening: Resolved or Closed → Reopened → Assigned → In Progress → Resolved → Closed
 */
export function validateStateTransition(params: {
  currentStatus: string;
  targetStatus: string;
  role: UserRole;
  isOwnerStudent: boolean;
}): { valid: boolean; reason?: string } {
  const { currentStatus, targetStatus, role, isOwnerStudent } = params;

  if (currentStatus === targetStatus) {
    return { valid: true };
  }

  // Authority (Warden & Admin) have management authority to transition complaint status
  if (role === "ADMIN" || role === "WARDEN") {
    const validStatuses = [
      "SUBMITTED",
      "ASSIGNED",
      "IN_PROGRESS",
      "RESOLVED",
      "CLOSED",
      "REOPENED",
    ];
    if (validStatuses.includes(targetStatus)) {
      return { valid: true };
    }
    return { valid: false, reason: `Invalid status: ${targetStatus}` };
  }

  // Rule 1: SUBMITTED -> ASSIGNED (Warden only - checked above)
  if (currentStatus === "SUBMITTED" && targetStatus === "ASSIGNED") {
    return { valid: false, reason: "Only a Hostel Warden can assign complaints to technicians" };
  }

  // Rule 2: REOPENED -> ASSIGNED (Warden only - checked above)
  if (currentStatus === "REOPENED" && targetStatus === "ASSIGNED") {
    return { valid: false, reason: "Only a Hostel Warden can assign reopened complaints to technicians" };
  }

  // Rule 3: ASSIGNED -> IN_PROGRESS (Technician or Warden)
  if (currentStatus === "ASSIGNED" && targetStatus === "IN_PROGRESS") {
    if (role === "TECHNICIAN") return { valid: true };
    return { valid: false, reason: "Only the assigned technician or warden can start work" };
  }

  // Rule 4: IN_PROGRESS -> RESOLVED (Technician or Warden)
  if (currentStatus === "IN_PROGRESS" && targetStatus === "RESOLVED") {
    if (role === "TECHNICIAN") return { valid: true };
    return { valid: false, reason: "Only the assigned technician or warden can mark complaints resolved" };
  }

  // Rule 5: RESOLVED -> CLOSED (Student only - Confirm Fixed & Close)
  // Technicians CANNOT close complaints on behalf of students!
  if (currentStatus === "RESOLVED" && targetStatus === "CLOSED") {
    if (role === "STUDENT" && isOwnerStudent) return { valid: true };
    if (role === "TECHNICIAN") {
      return { valid: false, reason: "Technicians cannot close complaints on behalf of students. Student verification is required." };
    }
    return { valid: false, reason: "Only the reporting student can verify and close resolved complaints" };
  }

  // Rule 6: RESOLVED -> REOPENED (Student only - Issue Not Fixed)
  if (currentStatus === "RESOLVED" && targetStatus === "REOPENED") {
    if (role === "STUDENT" && isOwnerStudent) return { valid: true };
    return { valid: false, reason: "Only the reporting student can reopen an unresolved repair" };
  }

  // Rule 7: CLOSED -> REOPENED (Student only - Problem Recurred)
  if (currentStatus === "CLOSED" && targetStatus === "REOPENED") {
    if (role === "STUDENT" && isOwnerStudent) return { valid: true };
    return { valid: false, reason: "Only the reporting student can reopen a closed complaint" };
  }

  return {
    valid: false,
    reason: `Invalid transition from ${currentStatus} to ${targetStatus} for role ${role}`,
  };
}
