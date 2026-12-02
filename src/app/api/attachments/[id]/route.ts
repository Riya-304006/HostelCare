import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { canAccessAttachment } from "@/lib/permissions";
import { getAttachmentDownload } from "@/lib/storage";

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

    const { allowed, attachment, reason } = await canAccessAttachment(
      user,
      params.id
    );

    if (!allowed || !attachment) {
      return NextResponse.json(
        { error: reason || "Forbidden: You do not have permission to view this attachment." },
        { status: 403 }
      );
    }

    try {
      const download = await getAttachmentDownload(attachment.filePath);

      if (download.type === "redirect") {
        return NextResponse.redirect(download.url, {
          status: 307,
          headers: {
            "Cache-Control": "private, no-cache, no-store, max-age=0, must-revalidate",
          },
        });
      }

      return new NextResponse(new Uint8Array(download.buffer), {
        headers: {
          "Content-Type": attachment.mimeType,
          "Content-Disposition": `inline; filename="${encodeURIComponent(
            attachment.originalName
          )}"`,
          "Content-Length": attachment.fileSize.toString(),
          "Cache-Control": "private, max-age=3600",
        },
      });
    } catch (storageError: any) {
      if (storageError?.code === "ERR_PATH_TRAVERSAL") {
        return NextResponse.json(
          { error: "Forbidden: Invalid attachment storage path." },
          { status: 400 }
        );
      }
      if (storageError?.code === "ENOENT") {
        return NextResponse.json(
          { error: "Attachment file missing from storage." },
          { status: 404 }
        );
      }
      console.error("Storage retrieval error:", storageError);
      return NextResponse.json(
        { error: "Error retrieving attachment." },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error("Error serving attachment:", error);
    return NextResponse.json(
      { error: "Error retrieving attachment." },
      { status: 500 }
    );
  }
}
