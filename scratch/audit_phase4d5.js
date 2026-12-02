const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const frozenDb = path.resolve("backups/source_freeze_20261121.db");
const uploadsDir = path.resolve("private_uploads");

console.log("=== Phase 4D-5: Attachment Records & Files Audit ===");

// 1. Read records from frozen local source
const localRaw = execSync(`sqlite3 "${frozenDb}" "SELECT id, fileName, originalName, mimeType, fileSize, filePath, fileType, complaintId, workOrderId, uploaderId, createdAt FROM Attachment ORDER BY id;"`, { encoding: "utf8" });
const localRecords = localRaw.trim().split("\n").filter(Boolean).map(l => {
  const parts = l.split("|");
  return {
    id: parts[0],
    fileName: parts[1],
    originalName: parts[2],
    mimeType: parts[3],
    fileSize: parseInt(parts[4], 10),
    filePath: parts[5],
    fileType: parts[6],
    complaintId: parts[7] || null,
    workOrderId: parts[8] || null,
    uploaderId: parts[9],
    createdAt: parts[10],
  };
});

// 2. Read records from Turso cloud database
const tursoRaw = execSync('turso db shell hostelcare-production "SELECT id, fileName, originalName, mimeType, fileSize, filePath, fileType, complaintId, workOrderId, uploaderId, createdAt FROM Attachment ORDER BY id;"', { encoding: "utf8" });
// Format output lines from turso db shell
const tursoLines = tursoRaw.trim().split("\n").filter(l => l && !l.includes("ID") && !l.includes("---")).map(l => l.trim()).filter(Boolean);

console.log(`Local Attachment records count: ${localRecords.length}`);
console.log(`Turso Attachment records count: ${tursoLines.length}`);

// Compare parity
console.log("\n--- Attachment Metadata & Parity ---");
localRecords.forEach((lr, i) => {
  const diskPath = path.join(uploadsDir, lr.filePath);
  const exists = fs.existsSync(diskPath);
  let diskSize = -1;
  let magicHex = "";
  let isJpegHeader = false;
  let hasEoi = false;

  if (exists) {
    const buf = fs.readFileSync(diskPath);
    diskSize = buf.length;
    magicHex = buf.toString("hex");
    isJpegHeader = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    hasEoi = buf[buf.length - 2] === 0xff && buf[buf.length - 1] === 0xd9;
  }

  const isBlob = lr.filePath.startsWith("https://") || lr.filePath.startsWith("http://") || lr.filePath.startsWith("blob:");

  console.log(`\nRecord #${i + 1}:`);
  console.log(`  ID: ${lr.id.slice(0, 10)}... (full: ${lr.id})`);
  console.log(`  MIME Type: ${lr.mimeType}`);
  console.log(`  DB File Size: ${lr.fileSize} bytes`);
  console.log(`  Disk File Size: ${diskSize} bytes`);
  console.log(`  Storage Type: ${isBlob ? "Vercel Blob URL" : "Local Relative Path"}`);
  console.log(`  Local File Exists: ${exists}`);
  console.log(`  Magic Bytes Match (${lr.mimeType}): ${isJpegHeader}`);
  console.log(`  Complete JPEG (has EOI 0xFF 0xD9): ${hasEoi}`);
  console.log(`  Actual File Hex: ${magicHex}`);
  console.log(`  Decodable Complete Image: ${hasEoi && isJpegHeader && diskSize > 100}`);
  console.log(`  Complaint Linked: ${lr.complaintId}`);
});
