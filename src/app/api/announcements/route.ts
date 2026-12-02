import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    const { searchParams } = new URL(req.url);
    const hostelId = searchParams.get("hostelId") || user?.studentProfile?.hostelId;

    const where: any = {
      isActive: true,
      OR: [{ hostelId: null }],
    };

    if (hostelId) {
      where.OR.push({ hostelId });
    }

    const announcements = await prisma.announcement.findMany({
      where,
      include: {
        author: { select: { fullName: true, role: true } },
        hostel: { select: { name: true, code: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    // Deduplicate by stable ID and normalized content signature
    const seenIds = new Set<string>();
    const seenSignatures = new Set<string>();
    const uniqueAnnouncements = [];

    for (const a of announcements) {
      if (seenIds.has(a.id)) continue;
      const signature = `${(a.title || "").trim().toLowerCase()}::${(a.content || "").trim().toLowerCase()}::${a.hostelId || "ALL"}`;
      if (seenSignatures.has(signature)) continue;

      seenIds.add(a.id);
      seenSignatures.add(signature);
      uniqueAnnouncements.push(a);
    }

    return NextResponse.json({ announcements: uniqueAnnouncements });
  } catch (error) {
    console.error("Announcements error:", error);
    return NextResponse.json(
      { error: "Failed to retrieve announcements." },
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
        { error: "Only Hostel Wardens and Administrators can publish maintenance notices." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { title, content, category = "MAINTENANCE", hostelId, startDate, endDate } = body;

    if (!title || !title.trim() || !content || !content.trim()) {
      return NextResponse.json(
        { error: "Announcement title and detailed notice content are required." },
        { status: 400 }
      );
    }

    // Wardens can only publish for their assigned hostels
    if (user.role === "WARDEN" && hostelId) {
      const isAssigned = user.wardenAssignments?.some((a) => a.hostelId === hostelId);
      if (!isAssigned) {
        return NextResponse.json(
          { error: "You are not authorized to post notices for this hostel." },
          { status: 403 }
        );
      }
    }

    const announcement = await prisma.announcement.create({
      data: {
        title: title.trim(),
        content: content.trim(),
        category,
        hostelId: hostelId || null,
        authorId: user.id,
        startDate: startDate ? new Date(startDate) : new Date(),
        endDate: endDate ? new Date(endDate) : null,
        isActive: true,
      },
    });

    await logAudit({
      userId: user.id,
      action: "ANNOUNCEMENT_CREATE",
      entityType: "Announcement",
      entityId: announcement.id,
      details: { title: announcement.title, hostelId: announcement.hostelId },
    });

    return NextResponse.json({ success: true, announcement }, { status: 201 });
  } catch (error) {
    console.error("Announcement creation error:", error);
    return NextResponse.json(
      { error: "Failed to publish announcement." },
      { status: 500 }
    );
  }
}
