import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { APP_CONFIG } from "@/lib/config";
import { checkRateLimit } from "@/lib/rateLimit";
import {
  uploadAttachment,
  deleteAttachmentFile,
  isProduction,
  isBlobConfigured,
} from "@/lib/storage";
import crypto from "crypto";

export const dynamic = "force-dynamic";

// Strict deterministic MIME-to-extension mapping to prevent trusting client filename extensions
const MIME_TO_EXTENSION: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
};

// Basic magic byte validation helper
function validateFileHeader(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return false;

  if (mimeType === "image/jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === "image/webp") {
    const riff = buffer.toString("utf8", 0, 4);
    const webp = buffer.toString("utf8", 8, 12);
    return riff === "RIFF" && webp === "WEBP";
  }
  if (mimeType === "video/mp4") {
    // MP4 headers usually contain 'ftyp' at offset 4..8
    const ftyp = buffer.toString("utf8", 4, 8);
    return ftyp === "ftyp";
  }
  if (mimeType === "video/webm") {
    // EBML header starts with 1A 45 DF A3
    return (
      buffer[0] === 0x1a &&
      buffer[1] === 0x45 &&
      buffer[2] === 0xdf &&
      buffer[3] === 0xa3
    );
  }
  return false;
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const limit = checkRateLimit(`upload:${user.id}`, 25, 60);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Upload rate limit reached. Please wait ${limit.resetInSeconds} seconds.` },
        { status: 429 }
      );
    }

    // Fail closed in production if Blob storage is not configured
    if (isProduction() && !isBlobConfigured()) {
      console.error(
        "Upload blocked: NODE_ENV is production but BLOB_READ_WRITE_TOKEN is not configured."
      );
      return NextResponse.json(
        {
          error:
            "Storage configuration error: Production requires private Blob storage, but BLOB_READ_WRITE_TOKEN is not configured.",
        },
        { status: 500 }
      );
    }

    const formData = await req.formData();
    const files = formData.getAll("files") as File[];

    if (!files || files.length === 0) {
      return NextResponse.json(
        { error: "No files were uploaded." },
        { status: 400 }
      );
    }

    // Server-side validation: Max file count
    if (files.length > APP_CONFIG.maxAttachmentCount) {
      return NextResponse.json(
        {
          error: `Attachment limit exceeded: Maximum ${APP_CONFIG.maxAttachmentCount} files allowed per submission. Received ${files.length}.`,
        },
        { status: 400 }
      );
    }

    // Phase 1: Pre-validate all files in batch before performing any uploads
    interface ValidatedFile {
      file: File;
      mime: string;
      isImage: boolean;
      buffer: Buffer;
    }
    const validatedFiles: ValidatedFile[] = [];

    for (const file of files) {
      const mime = file.type.toLowerCase();
      const isImage = APP_CONFIG.allowedImageMimes.includes(mime);
      const isVideo = APP_CONFIG.allowedVideoMimes.includes(mime);

      // Validate MIME type
      if (!isImage && !isVideo) {
        return NextResponse.json(
          {
            error: `Invalid file format "${file.name}". Supported formats are JPEG, PNG, WebP for photos, and MP4, WebM for videos.`,
          },
          { status: 400 }
        );
      }

      // Validate size
      const maxSizeBytes = isImage
        ? APP_CONFIG.maxImageSizeMB * 1024 * 1024
        : APP_CONFIG.maxVideoSizeMB * 1024 * 1024;

      if (file.size > maxSizeBytes) {
        const limitMB = isImage ? APP_CONFIG.maxImageSizeMB : APP_CONFIG.maxVideoSizeMB;
        return NextResponse.json(
          {
            error: `File "${file.name}" exceeds maximum allowed size of ${limitMB} MB. (Uploaded: ${(file.size / (1024 * 1024)).toFixed(1)} MB).`,
          },
          { status: 400 }
        );
      }

      // Read buffer for magic byte inspection
      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);

      if (!validateFileHeader(buffer, mime)) {
        return NextResponse.json(
          {
            error: `File "${file.name}" has invalid or corrupted content matching the claimed ${mime} format.`,
          },
          { status: 400 }
        );
      }

      validatedFiles.push({ file, mime, isImage, buffer });
    }

    // Phase 2: Upload files and create database records
    const savedAttachments = [];

    for (const item of validatedFiles) {
      const { file, mime, isImage, buffer } = item;

      // Generate unique safe filename with extension mapped deterministically from validated MIME type
      const fileExt = MIME_TO_EXTENSION[mime] || (isImage ? ".jpg" : ".mp4");
      const safeRandomName = `${crypto.randomUUID()}${fileExt}`;

      // Upload to storage backend (Vercel Blob private or local filesystem)
      const uploaded = await uploadAttachment({
        buffer,
        safeFilename: safeRandomName,
        originalName: file.name,
        mimeType: mime,
        fileSize: file.size,
        isImage,
      });

      // Create database record with rollback cleanup on error
      let record;
      try {
        record = await prisma.attachment.create({
          data: {
            uploaderId: user.id,
            fileName: uploaded.fileName,
            originalName: file.name,
            mimeType: mime,
            fileSize: file.size,
            filePath: uploaded.filePath,
            fileType: isImage ? "IMAGE" : "VIDEO",
          },
        });
      } catch (dbError) {
        // Rollback: clean up the uploaded storage file to prevent orphaned objects
        await deleteAttachmentFile(uploaded.filePath).catch((cleanupErr) => {
          console.error("Failed to delete storage file during upload rollback:", cleanupErr);
        });
        throw dbError;
      }

      savedAttachments.push({
        id: record.id,
        fileName: record.originalName,
        mimeType: record.mimeType,
        fileSize: record.fileSize,
        fileType: record.fileType,
        url: `/api/attachments/${record.id}`,
      });
    }

    return NextResponse.json({
      success: true,
      attachments: savedAttachments,
    });
  } catch (error: any) {
    console.error("Attachment upload error:", error);

    if (error?.message?.includes("Storage configuration error")) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: "Failed to upload attachments. Please check file sizes and try again." },
      { status: 500 }
    );
  }
}
