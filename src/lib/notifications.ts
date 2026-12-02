import { prisma } from "./prisma";
import { sendEmail, buildComplaintStatusEmail } from "./email";
import { APP_CONFIG } from "./config";

export interface CreateNotificationParams {
  userId: string;
  title: string;
  message: string;
  type?: "STATUS_CHANGE" | "ASSIGNMENT" | "REMINDER" | "SYSTEM" | "FEEDBACK_REQUEST" | "OVERDUE";
  link?: string;
  complaintId?: string;
  dedupKey?: string;
  tx?: any; // Prisma transaction client if within transaction
  emailPayload?: {
    to: string;
    subject: string;
    details: string;
    actionUrl: string;
    complaintNumber: string;
    userPrefersEmail?: boolean;
  };
}

/**
 * Creates an in-app notification with deduplication support and dispatches an email if configured.
 */
export async function createNotification(params: CreateNotificationParams) {
  const {
    userId,
    title,
    message,
    type = "SYSTEM",
    link,
    complaintId,
    dedupKey,
    tx,
    emailPayload,
  } = params;

  const db = tx || prisma;

  // 1. Check deduplication key to prevent duplicates from retries
  if (dedupKey) {
    const existing = await db.notification.findUnique({
      where: { dedupKey },
    });
    if (existing) {
      return existing;
    }
  }

  // 2. Insert persistent in-app notification
  const notification = await db.notification.create({
    data: {
      userId,
      title,
      message,
      type,
      link,
      complaintId,
      dedupKey: dedupKey || null,
      isRead: false,
    },
  });

  // 3. Dispatch email asynchronously without blocking or failing the transaction
  if (emailPayload) {
    // We execute outside the main transaction promise to avoid delay
    const emailJob = async () => {
      try {
        const { subject, html } = buildComplaintStatusEmail({
          complaintNumber: emailPayload.complaintNumber,
          title: emailPayload.subject,
          status: type,
          details: emailPayload.details,
          actionUrl: emailPayload.actionUrl,
        });

        await sendEmail({
          to: emailPayload.to,
          subject,
          html,
          userPrefersEmail: emailPayload.userPrefersEmail ?? true,
          isSecurityEmail: false,
        });
      } catch (err) {
        console.warn(`[Notification Email] Async email dispatch error: ${err}`);
      }
    };

    // Execute detached
    emailJob();
  }

  return notification;
}

/**
 * Checks and dispatches overdue notifications for complaints past expected resolution date.
 * Throttled to at most once per 24 hours per complaint to prevent spam.
 */
export async function checkAndDispatchOverdueAlerts(hostelId?: string) {
  const now = new Date();
  const throttleWindow = new Date(now.getTime() - 24 * 60 * 60 * 1000); // 24 hours ago

  const overdueComplaints = await prisma.complaint.findMany({
    where: {
      status: { in: ["SUBMITTED", "ASSIGNED", "IN_PROGRESS"] },
      expectedResolutionDate: { lt: now },
      hostelId: hostelId || undefined,
      OR: [
        { lastOverdueNotificationAt: null },
        { lastOverdueNotificationAt: { lt: throttleWindow } },
      ],
    },
    include: {
      student: { select: { id: true, email: true, fullName: true, emailNotifications: true } },
      hostel: {
        include: {
          wardens: {
            where: { isActive: true },
            include: { warden: { select: { id: true, email: true, emailNotifications: true } } },
          },
        },
      },
    },
  });

  for (const comp of overdueComplaints) {
    const formattedETA = comp.expectedResolutionDate?.toLocaleString("en-IN", {
      timeZone: APP_CONFIG.institutionalTimezone,
    });

    const dayKey = now.toISOString().slice(0, 10);
    const dedupStudent = `overdue-student-${comp.id}-${dayKey}`;
    const dedupWardenPrefix = `overdue-warden-${comp.id}-${dayKey}`;

    // Mark as overdue and update last notification timestamp atomically
    await prisma.complaint.update({
      where: { id: comp.id },
      data: {
        isOverdue: true,
        lastOverdueNotificationAt: now,
      },
    });

    // Notify student
    await createNotification({
      userId: comp.studentId,
      title: `Overdue Notice: ${comp.complaintNumber}`,
      message: `Your complaint has exceeded its target resolution time (${formattedETA}). The hostel authority has been escalated.`,
      type: "OVERDUE",
      link: `/student/complaints/${comp.id}`,
      complaintId: comp.id,
      dedupKey: dedupStudent,
      emailPayload: {
        to: comp.student.email,
        subject: `Overdue Alert: ${comp.title}`,
        details: `Your complaint ${comp.complaintNumber} has passed its estimated completion time of ${formattedETA}. Authority teams are prioritizing this issue.`,
        actionUrl: `${APP_CONFIG.siteUrl}/student/complaints/${comp.id}`,
        complaintNumber: comp.complaintNumber,
        userPrefersEmail: comp.student.emailNotifications,
      },
    });

    // Notify wardens assigned to this hostel
    for (const w of comp.hostel.wardens) {
      await createNotification({
        userId: w.warden.id,
        title: `Overdue Complaint: ${comp.complaintNumber}`,
        message: `Complaint at ${comp.hostelNameSnapshot} (${comp.floorSnapshot}) is past target resolution (${formattedETA}).`,
        type: "OVERDUE",
        link: `/student/complaints/${comp.id}`,
        complaintId: comp.id,
        dedupKey: `${dedupWardenPrefix}-${w.warden.id}`,
        emailPayload: {
          to: w.warden.email,
          subject: `Overdue Resolution Escalation: ${comp.complaintNumber}`,
          details: `Complaint ${comp.complaintNumber} (${comp.title}) in ${comp.hostelNameSnapshot} is past expected resolution (${formattedETA}).`,
          actionUrl: `${APP_CONFIG.siteUrl}/student/complaints/${comp.id}`,
          complaintNumber: comp.complaintNumber,
          userPrefersEmail: w.warden.emailNotifications,
        },
      });
    }
  }
}
