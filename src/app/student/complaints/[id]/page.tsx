"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Wrench,
  ArrowLeft,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Building,
  DoorClosed,
  Layers,
  FileText,
  Calendar,
  User,
  ShieldCheck,
  Check,
  RotateCcw,
  Download,
  Video,
  Image as ImageIcon,
  MessageSquare,
  Lock,
  Send,
  AlertCircle,
  Eye,
  Plus,
  RefreshCw,
  Phone,
  Upload,
  X,
  Star,
} from "lucide-react";
import { ComplaintProgressTimeline } from "@/components/ComplaintProgressTimeline";
import {
  getStatusDetails,
  getCategoryDetails,
  getUrgencyDetails,
  formatDate,
  formatDateTime,
  formatFileSize,
  getRemainingTime,
} from "@/lib/utils";
import { SessionUser } from "@/types";

export default function ComplaintDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  const [complaint, setComplaint] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [actionError, setActionError] = useState("");
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);

  // Modals / Form toggles
  const [activeModal, setActiveModal] = useState<
    | null
    | "ASSIGN"
    | "REVISE_ESTIMATE"
    | "PRIORITY"
    | "MARK_RESOLVED"
    | "REOPEN"
    | "CONFIRM_CLOSE"
    | "REPORT_BLOCKER"
    | "REQUEST_ETA"
    | "CHANGE_STATUS"
  >(null);

  // Authority Status Override state
  const [authorityTargetStatus, setAuthorityTargetStatus] = useState("IN_PROGRESS");
  const [authorityStatusRemarks, setAuthorityStatusRemarks] = useState("");

  // Form states
  const [techniciansList, setTechniciansList] = useState<any[]>([]);
  const [selectedTechId, setSelectedTechId] = useState("");
  const [assignInstructions, setAssignInstructions] = useState("");
  const [assignETA, setAssignETA] = useState("");

  // Estimate revision
  const [reviseETADate, setReviseETADate] = useState("");
  const [reviseETAReason, setReviseETAReason] = useState("");

  // Priority revision
  const [selectedUrgency, setSelectedUrgency] = useState("");
  const [priorityRemarks, setPriorityRemarks] = useState("");

  // Mark Resolved
  const [resolutionSummary, setResolutionSummary] = useState("");
  const [stagedCompletionFiles, setStagedCompletionFiles] = useState<File[]>([]);
  const [stagedCompletionPreviews, setStagedCompletionPreviews] = useState<string[]>([]);

  // Confirm Close (Student)
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [qualityScore, setQualityScore] = useState(5);
  const [timelinessScore, setTimelinessScore] = useState(5);
  const [professionalismScore, setProfessionalismScore] = useState(5);
  const [feedbackComments, setFeedbackComments] = useState("");
  const [skipFeedback, setSkipFeedback] = useState(false);

  // Reopen (Student)
  const [reopenReason, setReopenReason] = useState("");
  const [confirmUnresolved, setConfirmUnresolved] = useState(false);
  const [stagedReopenFiles, setStagedReopenFiles] = useState<File[]>([]);
  const [stagedReopenPreviews, setStagedReopenPreviews] = useState<string[]>([]);

  // Blocker (Technician)
  const [isBlockedFlag, setIsBlockedFlag] = useState(true);
  const [blockerReason, setBlockerReason] = useState("");

  // Request ETA (Technician)
  const [requestedETAInput, setRequestedETAInput] = useState("");
  const [requestedETAReasonInput, setRequestedETAReasonInput] = useState("");

  // Comments
  const [newComment, setNewComment] = useState("");
  const [isInternalComment, setIsInternalComment] = useState(false);

  // Media preview modal
  const [selectedMedia, setSelectedMedia] = useState<any>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const reopenFileInputRef = useRef<HTMLInputElement>(null);

  // Load User & Complaint Details
  async function loadComplaintDetails() {
    try {
      setLoading(true);
      const [meRes, compRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch(`/api/complaints/${id}`),
      ]);

      if (meRes.ok) {
        const meData = await meRes.json();
        if (meData.user) setCurrentUser(meData.user);
      }

      const compData = await compRes.json();
      if (!compRes.ok) {
        setErrorMessage(compData.error || "Unable to retrieve complaint.");
        return;
      }

      setComplaint(compData.complaint);
      setSelectedUrgency(compData.complaint.urgency);
    } catch {
      setErrorMessage("Network error loading complaint.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (id) loadComplaintDetails();
  }, [id]);

  // Load technicians if warden
  useEffect(() => {
    if (currentUser?.role === "WARDEN" || currentUser?.role === "ADMIN") {
      fetch("/api/warden/technicians")
        .then((res) => res.json())
        .then((data) => {
          if (data.technicians) setTechniciansList(data.technicians);
        })
        .catch(() => {});
    }
  }, [currentUser]);

  // Helper to upload files via /api/attachments
  async function uploadFiles(files: File[]): Promise<string[]> {
    if (!files || files.length === 0) return [];
    const formData = new FormData();
    files.forEach((f) => formData.append("files", f));

    const res = await fetch("/api/attachments", {
      method: "POST",
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Failed to upload attachments.");
    }
    return data.attachments.map((a: any) => a.id);
  }

  // --- ACTIONS ---

  // 1. Assign Technician (Warden)
  const handleAssignTechnician = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError("");
    setActionSuccess("");
    setIsSubmittingAction(true);

    try {
      const res = await fetch(`/api/complaints/${id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetStatus: "ASSIGNED",
          technicianId: selectedTechId,
          instructions: assignInstructions,
          expectedResolutionDate: assignETA || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setActionSuccess("Technician assigned and work order issued successfully.");
      setActiveModal(null);
      loadComplaintDetails();
    } catch (err: any) {
      setActionError(err.message || "Failed to assign technician.");
    } finally {
      setIsSubmittingAction(false);
    }
  };

  // Authority direct status change
  const handleAuthorityChangeStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError("");
    setActionSuccess("");
    setIsSubmittingAction(true);
    try {
      const res = await fetch(`/api/complaints/${id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetStatus: authorityTargetStatus,
          remarks: authorityStatusRemarks || `Status changed to ${authorityTargetStatus} by Hostel Authority`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setActionSuccess(`Complaint status updated to ${authorityTargetStatus}.`);
      setActiveModal(null);
      setAuthorityStatusRemarks("");
      loadComplaintDetails();
    } catch (err: any) {
      setActionError(err.message || "Failed to update status.");
    } finally {
      setIsSubmittingAction(false);
    }
  };

  // 2. Start Work (Technician)
  const handleStartWork = async () => {
    setActionError("");
    setActionSuccess("");
    setIsSubmittingAction(true);

    try {
      const res = await fetch(`/api/complaints/${id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetStatus: "IN_PROGRESS",
          remarks: "Technician arrived on-site and commenced repair work.",
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setActionSuccess("Work status updated to In Progress.");
      loadComplaintDetails();
    } catch (err: any) {
      setActionError(err.message || "Failed to start work.");
    } finally {
      setIsSubmittingAction(false);
    }
  };

  // 3. Mark Resolved (Technician)
  const handleMarkResolved = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError("");
    setActionSuccess("");
    setIsSubmittingAction(true);

    try {
      let attachmentIds: string[] = [];
      if (stagedCompletionFiles.length > 0) {
        attachmentIds = await uploadFiles(stagedCompletionFiles);
      }

      const res = await fetch(`/api/complaints/${id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetStatus: "RESOLVED",
          resolutionSummary,
          completionAttachmentIds: attachmentIds,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setActionSuccess("Repair marked resolved! Awaiting student verification.");
      setActiveModal(null);
      setStagedCompletionFiles([]);
      setStagedCompletionPreviews([]);
      loadComplaintDetails();
    } catch (err: any) {
      setActionError(err.message || "Failed to mark resolved.");
    } finally {
      setIsSubmittingAction(false);
    }
  };

  // 4. Confirm Fixed & Close (Student)
  const handleConfirmClose = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError("");
    setActionSuccess("");
    setIsSubmittingAction(true);

    try {
      const payload: any = {
        targetStatus: "CLOSED",
        lastKnownUpdatedAt: complaint.updatedAt,
      };

      if (!skipFeedback) {
        payload.feedbackRating = feedbackRating;
        payload.qualityScore = qualityScore;
        payload.timelinessScore = timelinessScore;
        payload.professionalismScore = professionalismScore;
        payload.feedbackComments = feedbackComments.trim() || null;
      }

      const res = await fetch(`/api/complaints/${id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setActionSuccess(
        skipFeedback
          ? "Complaint verified and closed successfully."
          : "Complaint verified and closed. Thank you for rating the service!"
      );
      setActiveModal(null);
      loadComplaintDetails();
    } catch (err: any) {
      setActionError(err.message || "Failed to close complaint.");
    } finally {
      setIsSubmittingAction(false);
    }
  };

  // 5. Issue Not Fixed / Reopen (Student)
  const handleReopenComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError("");
    setActionSuccess("");
    setIsSubmittingAction(true);

    try {
      let attachmentIds: string[] = [];
      if (stagedReopenFiles.length > 0) {
        attachmentIds = await uploadFiles(stagedReopenFiles);
      }

      const res = await fetch(`/api/complaints/${id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetStatus: "REOPENED",
          reopenReason,
          confirmUnresolved,
          reopenAttachmentIds: attachmentIds,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setActionSuccess("Complaint reopened. Placed in Warden queue for reassignment.");
      setActiveModal(null);
      setStagedReopenFiles([]);
      setStagedReopenPreviews([]);
      loadComplaintDetails();
    } catch (err: any) {
      setActionError(err.message || "Failed to reopen complaint.");
    } finally {
      setIsSubmittingAction(false);
    }
  };

  // 6. Set / Revise Estimate (Warden)
  const handleReviseEstimate = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError("");
    setActionSuccess("");
    setIsSubmittingAction(true);

    try {
      const res = await fetch(`/api/complaints/${id}/estimate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedResolutionDate: reviseETADate,
          reason: reviseETAReason,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setActionSuccess("Expected resolution estimate updated successfully.");
      setActiveModal(null);
      loadComplaintDetails();
    } catch (err: any) {
      setActionError(err.message || "Failed to update resolution estimate.");
    } finally {
      setIsSubmittingAction(false);
    }
  };

  // 7. Revise Priority (Warden)
  const handleRevisePriority = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError("");
    setActionSuccess("");
    setIsSubmittingAction(true);

    try {
      const res = await fetch(`/api/complaints/${id}/priority`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          urgency: selectedUrgency,
          remarks: priorityRemarks,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setActionSuccess(`Priority updated to ${selectedUrgency}.`);
      setActiveModal(null);
      loadComplaintDetails();
    } catch (err: any) {
      setActionError(err.message || "Failed to update priority.");
    } finally {
      setIsSubmittingAction(false);
    }
  };

  // 8. Report Blocker (Technician)
  const handleReportBlocker = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError("");
    setActionSuccess("");
    setIsSubmittingAction(true);

    try {
      const res = await fetch(`/api/complaints/${id}/blocker`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isBlocked: isBlockedFlag,
          blockerReason,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setActionSuccess(isBlockedFlag ? "Maintenance blocker recorded." : "Blocker resolved.");
      setActiveModal(null);
      loadComplaintDetails();
    } catch (err: any) {
      setActionError(err.message || "Failed to update blocker status.");
    } finally {
      setIsSubmittingAction(false);
    }
  };

  // 9. Request ETA Revision (Technician)
  const handleRequestETA = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError("");
    setActionSuccess("");
    setIsSubmittingAction(true);

    try {
      const res = await fetch(`/api/complaints/${id}/estimate-request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestedETA: requestedETAInput,
          requestedETAReason: requestedETAReasonInput,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setActionSuccess("ETA revision request submitted to Warden.");
      setActiveModal(null);
      loadComplaintDetails();
    } catch (err: any) {
      setActionError(err.message || "Failed to request ETA revision.");
    } finally {
      setIsSubmittingAction(false);
    }
  };

  // 10. Post Comment / Note
  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    try {
      const res = await fetch(`/api/complaints/${id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: newComment,
          isInternal: currentUser?.role !== "STUDENT" && isInternalComment,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setNewComment("");
        loadComplaintDetails();
      } else {
        setActionError(data.error || "Failed to post comment.");
      }
    } catch {
      setActionError("Network error posting comment.");
    }
  };

  // Navigation back link depending on role
  let backLink = "/student/dashboard";
  let backLabel = "Back to Dashboard";
  if (currentUser?.role === "WARDEN" || currentUser?.role === "ADMIN") {
    backLink = "/warden/dashboard";
    backLabel = "Back to Authority Dashboard";
  } else if (currentUser?.role === "TECHNICIAN") {
    backLink = "/technician/dashboard";
    backLabel = "Back to Technician Dashboard";
  }

  if (loading) {
    return (
      <div className="py-20 text-center space-y-3 font-sans">
        <div className="w-10 h-10 border-4 border-[#EA580C] dark:border-[#F97316] border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm text-[#666666] dark:text-[#B3B3B3]">Loading complaint workspace...</p>
      </div>
    );
  }

  if (errorMessage || !complaint) {
    return (
      <div className="max-w-2xl mx-auto py-16 text-center space-y-4 font-sans">
        <div className="w-12 h-12 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h2 className="font-heading text-xl font-bold text-[#262626] dark:text-[#FAFAFA]">Complaint Not Accessible</h2>
        <p className="text-sm text-[#666666] dark:text-[#B3B3B3]">{errorMessage || "Record not found."}</p>
        <Link
          href={backLink}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFF7F0] dark:bg-[#171717] border border-[#E7DDD5] dark:border-[#404040] text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{backLabel}</span>
        </Link>
      </div>
    );
  }

  const status = getStatusDetails(complaint.status);
  const category = getCategoryDetails(complaint.category);
  const urgency = getUrgencyDetails(complaint.urgency);
  const remaining = getRemainingTime(complaint.expectedResolutionDate, complaint.status);

  const isStudentOwner = currentUser?.id === complaint.studentId;
  const isAssignedTech = currentUser?.id === complaint.assignedTechnicianId;
  const isWarden = currentUser?.role === "WARDEN" || currentUser?.role === "ADMIN";

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12 font-sans">
      {/* Top Header & Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Link
          href={backLink}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#666666] dark:text-[#B3B3B3] hover:text-[#EA580C] dark:hover:text-[#F97316] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{backLabel}</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono font-bold text-sm text-[#EA580C] dark:text-[#F97316] bg-[#FFFFFF] dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] px-3 py-1 rounded-lg">
            {complaint.complaintNumber}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${status.colorClass}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${status.dotClass}`} />
            <span>{status.label}</span>
          </span>
          {complaint.reopenCount > 0 && (
            <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
              Reopened (Cycle {complaint.currentCycle})
            </span>
          )}
        </div>
      </div>

      {/* Global Alerts */}
      {actionSuccess && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-sm flex items-start gap-3"
        >
          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <p className="font-medium">{actionSuccess}</p>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm flex items-start gap-3"
        >
          <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <p className="font-medium">{actionError}</p>
        </div>
      )}

      {/* Blocker Alert Banner */}
      {complaint.isBlocked && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-sm">Maintenance Blocker Reported</p>
              <p className="text-xs sm:text-sm mt-0.5">{complaint.blockerReason}</p>
            </div>
          </div>
          {(isAssignedTech || isWarden) && (
            <button
              onClick={() => {
                setIsBlockedFlag(false);
                setActiveModal("REPORT_BLOCKER");
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 shrink-0"
            >
              Clear Blocker
            </button>
          )}
        </div>
      )}

      {/* Technician ETA Request Banner (Warden view) */}
      {complaint.requestedETA && isWarden && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Clock className="w-5 h-5 text-amber-600 shrink-0" />
            <div>
              <p className="text-sm font-bold font-heading">Technician Requested Target ETA Revision</p>
              <p className="text-xs">
                Proposed ETA: <strong>{formatDateTime(complaint.requestedETA)}</strong> • Reason: &ldquo;{complaint.requestedETAReason}&rdquo;
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setReviseETADate(
                new Date(complaint.requestedETA).toISOString().slice(0, 16)
              );
              setReviseETAReason(complaint.requestedETAReason || "Approved technician request");
              setActiveModal("REVISE_ESTIMATE");
            }}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-90 shrink-0"
          >
            Review & Approve
          </button>
        </div>
      )}

      {/* Animated Complaint Progress Timeline */}
      <ComplaintProgressTimeline
        status={complaint.status}
        reopenCount={complaint.reopenCount}
        currentCycle={complaint.currentCycle}
      />

      {/* Main Details Card */}
      <div className="bg-[#FFFFFF] dark:bg-[#262626] rounded-2xl border border-[#E7DDD5] dark:border-[#404040] shadow-sm p-6 sm:p-8 space-y-6">
        {/* Title, Category & Urgency */}
        <div className="space-y-3 pb-6 border-b border-[#E7DDD5] dark:border-[#404040]">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`px-2.5 py-0.5 rounded-md text-xs font-semibold border ${urgency.colorClass}`}>
              Priority: {urgency.label}
            </span>
            <span className="text-xs font-medium text-[#666666] dark:text-[#B3B3B3]">
              Category: <strong className="text-[#262626] dark:text-[#FAFAFA]">{category.label}</strong>
            </span>
            {remaining.isOverdue && (
              <span className="text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950 px-2.5 py-0.5 rounded-md border border-rose-300 dark:border-rose-800">
                Resolution Overdue
              </span>
            )}
            {complaint.isAwaitingVerification && (
              <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950 px-2.5 py-0.5 rounded-md border border-emerald-300 dark:border-emerald-800">
                Awaiting Student Verification
              </span>
            )}
          </div>

          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-[#262626] dark:text-[#FAFAFA]">
            {complaint.title}
          </h1>

          {/* Metadata bar */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#666666] dark:text-[#B3B3B3] pt-1">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
              <span>Reported: {formatDateTime(complaint.createdAt)}</span>
            </span>

            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
              <span>Last Updated: {formatDateTime(complaint.updatedAt)}</span>
            </span>

            {complaint.preferredVisitTime && (
              <span className="flex items-center gap-1.5 text-[#EA580C] dark:text-[#FDBA74] font-medium">
                <Calendar className="w-3.5 h-3.5" />
                <span>Preferred: {formatDateTime(complaint.preferredVisitTime)}</span>
              </span>
            )}
          </div>
        </div>

        {/* Action Controls Bar based on logged in role */}
        <div className="p-4 rounded-xl bg-[#FFF7F0] dark:bg-[#171717] border border-[#E7DDD5] dark:border-[#404040] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3]">
            Available Actions ({currentUser?.role}):
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Student Actions */}
            {isStudentOwner && complaint.status === "RESOLVED" && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveModal("CONFIRM_CLOSE")}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-90 shadow-sm flex items-center gap-1.5 transition-all"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Confirm Fixed & Close</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModal("REOPEN")}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-[#EA580C] dark:border-[#F97316] text-[#EA580C] dark:text-[#FDBA74] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] shadow-sm flex items-center gap-1.5 transition-all"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Issue Not Fixed — Reopen</span>
                </button>
              </>
            )}

            {isStudentOwner && complaint.status === "CLOSED" && (
              <button
                type="button"
                onClick={() => setActiveModal("REOPEN")}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-[#EA580C] dark:border-[#F97316] text-[#EA580C] dark:text-[#FDBA74] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] shadow-sm flex items-center gap-1.5 transition-all"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reopen Closed Complaint</span>
              </button>
            )}

            {/* Warden Actions */}
            {isWarden && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTechId(complaint.assignedTechnicianId || "");
                    setActiveModal("ASSIGN");
                  }}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-90 shadow-sm flex items-center gap-1 transition-all"
                >
                  <User className="w-3.5 h-3.5" />
                  <span>{complaint.assignedTechnicianId ? "Reassign Technician" : "Assign Technician"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setReviseETADate(
                      complaint.expectedResolutionDate
                        ? new Date(complaint.expectedResolutionDate).toISOString().slice(0, 16)
                        : ""
                    );
                    setReviseETAReason("");
                    setActiveModal("REVISE_ESTIMATE");
                  }}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#FFFFFF] dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] text-[#262626] dark:text-[#FAFAFA] flex items-center gap-1"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
                  <span>{complaint.expectedResolutionDate ? "Revise ETA" : "Set ETA"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAuthorityTargetStatus(complaint.status);
                    setAuthorityStatusRemarks("");
                    setActiveModal("CHANGE_STATUS");
                  }}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#FFFFFF] dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] text-[#262626] dark:text-[#FAFAFA] flex items-center gap-1.5 transition-all shadow-sm"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
                  <span>Change Status</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModal("PRIORITY")}
                  className="px-3 py-2 rounded-xl text-xs font-semibold bg-[#FFFFFF] dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] text-[#262626] dark:text-[#FAFAFA]"
                >
                  Revise Priority
                </button>
              </>
            )}

            {/* Technician Actions */}
            {isAssignedTech && (
              <>
                {complaint.status === "ASSIGNED" && (
                  <button
                    type="button"
                    onClick={handleStartWork}
                    disabled={isSubmittingAction}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-90 shadow-sm flex items-center gap-1.5 transition-all"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>Start Work</span>
                  </button>
                )}

                {complaint.status === "IN_PROGRESS" && (
                  <>
                    <button
                      type="button"
                      onClick={() => setActiveModal("MARK_RESOLVED")}
                      className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-90 shadow-sm flex items-center gap-1.5 transition-all"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Mark Resolved</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsBlockedFlag(!complaint.isBlocked);
                        setBlockerReason(complaint.blockerReason || "");
                        setActiveModal("REPORT_BLOCKER");
                      }}
                      className="px-3 py-2 rounded-xl text-xs font-semibold bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-300 dark:border-rose-800 hover:bg-rose-100"
                    >
                      {complaint.isBlocked ? "Clear Blocker" : "Report Blocker"}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setRequestedETAInput("");
                        setRequestedETAReasonInput("");
                        setActiveModal("REQUEST_ETA");
                      }}
                      className="px-3 py-2 rounded-xl text-xs font-semibold bg-[#FFFFFF] dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] text-[#262626] dark:text-[#FAFAFA]"
                    >
                      Request Revised ETA
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>

        {/* Resolution Timeline & ETA Box */}
        <div className="p-5 rounded-2xl bg-[#FFF1E6] dark:bg-[#42210F]/60 border border-[#FDBA74] dark:border-[#F97316]/60 text-[#262626] dark:text-[#FAFAFA]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3]">
                Expected Resolution Target
              </div>
              <div className="font-heading text-lg font-bold text-[#262626] dark:text-[#FAFAFA] mt-0.5">
                {complaint.expectedResolutionDate
                  ? `Expected by ${formatDateTime(complaint.expectedResolutionDate)}`
                  : "Awaiting initial assessment"}
              </div>
              <p className="text-[11px] text-[#666666] dark:text-[#B3B3B3] mt-0.5">
                Estimated time, subject to maintenance assessment and parts availability. Not a guarantee.
              </p>
            </div>

            <div className="shrink-0">
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-[#E7DDD5] dark:border-[#404040] bg-[#FFFFFF] dark:bg-[#262626] text-[#262626] dark:text-[#FAFAFA]"
              >
                <Clock className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
                <span>{remaining.text}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Details Grid: Student Information, Location, Assigned Technician */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Location Snapshot */}
          <div className="p-4 rounded-xl bg-[#FFF7F0] dark:bg-[#171717] border border-[#E7DDD5] dark:border-[#404040] space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3]">
              Recorded Location Snapshot
            </span>
            <div className="font-heading font-bold text-sm text-[#262626] dark:text-[#FAFAFA]">
              {complaint.hostelNameSnapshot}
            </div>
            <div className="text-xs text-[#666666] dark:text-[#B3B3B3]">
              Floor: {complaint.floorSnapshot}
            </div>
            <div className="text-xs text-[#EA580C] dark:text-[#FDBA74] font-semibold">
              {complaint.roomSnapshot ? `Room ${complaint.roomSnapshot}` : complaint.sharedAreaDetails}
            </div>
          </div>

          {/* Student Info (Authorized) */}
          <div className="p-4 rounded-xl bg-[#FFF7F0] dark:bg-[#171717] border border-[#E7DDD5] dark:border-[#404040] space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3]">
              Reporting Student
            </span>
            <div className="font-heading font-bold text-sm text-[#262626] dark:text-[#FAFAFA]">
              {complaint.student?.fullName || "Student"}
            </div>
            <div className="text-xs font-mono text-[#EA580C] dark:text-[#FDBA74]">
              Roll: {complaint.student?.studentProfile?.rollNumber || "—"}
            </div>
            {(isWarden || isAssignedTech) && (
              <div className="text-[11px] text-[#666666] dark:text-[#B3B3B3] flex items-center gap-1 mt-1">
                <Phone className="w-3 h-3 text-[#EA580C] dark:text-[#F97316]" />
                <span>{complaint.student?.studentProfile?.mobileNumber || "Intercom"}</span>
              </div>
            )}
          </div>

          {/* Assigned Technician */}
          <div className="p-4 rounded-xl bg-[#FFF7F0] dark:bg-[#171717] border border-[#E7DDD5] dark:border-[#404040] space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3]">
              Assigned Maintenance
            </span>
            {complaint.assignedTechnician ? (
              <>
                <div className="font-heading font-bold text-sm text-[#262626] dark:text-[#FAFAFA]">
                  {complaint.assignedTechnician.fullName}
                </div>
                <div className="text-xs text-[#EA580C] dark:text-[#FDBA74] font-semibold">
                  Team: {complaint.assignedTechnician.technicianProfile?.specialization || "General"}
                </div>
                <div className="text-[11px] text-[#666666] dark:text-[#B3B3B3]">
                  {complaint.assignedTechnician.technicianProfile?.phone || complaint.assignedTechnician.email}
                </div>
              </>
            ) : (
              <div className="text-xs text-[#666666] dark:text-[#B3B3B3] italic pt-1">
                Unassigned (Awaiting Warden allocation)
              </div>
            )}
          </div>
        </div>

        {/* Problem Description */}
        <div className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3]">
            Description of Maintenance Problem
          </h2>
          <div className="p-4 rounded-xl bg-[#FFF7F0] dark:bg-[#171717] border border-[#E7DDD5] dark:border-[#404040] text-sm text-[#262626] dark:text-[#FAFAFA] whitespace-pre-wrap leading-relaxed">
            {complaint.description}
          </div>
        </div>

        {/* Resolution Summary (If resolved/closed) */}
        {complaint.resolutionSummary && (
          <div className="p-5 rounded-2xl bg-[#FFF1E6] dark:bg-[#42210F]/60 border border-[#FDBA74] dark:border-[#F97316]/60 space-y-1.5 text-[#262626] dark:text-[#FAFAFA]">
            <div className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 text-[#EA580C] dark:text-[#FDBA74]">
              <CheckCircle2 className="w-4 h-4" />
              <span>Technician Resolution Summary</span>
            </div>
            <p className="text-sm whitespace-pre-wrap font-medium">
              {complaint.resolutionSummary}
            </p>
            {complaint.resolvedAt && (
              <div className="text-[11px] text-[#666666] dark:text-[#B3B3B3]">
                Completed on: {formatDateTime(complaint.resolvedAt)}
              </div>
            )}
          </div>
        )}

        {/* Reopen Reason (If reopened) */}
        {complaint.reopenReason && (
          <div className="p-5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-900 space-y-1.5 text-rose-900 dark:text-rose-200">
            <div className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
              <RotateCcw className="w-4 h-4" />
              <span>Student Reopening Reason (Cycle {complaint.currentCycle})</span>
            </div>
            <p className="text-sm whitespace-pre-wrap font-medium">
              {complaint.reopenReason}
            </p>
          </div>
        )}

        {/* Attachments Section */}
        <div className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3]">
            Attached Photos & Videos ({complaint.attachments?.length || 0})
          </h2>

          {!complaint.attachments || complaint.attachments.length === 0 ? (
            <p className="text-xs text-[#666666] dark:text-[#B3B3B3] italic">No media attachments included with this record.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {complaint.attachments.map((att: any) => {
                const isImage = att.fileType === "IMAGE";
                const downloadUrl = `/api/attachments/${att.id}`;

                return (
                  <div
                    key={att.id}
                    className="p-3 rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] space-y-2 shadow-sm"
                  >
                    <div className="h-36 rounded-xl overflow-hidden bg-[#FFFFFF] dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] flex items-center justify-center relative">
                      {isImage ? (
                        <img
                          src={downloadUrl}
                          alt={att.originalName}
                          className="w-full h-full object-cover cursor-pointer hover:scale-105 transition-transform"
                          onClick={() =>
                            setSelectedMedia({ url: downloadUrl, isImage: true, name: att.originalName })
                          }
                        />
                      ) : (
                        <div
                          className="w-full h-full flex flex-col items-center justify-center text-[#666666] dark:text-[#B3B3B3] cursor-pointer hover:bg-[#FFEDD5]/50 dark:hover:bg-[#42210F]/50"
                          onClick={() =>
                            setSelectedMedia({ url: downloadUrl, isImage: false, name: att.originalName })
                          }
                        >
                          <Video className="w-10 h-10 text-[#EA580C] dark:text-[#F97316] mb-1" />
                          <span className="text-[11px] font-semibold">Play Video Preview</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <div className="truncate pr-2">
                        <div className="font-semibold text-[#262626] dark:text-[#FAFAFA] truncate">
                          {att.originalName}
                        </div>
                        <div className="text-[11px] text-[#666666] dark:text-[#B3B3B3]">
                          {formatFileSize(att.fileSize)}
                        </div>
                      </div>

                      <a
                        href={downloadUrl}
                        download={att.originalName}
                        className="p-1.5 rounded-lg text-[#666666] dark:text-[#B3B3B3] hover:text-[#EA580C] dark:hover:text-[#F97316] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] transition-colors"
                      >
                        <Download className="w-4 h-4" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Work Cycles History Section */}
        {complaint.workOrders && complaint.workOrders.length > 0 && (
          <div className="space-y-3 pt-4 border-t border-[#E7DDD5] dark:border-[#404040]">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3]">
              Work Order Cycles ({complaint.workOrders.length} cycle{complaint.workOrders.length > 1 ? "s" : ""})
            </h2>

            <div className="space-y-3">
              {complaint.workOrders.map((wo: any) => (
                <div
                  key={wo.id}
                  className="p-4 rounded-xl bg-[#FFF7F0] dark:bg-[#171717] border border-[#E7DDD5] dark:border-[#404040] text-xs sm:text-sm space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-heading font-bold text-[#262626] dark:text-[#FAFAFA]">
                      Work Cycle #{wo.cycleNumber} — Assigned to {wo.technician?.fullName} ({wo.technician?.technicianProfile?.specialization || "General"})
                    </span>
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-[#FFFFFF] dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] text-[#262626] dark:text-[#FAFAFA]">
                      {wo.status}
                    </span>
                  </div>
                  {wo.instructions && (
                    <p className="text-[#666666] dark:text-[#B3B3B3]">
                      <strong className="text-[#262626] dark:text-[#FAFAFA]">Instructions:</strong> {wo.instructions}
                    </p>
                  )}
                  {wo.resolutionSummary && (
                    <p className="text-emerald-700 dark:text-emerald-300">
                      <strong>Resolution:</strong> {wo.resolutionSummary}
                    </p>
                  )}
                  <div className="text-[11px] text-[#666666] dark:text-[#B3B3B3]">
                    Dispatched by {wo.assignedByWarden?.fullName || "Warden"} on {formatDateTime(wo.createdAt)}
                    {wo.completedAt && ` • Completed ${formatDateTime(wo.completedAt)}`}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Chronological Activity Timeline & ETA Revision Trail */}
        <div className="space-y-4 pt-4 border-t border-[#E7DDD5] dark:border-[#404040]">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3]">
            Chronological Activity & Status Trail
          </h2>

          <div className="space-y-3">
            {complaint.statusHistory && complaint.statusHistory.length > 0 ? (
              complaint.statusHistory.map((hist: any) => {
                const s = getStatusDetails(hist.newStatus);
                return (
                  <div key={hist.id} className="flex items-start gap-3 text-xs sm:text-sm">
                    <div className="w-6 h-6 rounded-full bg-[#FFF7F0] dark:bg-[#171717] border border-[#E7DDD5] dark:border-[#404040] flex items-center justify-center shrink-0 mt-0.5">
                      <span className={`w-2 h-2 rounded-full ${s.dotClass}`} />
                    </div>
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#262626] dark:text-[#FAFAFA]">
                          Status: {s.label}
                        </span>
                        <span className="text-[#666666] dark:text-[#B3B3B3] text-xs">
                          {formatDateTime(hist.createdAt)}
                        </span>
                        {hist.changedBy && (
                          <span className="text-[#666666] dark:text-[#B3B3B3] text-xs">
                            by {hist.changedBy.fullName} ({hist.changedBy.role})
                          </span>
                        )}
                      </div>
                      {hist.remarks && (
                        <p className="mt-0.5 text-xs text-[#666666] dark:text-[#B3B3B3]">
                          {hist.remarks}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-[#666666] dark:text-[#B3B3B3]">No activity logged.</p>
            )}
          </div>

          {/* ETA History Trail */}
          {complaint.etaHistory && complaint.etaHistory.length > 0 && (
            <div className="pt-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3]">
                Resolution Estimate History ({complaint.etaHistory.length} revision{complaint.etaHistory.length > 1 ? "s" : ""}):
              </span>
              <div className="mt-1 space-y-1 text-xs text-[#666666] dark:text-[#B3B3B3]">
                {complaint.etaHistory.map((eta: any) => (
                  <div key={eta.id} className="p-2 rounded-lg bg-[#FFF7F0] dark:bg-[#171717] border border-[#E7DDD5] dark:border-[#404040]">
                    <span className="font-semibold text-[#262626] dark:text-[#FAFAFA]">
                      ETA Target: {formatDateTime(eta.newETA)}
                    </span>
                    <span className="text-[#666666] dark:text-[#B3B3B3] ml-2">({formatDateTime(eta.createdAt)})</span>
                    {eta.reason && <div className="text-[11px] text-[#666666] dark:text-[#B3B3B3] italic mt-0.5">Reason: {eta.reason}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Student Feedback & Ratings per Work Cycle */}
          {complaint.feedbacks && complaint.feedbacks.length > 0 && (
            <div className="pt-3 border-t border-[#E7DDD5] dark:border-[#404040]">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#EA580C] dark:text-[#FDBA74] flex items-center gap-1.5">
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                <span>Student Maintenance Feedback ({complaint.feedbacks.length} submission{complaint.feedbacks.length > 1 ? "s" : ""}):</span>
              </span>

              <div className="mt-2 space-y-2">
                {complaint.feedbacks.map((fb: any) => (
                  <div
                    key={fb.id}
                    className="p-3.5 rounded-xl bg-[#FFF1E6] dark:bg-[#42210F]/60 border border-[#FDBA74] dark:border-[#F97316]/60 text-xs text-[#262626] dark:text-[#FAFAFA] space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
                              s <= fb.rating ? "fill-amber-400 text-amber-400" : "text-[#E7DDD5] dark:text-[#404040]"
                            }`}
                          />
                        ))}
                        <span className="font-heading font-bold ml-1.5 text-[#262626] dark:text-[#FAFAFA]">
                          Cycle #{fb.cycleNumber}: {fb.rating} / 5 Stars
                        </span>
                      </div>
                      <span className="text-[10px] text-[#666666] dark:text-[#B3B3B3]">
                        Submitted {formatDateTime(fb.createdAt)}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-3 text-[11px] text-[#666666] dark:text-[#B3B3B3] pt-1">
                      {fb.qualityScore && <span>Repair Quality: <strong className="text-[#262626] dark:text-[#FAFAFA]">{fb.qualityScore}/5</strong></span>}
                      {fb.timelinessScore && <span>Timeliness: <strong className="text-[#262626] dark:text-[#FAFAFA]">{fb.timelinessScore}/5</strong></span>}
                      {fb.professionalismScore && <span>Staff Courtesy: <strong className="text-[#262626] dark:text-[#FAFAFA]">{fb.professionalismScore}/5</strong></span>}
                    </div>

                    {fb.comments && (
                      <p className="italic text-[#666666] dark:text-[#B3B3B3] pt-1">
                        &ldquo;{fb.comments}&rdquo;
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Comments & Communication Section */}
        <div className="space-y-4 pt-4 border-t border-[#E7DDD5] dark:border-[#404040]">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-[#EA580C] dark:text-[#F97316]" />
              <span>Complaint Communication ({complaint.comments?.length || 0})</span>
            </h2>
            {currentUser?.role !== "STUDENT" && (
              <span className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                Internal notes visible to wardens & technicians only
              </span>
            )}
          </div>

          {/* Comment list */}
          <div className="space-y-3">
            {!complaint.comments || complaint.comments.length === 0 ? (
              <p className="text-xs text-[#666666] dark:text-[#B3B3B3] italic">No comments posted yet.</p>
            ) : (
              complaint.comments.map((comm: any) => (
                <div
                  key={comm.id}
                  className={`p-3.5 rounded-xl border text-xs sm:text-sm ${
                    comm.isInternal
                      ? "bg-amber-50/80 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800"
                      : "bg-[#FFF7F0] dark:bg-[#171717] border border-[#E7DDD5] dark:border-[#404040]"
                  }`}
                >
                  <div className="flex items-center justify-between pb-1 mb-1 border-b border-[#E7DDD5] dark:border-[#404040]">
                    <div className="flex items-center gap-2">
                      <span className="font-heading font-bold text-[#262626] dark:text-[#FAFAFA]">
                        {comm.author?.fullName}
                      </span>
                      <span className="text-[11px] text-[#666666] dark:text-[#B3B3B3] font-medium">
                        ({comm.author?.role})
                      </span>
                      {comm.isInternal && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-200 text-amber-900 dark:bg-amber-900 dark:text-amber-200">
                          <Lock className="w-2.5 h-2.5" />
                          <span>Internal Staff Note</span>
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-[#666666] dark:text-[#B3B3B3]">
                      {formatDateTime(comm.createdAt)}
                    </span>
                  </div>
                  <p className="text-[#262626] dark:text-[#FAFAFA] whitespace-pre-wrap leading-relaxed">
                    {comm.content}
                  </p>
                </div>
              ))
            )}
          </div>

          {/* Add comment form */}
          <form onSubmit={handlePostComment} className="pt-2 space-y-2">
            <textarea
              rows={3}
              required
              placeholder={
                currentUser?.role === "STUDENT"
                  ? "Post a message or question about your maintenance complaint..."
                  : "Post a message or note for this complaint..."
              }
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] placeholder-[#666666]/60 dark:placeholder-[#B3B3B3]/60 focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
            />

            <div className="flex items-center justify-between">
              {currentUser?.role !== "STUDENT" ? (
                <label className="flex items-center gap-2 text-xs font-semibold text-[#666666] dark:text-[#B3B3B3] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isInternalComment}
                    onChange={(e) => setIsInternalComment(e.target.checked)}
                    className="w-4 h-4 text-[#EA580C] rounded"
                  />
                  <span>Mark as Internal Staff Note (hidden from student)</span>
                </label>
              ) : (
                <div />
              )}

              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#EA580C] dark:bg-[#F97316] hover:opacity-95 text-white dark:text-[#171717] font-semibold text-xs shadow-sm flex items-center gap-1.5 transition-all"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Post Update</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* ============================================================== */}
      {/* MODALS */}
      {/* ============================================================== */}

      {/* 1. Assign Technician Modal (Warden) */}
      {activeModal === "ASSIGN" && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-[#FFFFFF] dark:bg-[#262626] rounded-2xl p-6 sm:p-8 border border-[#E7DDD5] dark:border-[#404040] shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E7DDD5] dark:border-[#404040]">
              <h3 className="font-heading text-lg font-bold text-[#262626] dark:text-[#FAFAFA]">
                Assign Maintenance Technician
              </h3>
              <button onClick={() => setActiveModal(null)} className="p-1 rounded-lg text-[#666666] dark:text-[#B3B3B3] hover:text-[#EA580C] dark:hover:text-[#F97316]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAssignTechnician} className="space-y-4 font-sans">
              <div>
                <label className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                  Select Certified Technician *
                </label>
                <select
                  required
                  value={selectedTechId}
                  onChange={(e) => setSelectedTechId(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                >
                  <option value="">-- Choose a technician --</option>
                  {techniciansList.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName} ({t.specialization}) — {t.isAvailable ? "Available" : "Busy"} ({t.activeJobsCount} active)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                  Target Resolution Estimate (ETA)
                </label>
                <input
                  type="datetime-local"
                  value={assignETA}
                  onChange={(e) => setAssignETA(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                  Specific Work Order Instructions
                </label>
                <textarea
                  rows={3}
                  placeholder="e.g. Bring replacement 16A modular switch and multi-meter..."
                  value={assignInstructions}
                  onChange={(e) => setAssignInstructions(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#666666] dark:text-[#B3B3B3] hover:bg-[#FFF7F0] dark:hover:bg-[#171717]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAction}
                  className="px-5 py-2 rounded-xl text-xs font-semibold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-90 disabled:opacity-50 shadow-sm transition-all"
                >
                  {isSubmittingAction ? "Assigning..." : "Confirm Assignment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Revise Estimate Modal (Warden) */}
      {activeModal === "REVISE_ESTIMATE" && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-[#FFFFFF] dark:bg-[#262626] rounded-2xl p-6 sm:p-8 border border-[#E7DDD5] dark:border-[#404040] shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E7DDD5] dark:border-[#404040]">
              <h3 className="font-heading text-lg font-bold text-[#262626] dark:text-[#FAFAFA]">
                Set / Revise Resolution Estimate
              </h3>
              <button onClick={() => setActiveModal(null)} className="p-1 rounded-lg text-[#666666] dark:text-[#B3B3B3] hover:text-[#EA580C] dark:hover:text-[#F97316]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleReviseEstimate} className="space-y-4 font-sans">
              <div>
                <label className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                  Expected Resolution Date & Time (IST) *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={reviseETADate}
                  onChange={(e) => setReviseETADate(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                  Revision Justification Reason *
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Explain why the resolution estimate is being modified (e.g. awaiting procurement of specialized relay, severe weather delay)..."
                  value={reviseETAReason}
                  onChange={(e) => setReviseETAReason(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#666666] dark:text-[#B3B3B3] hover:bg-[#FFF7F0] dark:hover:bg-[#171717]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAction}
                  className="px-5 py-2 rounded-xl text-xs font-semibold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-90 disabled:opacity-50 shadow-sm transition-all"
                >
                  {isSubmittingAction ? "Saving..." : "Save Resolution Estimate"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Revise Priority Modal (Warden) */}
      {activeModal === "PRIORITY" && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#FFFFFF] dark:bg-[#262626] rounded-2xl p-6 sm:p-8 border border-[#E7DDD5] dark:border-[#404040] shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E7DDD5] dark:border-[#404040]">
              <h3 className="font-heading text-lg font-bold text-[#262626] dark:text-[#FAFAFA]">
                Revise Complaint Priority
              </h3>
              <button onClick={() => setActiveModal(null)} className="p-1 rounded-lg text-[#666666] dark:text-[#B3B3B3] hover:text-[#EA580C] dark:hover:text-[#F97316]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRevisePriority} className="space-y-4 font-sans">
              <div>
                <label className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                  Priority / Urgency Level *
                </label>
                <select
                  value={selectedUrgency}
                  onChange={(e) => setSelectedUrgency(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                >
                  <option value="LOW">Low (Minor / cosmetic)</option>
                  <option value="NORMAL">Normal (Standard repair)</option>
                  <option value="HIGH">High (Disrupting study / comfort)</option>
                  <option value="URGENT">Urgent (Safety hazard / critical failure)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                  Reason for Revision
                </label>
                <input
                  type="text"
                  placeholder="e.g. Upgraded due to monsoon leakage risk..."
                  value={priorityRemarks}
                  onChange={(e) => setPriorityRemarks(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#666666] dark:text-[#B3B3B3] hover:bg-[#FFF7F0] dark:hover:bg-[#171717]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAction}
                  className="px-5 py-2 rounded-xl text-xs font-semibold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-90 disabled:opacity-50 shadow-sm transition-all"
                >
                  {isSubmittingAction ? "Saving..." : "Update Priority"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3b. Change Status Modal (Warden / Authority) */}
      {activeModal === "CHANGE_STATUS" && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#FFFFFF] dark:bg-[#262626] rounded-2xl p-6 sm:p-8 border border-[#E7DDD5] dark:border-[#404040] shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E7DDD5] dark:border-[#404040]">
              <h3 className="font-heading text-lg font-bold text-[#262626] dark:text-[#FAFAFA]">
                Update Complaint Status
              </h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="p-1 rounded-lg text-[#666666] dark:text-[#B3B3B3] hover:text-[#EA580C] dark:hover:text-[#F97316]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAuthorityChangeStatus} className="space-y-4 font-sans">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] mb-1">
                  Select Target Status *
                </label>
                <select
                  value={authorityTargetStatus}
                  onChange={(e) => setAuthorityTargetStatus(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-semibold rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                >
                  <option value="SUBMITTED">Submitted (Unassigned)</option>
                  <option value="ASSIGNED">Assigned</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="RESOLVED">Resolved</option>
                  <option value="CLOSED">Closed</option>
                  <option value="REOPENED">Reopened</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] mb-1">
                  Authority Remarks / Note (Optional)
                </label>
                <textarea
                  rows={3}
                  placeholder="Reason or notes regarding this status change..."
                  value={authorityStatusRemarks}
                  onChange={(e) => setAuthorityStatusRemarks(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#666666] dark:text-[#B3B3B3] hover:bg-[#FFF7F0] dark:hover:bg-[#171717]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAction}
                  className="px-5 py-2 rounded-xl text-xs font-semibold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-90 disabled:opacity-50 shadow-sm transition-all"
                >
                  {isSubmittingAction ? "Updating..." : "Confirm Status Change"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. Mark Resolved Modal (Technician) */}
      {activeModal === "MARK_RESOLVED" && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-[#FFFFFF] dark:bg-[#262626] rounded-2xl p-6 sm:p-8 border border-[#E7DDD5] dark:border-[#404040] shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E7DDD5] dark:border-[#404040]">
              <h3 className="font-heading text-lg font-bold text-[#262626] dark:text-[#FAFAFA]">
                Complete Repair & Mark Resolved
              </h3>
              <button onClick={() => setActiveModal(null)} className="p-1 rounded-lg text-[#666666] dark:text-[#B3B3B3] hover:text-[#EA580C] dark:hover:text-[#F97316]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleMarkResolved} className="space-y-4 font-sans">
              <div>
                <label className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                  Mandatory Resolution Summary *
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="Detail the actions taken, parts replaced, and test checks performed (e.g. Replaced faulty capacitor on ceiling fan, verified speed regulation on all 5 levels, socket voltage verified 230V)..."
                  value={resolutionSummary}
                  onChange={(e) => setResolutionSummary(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                />
              </div>

              {/* Completion attachments */}
              <div>
                <label className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                  Optional Completion Photos / Video Evidence
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    setStagedCompletionFiles(files);
                    setStagedCompletionPreviews(files.map((f) => URL.createObjectURL(f)));
                  }}
                  className="w-full text-xs text-[#666666] dark:text-[#B3B3B3] file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#FFEDD5] file:text-[#9A3412] dark:file:bg-[#42210F] dark:file:text-[#FDBA74]"
                />
                {stagedCompletionFiles.length > 0 && (
                  <p className="text-[11px] text-[#EA580C] dark:text-[#FDBA74] mt-1">
                    {stagedCompletionFiles.length} file(s) ready to upload with resolution report.
                  </p>
                )}
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#666666] dark:text-[#B3B3B3] hover:bg-[#FFF7F0] dark:hover:bg-[#171717]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAction}
                  className="px-5 py-2 rounded-xl text-xs font-semibold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-90 disabled:opacity-50 shadow-sm transition-all"
                >
                  {isSubmittingAction ? "Submitting..." : "Submit Resolution"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. Confirm Fixed & Close Modal (Student) */}
      {activeModal === "CONFIRM_CLOSE" && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#FFFFFF] dark:bg-[#262626] rounded-2xl p-6 sm:p-8 border border-[#E7DDD5] dark:border-[#404040] shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E7DDD5] dark:border-[#404040]">
              <h3 className="font-heading text-lg font-bold text-[#262626] dark:text-[#FAFAFA]">
                Verify Repair & Close Ticket
              </h3>
              <button onClick={() => setActiveModal(null)} className="p-1 rounded-lg text-[#666666] dark:text-[#B3B3B3] hover:text-[#EA580C] dark:hover:text-[#F97316]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmClose} className="space-y-4 font-sans">
              <div className="p-3 rounded-xl bg-[#FFF1E6] dark:bg-[#42210F]/60 border border-[#FDBA74] dark:border-[#F97316]/60 text-xs text-[#262626] dark:text-[#FAFAFA]">
                Confirming closure verifies that the reported problem has been fixed in your room. Leaving feedback is optional.
              </div>

              {/* Overall Satisfaction */}
              <div>
                <label className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                  Overall Service Rating (1 to 5 Stars)
                </label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setFeedbackRating(star)}
                      className="p-1 text-amber-400 hover:scale-110 transition-transform"
                    >
                      <Star
                        className={`w-6 h-6 ${
                          star <= feedbackRating ? "fill-amber-400 text-amber-400" : "text-[#E7DDD5] dark:text-[#404040]"
                        }`}
                      />
                    </button>
                  ))}
                  <span className="text-xs font-bold text-[#262626] dark:text-[#FAFAFA] ml-2">
                    {feedbackRating} / 5
                  </span>
                </div>
              </div>

              {/* Subscores Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#E7DDD5] dark:border-[#404040]">
                {/* Quality */}
                <div>
                  <label className="block text-[11px] font-semibold text-[#666666] dark:text-[#B3B3B3] mb-1">
                    Quality of Repair
                  </label>
                  <select
                    value={qualityScore}
                    onChange={(e) => setQualityScore(parseInt(e.target.value, 10))}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA]"
                  >
                    <option value={5}>5 - Excellent</option>
                    <option value={4}>4 - Good</option>
                    <option value={3}>3 - Acceptable</option>
                    <option value={2}>2 - Poor</option>
                    <option value={1}>1 - Unsatisfactory</option>
                  </select>
                </div>

                {/* Timeliness */}
                <div>
                  <label className="block text-[11px] font-semibold text-[#666666] dark:text-[#B3B3B3] mb-1">
                    Timeliness
                  </label>
                  <select
                    value={timelinessScore}
                    onChange={(e) => setTimelinessScore(parseInt(e.target.value, 10))}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA]"
                  >
                    <option value={5}>5 - Very Prompt</option>
                    <option value={4}>4 - On Time</option>
                    <option value={3}>3 - Moderate Delay</option>
                    <option value={2}>2 - Late</option>
                    <option value={1}>1 - Unacceptable Delay</option>
                  </select>
                </div>

                {/* Staff Professionalism */}
                <div>
                  <label className="block text-[11px] font-semibold text-[#666666] dark:text-[#B3B3B3] mb-1">
                    Staff Courtesy
                  </label>
                  <select
                    value={professionalismScore}
                    onChange={(e) => setProfessionalismScore(parseInt(e.target.value, 10))}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA]"
                  >
                    <option value={5}>5 - Very Courteous</option>
                    <option value={4}>4 - Professional</option>
                    <option value={3}>3 - Average</option>
                    <option value={2}>2 - Impolite</option>
                    <option value={1}>1 - Unprofessional</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                  Optional Written Comments
                </label>
                <textarea
                  rows={2}
                  placeholder="Share feedback on repair quality, promptness, or technician courtesy..."
                  value={feedbackComments}
                  onChange={(e) => setFeedbackComments(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                />
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#E7DDD5] dark:border-[#404040]">
                <button
                  type="button"
                  onClick={() => {
                    setSkipFeedback(true);
                    setTimeout(() => {
                      const form = document.querySelector("form");
                      if (form) form.requestSubmit();
                    }, 50);
                  }}
                  disabled={isSubmittingAction}
                  className="px-3 py-1.5 text-xs font-medium text-[#666666] dark:text-[#B3B3B3] hover:text-[#262626] dark:hover:text-[#FAFAFA] underline"
                >
                  Skip Feedback & Close
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold text-[#666666] dark:text-[#B3B3B3] hover:bg-[#FFF7F0] dark:hover:bg-[#171717]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    onClick={() => setSkipFeedback(false)}
                    disabled={isSubmittingAction}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-90 disabled:opacity-50 shadow-sm transition-all"
                  >
                    {isSubmittingAction ? "Verifying..." : "Submit Feedback & Close"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. Reopen Form Modal (Student) */}
      {activeModal === "REOPEN" && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-[#FFFFFF] dark:bg-[#262626] rounded-2xl p-6 sm:p-8 border border-[#E7DDD5] dark:border-[#404040] shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E7DDD5] dark:border-[#404040]">
              <h3 className="font-heading text-lg font-bold text-[#262626] dark:text-[#FAFAFA]">
                Reopen Complaint (Cycle {complaint.currentCycle + 1})
              </h3>
              <button onClick={() => setActiveModal(null)} className="p-1 rounded-lg text-[#666666] dark:text-[#B3B3B3] hover:text-[#EA580C] dark:hover:text-[#F97316]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleReopenComplaint} className="space-y-4 font-sans">
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-200">
                Reopening preserves all prior ticket history and places your complaint back in the hostel warden&apos;s reassignment queue.
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                  Mandatory Reopening Reason *
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="Explain why the repair was incomplete or how the issue has recurred (e.g. Fan ran for 2 hours then sparked again; water leakage still dripping from cold line)..."
                  value={reopenReason}
                  onChange={(e) => setReopenReason(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                />
              </div>

              {/* Optional new photo/video attachments */}
              <div>
                <label className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                  Optional New Evidence Photos / Videos
                </label>
                <input
                  ref={reopenFileInputRef}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    setStagedReopenFiles(files);
                    setStagedReopenPreviews(files.map((f) => URL.createObjectURL(f)));
                  }}
                  className="w-full text-xs text-[#666666] dark:text-[#B3B3B3] file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-rose-50 file:text-rose-700 hover:file:bg-rose-100"
                />
                {stagedReopenFiles.length > 0 && (
                  <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">
                    {stagedReopenFiles.length} file(s) staged for reopen evidence.
                  </p>
                )}
              </div>

              {/* Mandatory Confirmation Checkbox */}
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] cursor-pointer text-xs">
                <input
                  type="checkbox"
                  required
                  checked={confirmUnresolved}
                  onChange={(e) => setConfirmUnresolved(e.target.checked)}
                  className="w-4 h-4 text-[#EA580C] rounded mt-0.5"
                />
                <span className="font-semibold text-[#262626] dark:text-[#FAFAFA]">
                  I confirm that the problem remains unresolved or has recurred, and requires technical re-inspection.
                </span>
              </label>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#666666] dark:text-[#B3B3B3] hover:bg-[#FFF7F0] dark:hover:bg-[#171717]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAction}
                  className="px-5 py-2 rounded-xl text-xs font-semibold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-90 disabled:opacity-50 shadow-sm transition-all"
                >
                  {isSubmittingAction ? "Reopening..." : "Reopen Complaint"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. Report Blocker Modal (Technician) */}
      {activeModal === "REPORT_BLOCKER" && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#FFFFFF] dark:bg-[#262626] rounded-2xl p-6 sm:p-8 border border-[#E7DDD5] dark:border-[#404040] shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E7DDD5] dark:border-[#404040]">
              <h3 className="font-heading text-lg font-bold text-[#262626] dark:text-[#FAFAFA]">
                {isBlockedFlag ? "Report Maintenance Blocker" : "Clear Maintenance Blocker"}
              </h3>
              <button onClick={() => setActiveModal(null)} className="p-1 rounded-lg text-[#666666] dark:text-[#B3B3B3] hover:text-[#EA580C] dark:hover:text-[#F97316]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleReportBlocker} className="space-y-4 font-sans">
              {isBlockedFlag ? (
                <div>
                  <label className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                    Blocker Explanation *
                  </label>
                  <textarea
                    rows={4}
                    required
                    placeholder="Specify why repair cannot proceed (e.g. Room locked and resident unavailable; Main electrical panel replacement part awaiting delivery; Power shutoff required from central grid)..."
                    value={blockerReason}
                    onChange={(e) => setBlockerReason(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                  />
                </div>
              ) : (
                <p className="text-xs text-[#666666] dark:text-[#B3B3B3]">
                  Are you ready to clear the blocker and resume active maintenance repair on this ticket?
                </p>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#666666] dark:text-[#B3B3B3] hover:bg-[#FFF7F0] dark:hover:bg-[#171717]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAction}
                  className="px-5 py-2 rounded-xl text-xs font-semibold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-90 disabled:opacity-50 shadow-sm transition-all"
                >
                  {isSubmittingAction ? "Submitting..." : isBlockedFlag ? "Record Blocker" : "Clear Blocker"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 8. Request ETA Revision Modal (Technician) */}
      {activeModal === "REQUEST_ETA" && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#FFFFFF] dark:bg-[#262626] rounded-2xl p-6 sm:p-8 border border-[#E7DDD5] dark:border-[#404040] shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E7DDD5] dark:border-[#404040]">
              <h3 className="font-heading text-lg font-bold text-[#262626] dark:text-[#FAFAFA]">
                Request Target ETA Revision
              </h3>
              <button onClick={() => setActiveModal(null)} className="p-1 rounded-lg text-[#666666] dark:text-[#B3B3B3] hover:text-[#EA580C] dark:hover:text-[#F97316]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRequestETA} className="space-y-4 font-sans">
              <p className="text-xs text-[#666666] dark:text-[#B3B3B3]">
                Technicians cannot unilaterally publish revised estimates. Your request will be routed to the Hostel Warden for assessment.
              </p>

              <div>
                <label className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                  Proposed Target Date & Time (IST) *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={requestedETAInput}
                  onChange={(e) => setRequestedETAInput(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                  Technical Justification *
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="e.g. Copper piping requires specialized brazing torch scheduled for tomorrow morning..."
                  value={requestedETAReasonInput}
                  onChange={(e) => setRequestedETAReasonInput(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#666666] dark:text-[#B3B3B3] hover:bg-[#FFF7F0] dark:hover:bg-[#171717]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAction}
                  className="px-5 py-2 rounded-xl text-xs font-semibold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-90 disabled:opacity-50 shadow-sm transition-all"
                >
                  {isSubmittingAction ? "Submitting..." : "Send Request to Warden"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Media Preview Modal */}
      {selectedMedia && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedMedia(null)}
        >
          <div
            className="max-w-3xl w-full bg-[#101010] rounded-2xl overflow-hidden border border-[#404040] p-4 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 text-white text-sm">
              <span className="font-heading font-semibold truncate">{selectedMedia.name}</span>
              <button
                onClick={() => setSelectedMedia(null)}
                className="p-1 rounded-lg hover:bg-[#262626] text-[#B3B3B3] hover:text-white"
              >
                ✕
              </button>
            </div>
            <div className="max-h-[75vh] flex items-center justify-center">
              {selectedMedia.isImage ? (
                <img
                  src={selectedMedia.url}
                  alt={selectedMedia.name}
                  className="max-h-[70vh] object-contain rounded-xl"
                />
              ) : (
                <video
                  src={selectedMedia.url}
                  controls
                  autoPlay
                  className="max-h-[70vh] w-full rounded-xl"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
