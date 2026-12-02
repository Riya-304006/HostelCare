import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccessComplaint } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { allowed, complaint, reason: accessReason } = await canAccessComplaint(
      user,
      params.id
    );

    if (!allowed || !complaint) {
      return NextResponse.json(
        { error: accessReason || "Forbidden" },
        { status: 403 }
      );
    }

    // Students only receive student-visible comments (NEVER internal notes)
    const comments = await prisma.comment.findMany({
      where: {
        complaintId: params.id,
        ...(user.role === "STUDENT" ? { isInternal: false } : {}),
      },
      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            role: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({ comments });
  } catch (error) {
    console.error("Comments fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch comments." },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { allowed, complaint, reason: accessReason } = await canAccessComplaint(
      user,
      params.id
    );

    if (!allowed || !complaint) {
      return NextResponse.json(
        { error: accessReason || "Forbidden" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { content, isInternal = false } = body;

    if (!content || !content.trim()) {
      return NextResponse.json(
        { error: "Comment message content cannot be empty." },
        { status: 400 }
      );
    }

    // Students can NEVER post internal notes!
    let effectiveIsInternal = Boolean(isInternal);
    if (user.role === "STUDENT") {
      effectiveIsInternal = false;
    }

    const newComment = await prisma.comment.create({
      data: {
        complaintId: complaint.id,
        authorId: user.id,
        content: content.trim(),
        isInternal: effectiveIsInternal,
      },
      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            role: true,
          },
        },
      },
    });

    // Notify appropriate participants
    if (!effectiveIsInternal) {
      // If student commented, notify assigned technician and warden
      if (user.role === "STUDENT") {
        if (complaint.assignedTechnicianId) {
          await createNotification({
            userId: complaint.assignedTechnicianId,
            title: `New Comment on ${complaint.complaintNumber}`,
            message: `${user.fullName}: "${content.trim().slice(0, 80)}"`,
            type: "STATUS_CHANGE",
            link: `/technician/dashboard`,
            complaintId: complaint.id,
            dedupKey: `comment-tech-${newComment.id}`,
          });
        }

        const wardensToNotify = complaint.assignedWardenId
          ? [{ wardenId: complaint.assignedWardenId }]
          : await prisma.wardenHostelAssignment.findMany({
              where: { hostelId: complaint.hostelId, isActive: true },
              select: { wardenId: true },
            });

        for (const w of wardensToNotify) {
          await createNotification({
            userId: w.wardenId,
            title: `Student Reply: ${complaint.complaintNumber}`,
            message: `${user.fullName}: "${content.trim().slice(0, 80)}"`,
            type: "STATUS_CHANGE",
            link: `/student/complaints/${complaint.id}`,
            complaintId: complaint.id,
            dedupKey: `comment-warden-${newComment.id}-${w.wardenId}`,
          });
        }
      } else {
        // If staff commented publicly, notify student
        await createNotification({
          userId: complaint.studentId,
          title: `New Staff Update on ${complaint.complaintNumber}`,
          message: `${user.fullName} (${user.role}): "${content.trim().slice(0, 80)}"`,
          type: "STATUS_CHANGE",
          link: `/student/complaints/${complaint.id}`,
          complaintId: complaint.id,
          dedupKey: `comment-student-${newComment.id}`,
        });
      }
    }

    await logAudit({
      userId: user.id,
      action: effectiveIsInternal ? "COMMENT_INTERNAL_NOTE" : "COMMENT_PUBLIC_POST",
      entityType: "Comment",
      entityId: newComment.id,
      details: {
        complaintId: complaint.id,
        isInternal: effectiveIsInternal,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: effectiveIsInternal
          ? "Internal staff note recorded."
          : "Comment posted successfully.",
        comment: newComment,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Comment post error:", error);
    return NextResponse.json(
      { error: "Failed to post comment." },
      { status: 500 }
    );
  }
}
