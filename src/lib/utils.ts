import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const TIMEZONE = process.env.NEXT_PUBLIC_TIMEZONE || "Asia/Kolkata";

export function formatDate(date: string | Date | null | undefined): string {
  if (!date) return "—";
  const d = new Date(date);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    timeZone: TIMEZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(date: string | Date | null | undefined): string {
  if (!date) return "—";
  const d = new Date(date);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    timeZone: TIMEZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function getRemainingTime(
  expectedDate: string | Date | null | undefined,
  status: string
): { text: string; isOverdue: boolean } {
  if (!expectedDate) {
    return { text: "Awaiting assessment", isOverdue: false };
  }
  const target = new Date(expectedDate);
  if (isNaN(target.getTime())) {
    return { text: "Awaiting assessment", isOverdue: false };
  }

  if (status === "RESOLVED" || status === "CLOSED") {
    return { text: "Resolved", isOverdue: false };
  }

  const now = new Date();
  const diffMs = target.getTime() - now.getTime();
  const isOverdue = diffMs < 0;
  const absDiff = Math.abs(diffMs);

  const hours = Math.floor(absDiff / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);
  const minutes = Math.floor((absDiff % (1000 * 60 * 60)) / (1000 * 60));

  let timeString = "";
  if (days > 0) {
    timeString = `${days} day${days > 1 ? "s" : ""}${hours % 24 > 0 ? ` ${hours % 24} hr` : ""}`;
  } else if (hours > 0) {
    timeString = `${hours} hr${hours > 1 ? "s" : ""}${minutes > 0 ? ` ${minutes} min` : ""}`;
  } else {
    timeString = `${minutes} min${minutes > 1 ? "s" : ""}`;
  }

  if (isOverdue) {
    return { text: `Overdue by ${timeString}`, isOverdue: true };
  }
  return { text: `Due in ${timeString}`, isOverdue: false };
}


export function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

export function getStatusDetails(status: string) {
  switch (status) {
    case "SUBMITTED":
      return {
        label: "Submitted",
        colorClass: "bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/70 dark:text-blue-300 dark:border-blue-800",
        dotClass: "bg-blue-600 dark:bg-blue-400",
        icon: "FileText",
      };
    case "ASSIGNED":
      return {
        label: "Assigned",
        colorClass: "bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-950/70 dark:text-purple-300 dark:border-purple-800",
        dotClass: "bg-purple-600 dark:bg-purple-400",
        icon: "UserCheck",
      };
    case "IN_PROGRESS":
      return {
        label: "In Progress",
        colorClass: "bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800",
        dotClass: "bg-amber-500 dark:bg-amber-400",
        icon: "Wrench",
      };
    case "RESOLVED":
      return {
        label: "Resolved",
        colorClass: "bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800 font-semibold",
        dotClass: "bg-emerald-600 dark:bg-emerald-400",
        icon: "CheckCircle2",
      };
    case "CLOSED":
      return {
        label: "Closed",
        colorClass: "bg-neutral-100 text-neutral-700 border border-neutral-300 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700",
        dotClass: "bg-neutral-500 dark:bg-neutral-400",
        icon: "CheckCheck",
      };
    case "REOPENED":
      return {
        label: "Reopened",
        colorClass: "bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800 font-semibold",
        dotClass: "bg-rose-600 dark:bg-rose-400",
        icon: "RotateCcw",
      };
    default:
      return {
        label: status || "Unknown",
        colorClass: "bg-neutral-100 text-neutral-700 border border-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700",
        dotClass: "bg-neutral-400",
        icon: "HelpCircle",
      };
  }
}

export function getCategoryDetails(category: string) {
  switch (category) {
    case "ELECTRICITY":
      return { label: "Electricity", icon: "Zap", color: "text-[#EA580C] dark:text-[#F97316]" };
    case "PLUMBING":
      return { label: "Plumbing", icon: "Droplets", color: "text-[#EA580C] dark:text-[#F97316]" };
    case "INTERNET":
      return { label: "Internet Connectivity", icon: "Wifi", color: "text-[#EA580C] dark:text-[#F97316]" };
    case "ROOM_FACILITIES":
      return { label: "Room Facilities", icon: "Home", color: "text-[#EA580C] dark:text-[#F97316]" };
    default:
      return { label: category, icon: "Wrench", color: "text-[#EA580C] dark:text-[#F97316]" };
  }
}

export function getUrgencyDetails(urgency: string) {
  switch (urgency) {
    case "URGENT":
      return {
        label: "Urgent",
        colorClass: "bg-rose-50 text-rose-800 border border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800 font-bold",
      };
    case "HIGH":
      return {
        label: "High",
        colorClass: "bg-amber-50 text-amber-800 border border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800 font-semibold",
      };
    case "NORMAL":
      return {
        label: "Normal",
        colorClass: "bg-neutral-50 text-neutral-700 border border-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700",
      };
    case "LOW":
      return {
        label: "Low",
        colorClass: "bg-neutral-50 text-neutral-600 border border-neutral-200 dark:bg-neutral-800/60 dark:text-neutral-400 dark:border-neutral-700",
      };
    default:
      return {
        label: urgency,
        colorClass: "bg-neutral-50 text-neutral-700 border border-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700",
      };
  }
}
