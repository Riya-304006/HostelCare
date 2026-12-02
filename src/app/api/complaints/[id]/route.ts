import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { canAccessComplaint } from "@/lib/permissions";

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

    const { allowed, complaint, reason } = await canAccessComplaint(
      user,
      params.id
    );

    if (!allowed || !complaint) {
      return NextResponse.json(
        { error: reason || "Forbidden: You are not authorized to view this complaint." },
        { status: 403 }
      );
    }

    return NextResponse.json({ complaint });
  } catch (error) {
    console.error("Error retrieving complaint details:", error);
    return NextResponse.json(
      { error: "Failed to retrieve complaint details." },
      { status: 500 }
    );
  }
}
