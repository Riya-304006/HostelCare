// Configuration constants for HostelCare Campus Complaint & Maintenance System
// Institutional contact details and emergency guidelines are read from environment variables.
// Do not invent emergency phone numbers; fallback to institutional guidelines.

export const APP_CONFIG = {
  appName: process.env.NEXT_PUBLIC_APP_NAME || "HostelCare",
  institutionName: process.env.NEXT_PUBLIC_INSTITUTION_NAME || "Indian Institute Of Information Technology, Dharwad",
  timeZone: process.env.NEXT_PUBLIC_TIMEZONE || "Asia/Kolkata",
  institutionalTimezone: process.env.NEXT_PUBLIC_TIMEZONE || "Asia/Kolkata",
  siteUrl:
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000"),
  
  // Emergency notices & office hours
  emergencyDesk: process.env.NEXT_PUBLIC_CAMPUS_EMERGENCY_DESK || "Campus Central Security & Hostel Emergency Cell",
  emergencyContact: process.env.NEXT_PUBLIC_CAMPUS_EMERGENCY_CONTACT || "Campus Control Room Intercom Ext: 100 / Institutional Security Desk",
  emergencyEmail: process.env.NEXT_PUBLIC_CAMPUS_EMERGENCY_EMAIL || "hostel-emergency@campus.edu",
  hostelOfficeHours: process.env.NEXT_PUBLIC_HOSTEL_OFFICE_HOURS || "Monday to Saturday: 08:00 AM – 08:00 PM",
  
  // Media upload limits
  maxAttachmentCount: parseInt(process.env.MAX_ATTACHMENT_COUNT || "5", 10),
  maxImageSizeMB: parseInt(process.env.MAX_IMAGE_SIZE_MB || "10", 10),
  maxVideoSizeMB: parseInt(process.env.MAX_VIDEO_SIZE_MB || "50", 10),

  // Supported MIME types
  allowedImageMimes: ["image/jpeg", "image/png", "image/webp"],
  allowedVideoMimes: ["video/mp4", "video/webm"],

  // Email provider availability indicator
  isEmailConfigured: Boolean(
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS
  ),
};
