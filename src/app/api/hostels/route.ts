import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const hostels = await prisma.hostel.findMany({
      where: { isActive: true },
      include: {
        rooms: {
          where: { isActive: true },
          select: {
            id: true,
            floorNumber: true,
            roomNumber: true,
            capacity: true,
          },
        },
      },
      orderBy: { name: "asc" },
    });

    return NextResponse.json({ hostels });
  } catch (error) {
    console.error("Error fetching hostels:", error);
    return NextResponse.json(
      { error: "Failed to fetch hostel directory." },
      { status: 500 }
    );
  }
}
