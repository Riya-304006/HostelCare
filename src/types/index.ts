export type UserRole = "STUDENT" | "WARDEN" | "TECHNICIAN" | "ADMIN";

export type HostelType = "BOYS" | "GIRLS";

export type ComplaintCategory =
  | "ELECTRICITY"
  | "PLUMBING"
  | "INTERNET"
  | "ROOM_FACILITIES";

export type UrgencyLevel = "LOW" | "NORMAL" | "HIGH" | "URGENT";

export type ComplaintStatus =
  | "SUBMITTED"
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "RESOLVED"
  | "CLOSED"
  | "REOPENED";

export type LocationType = "ROOM" | "SHARED";

export type AttachmentType = "IMAGE" | "VIDEO";

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  isEmailVerified: boolean;
  mustChangePassword?: boolean;
  emailNotifications?: boolean;
  inAppNotifications?: boolean;
  studentProfile?: {
    rollNumber: string;
    hostelType: HostelType;
    hostelId: string;
    hostelName: string;
    floorNumber: string;
    roomNumber: string;
    mobileNumber?: string | null;
  } | null;
  wardenAssignments?: Array<{
    hostelId: string;
    hostelName: string;
  }>;
  technicianProfile?: {
    specialization: string;
    phone?: string | null;
    isAvailable: boolean;
  } | null;
}

export interface ComplaintSummaryCounts {
  total: number;
  submitted: number;
  assigned: number;
  inProgress: number;
  resolved: number;
  closed: number;
  reopened: number;
  awaitingVerification: number;
  overdue: number;
}

export type FeedbackType = "COMPLAINT" | "GENERAL";
export type FeedbackCategory =
  | "MAINTENANCE_SERVICE"
  | "HOSTEL_MANAGEMENT"
  | "WEBSITE_EXPERIENCE"
  | "OTHER";
export type FeedbackStatus = "PENDING" | "REVIEWED";

export interface FeedbackItem {
  id: string;
  complaintId?: string | null;
  complaint?: {
    id: string;
    complaintNumber: string;
    title: string;
    status: string;
    createdAt: string | Date;
  } | null;
  studentId: string;
  student?: {
    id: string;
    fullName: string;
    email: string;
    studentProfile?: {
      rollNumber: string;
      roomNumber: string;
      floorNumber: string;
    } | null;
  };
  feedbackType: FeedbackType;
  category?: FeedbackCategory | null;
  hostelId?: string | null;
  hostel?: {
    id: string;
    name: string;
    code: string;
  } | null;
  rating: number;
  qualityScore?: number | null;
  timelinessScore?: number | null;
  professionalismScore?: number | null;
  cleanlinessScore?: number | null;
  comments?: string | null;
  cycleNumber: number;
  status: FeedbackStatus;
  authorityResponse?: string | null;
  authorityRespondedAt?: string | Date | null;
  authorityResponder?: {
    id: string;
    fullName: string;
  } | null;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export type AvailabilityStatus =
  | "ON_DUTY"
  | "OFF_DUTY"
  | "ON_LEAVE"
  | "EMERGENCY_ONLY";

export interface RosterEntry {
  id: string;
  staffName: string;
  designation: string;
  department: string;
  hostelId: string;
  hostel?: {
    id: string;
    name: string;
    code: string;
  };
  floorCoverage?: string | null;
  officialEmail?: string | null;
  officialPhone?: string | null;
  dutyDays: string;
  dutyStartTime: string;
  dutyEndTime: string;
  availabilityStatus: AvailabilityStatus;
  effectiveStartDate?: string | Date | null;
  effectiveEndDate?: string | Date | null;
  isActive: boolean;
  createdById: string;
  createdBy?: {
    id: string;
    fullName: string;
  };
  updatedById?: string | null;
  updatedBy?: {
    id: string;
    fullName: string;
  } | null;
  createdAt: string | Date;
  updatedAt: string | Date;
}
