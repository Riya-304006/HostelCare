import path from "path";
import fs from "fs/promises";
import { put, del, issueSignedToken, presignUrl } from "@vercel/blob";

export const UPLOADS_DIR =
  process.env.UPLOADS_DIR || path.join(process.cwd(), "private_uploads");

export interface UploadOptions {
  buffer: Buffer;
  safeFilename: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  isImage: boolean;
}

export interface UploadResult {
  filePath: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  isBlob: boolean;
}

export type StorageDownloadResult =
  | {
      type: "redirect";
      url: string;
    }
  | {
      type: "local";
      localPath: string;
      buffer: Buffer;
    };

/**
 * Checks whether the Vercel Blob read/write token is configured.
 */
export function isBlobConfigured(): boolean {
  return Boolean(
    process.env.BLOB_READ_WRITE_TOKEN &&
      process.env.BLOB_READ_WRITE_TOKEN.trim().length > 0
  );
}

/**
 * Checks if running in production mode.
 */
export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

/**
 * Determines whether new uploads should use Blob storage or local filesystem.
 * Enforces strict fail-closed policy in production: if BLOB_READ_WRITE_TOKEN is missing
 * in production, an error is thrown instead of silently falling back to ephemeral disk.
 */
export function getStorageMode(): "blob" | "local" {
  if (isProduction()) {
    if (!isBlobConfigured()) {
      throw new Error(
        "Storage configuration error: Production requires private Blob storage, but BLOB_READ_WRITE_TOKEN is not configured."
      );
    }
    return "blob";
  }

  // Development / test: use Blob if token is configured, otherwise local disk
  if (isBlobConfigured()) {
    return "blob";
  }
  return "local";
}

/**
 * Inspects a stored filePath to determine if it is stored in Vercel Blob.
 * Local files are relative filenames like "uuid.jpg".
 * Blob files start with "https://", "http://", or "blob:".
 */
export function isBlobPath(filePath: string): boolean {
  if (!filePath) return false;
  return (
    filePath.startsWith("https://") ||
    filePath.startsWith("http://") ||
    filePath.startsWith("blob:")
  );
}

/**
 * Extracts the clean store pathname from a stored filePath or Blob URL.
 * Example: "https://store.private.blob.vercel-storage.com/attachments/abc.jpg" -> "attachments/abc.jpg"
 */
export function extractBlobPathname(filePath: string): string {
  if (filePath.startsWith("http://") || filePath.startsWith("https://")) {
    const parsed = new URL(filePath);
    return decodeURIComponent(parsed.pathname.replace(/^\/+/, ""));
  }
  if (filePath.startsWith("blob:")) {
    return decodeURIComponent(filePath.replace(/^blob:\/?\/?/, ""));
  }
  return filePath.replace(/^\/+/, "");
}

/**
 * Uploads an attachment buffer using either Vercel Blob (private) or local filesystem.
 */
export async function uploadAttachment(options: UploadOptions): Promise<UploadResult> {
  const mode = getStorageMode();

  if (mode === "blob") {
    // Structured pathname in Blob store: attachments/<safeFilename>
    const blobPathname = `attachments/${options.safeFilename}`;

    const blobResult = await put(blobPathname, options.buffer, {
      access: "private",
      contentType: options.mimeType,
      addRandomSuffix: false,
    });

    return {
      filePath: blobResult.url,
      fileName: options.safeFilename,
      fileSize: options.fileSize,
      mimeType: options.mimeType,
      isBlob: true,
    };
  }

  // Local filesystem mode
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const diskPath = path.join(UPLOADS_DIR, options.safeFilename);
  await fs.writeFile(diskPath, options.buffer);

  return {
    filePath: options.safeFilename, // relative key for local storage
    fileName: options.safeFilename,
    fileSize: options.fileSize,
    mimeType: options.mimeType,
    isBlob: false,
  };
}

/**
 * Resolves an attachment for download/viewing.
 * For Blob attachments, generates a short-lived presigned GET URL (15 minutes).
 * For local attachments, verifies containment within UPLOADS_DIR and returns the buffer.
 */
export async function getAttachmentDownload(
  filePath: string
): Promise<StorageDownloadResult> {
  if (isBlobPath(filePath)) {
    if (!isBlobConfigured()) {
      throw new Error(
        "Cannot generate download URL: BLOB_READ_WRITE_TOKEN is not configured."
      );
    }

    const pathname = extractBlobPathname(filePath);
    const validUntil = Date.now() + 15 * 60 * 1000; // 15 minutes

    const signedToken = await issueSignedToken({
      pathname,
      operations: ["get"],
      validUntil,
    });

    const { presignedUrl } = await presignUrl(signedToken, {
      pathname,
      operation: "get",
      access: "private",
      validUntil: signedToken.validUntil,
    });

    return {
      type: "redirect",
      url: presignedUrl,
    };
  }

  // Local file handling with strict path containment check
  const resolvedUploadsDir = path.resolve(UPLOADS_DIR);
  const resolvedDiskPath = path.resolve(resolvedUploadsDir, filePath);
  const relativePath = path.relative(resolvedUploadsDir, resolvedDiskPath);

  if (
    relativePath.startsWith("..") ||
    path.isAbsolute(relativePath) ||
    relativePath === ""
  ) {
    const error = new Error("Forbidden: Invalid attachment storage path.");
    (error as any).code = "ERR_PATH_TRAVERSAL";
    throw error;
  }

  const buffer = await fs.readFile(resolvedDiskPath);
  return {
    type: "local",
    localPath: resolvedDiskPath,
    buffer,
  };
}

/**
 * Deletes an attachment file from its storage backend.
 * Used for post-upload failure rollback or deletion.
 */
export async function deleteAttachmentFile(filePath: string): Promise<void> {
  if (!filePath) return;

  if (isBlobPath(filePath)) {
    try {
      await del(filePath);
    } catch (err) {
      console.error(`Failed to delete blob at ${filePath}:`, err);
    }
  } else {
    try {
      const resolvedUploadsDir = path.resolve(UPLOADS_DIR);
      const resolvedDiskPath = path.resolve(resolvedUploadsDir, filePath);
      const relativePath = path.relative(resolvedUploadsDir, resolvedDiskPath);

      if (
        !relativePath.startsWith("..") &&
        !path.isAbsolute(relativePath) &&
        relativePath !== ""
      ) {
        await fs.unlink(resolvedDiskPath);
      }
    } catch (err: any) {
      if (err.code !== "ENOENT") {
        console.error(`Failed to delete local attachment at ${filePath}:`, err);
      }
    }
  }
}
