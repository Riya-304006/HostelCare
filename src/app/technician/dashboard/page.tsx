"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ThemeToggle } from "@/components/ThemeProvider";
import { NotificationBell } from "@/components/NotificationBell";
import { AnnouncementsBanner } from "@/components/AnnouncementsBanner";
import {
  Wrench,
  ShieldCheck,
  Building,
  LogOut,
  Clock,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  FileText,
  Calendar,
  DoorClosed,
  ArrowRight,
  Send,
  Upload,
  X,
  Phone,
  Search,
  Check,
  BookOpen,
  HelpCircle,
} from "lucide-react";
import { AnimatedCounter } from "@/components/AnimatedCounter";
import { EmptyState } from "@/components/EmptyState";
import {
  getStatusDetails,
  getCategoryDetails,
  getUrgencyDetails,
  formatDate,
  formatDateTime,
  getRemainingTime,
} from "@/lib/utils";

export default function TechnicianDashboardPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [complaints, setComplaints] = useState<any[]>([]);

  // Filter & Search
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  // Action states
  const [activeModal, setActiveModal] = useState<
    null | "MARK_RESOLVED" | "REPORT_BLOCKER" | "REQUEST_ETA"
  >(null);
  const [selectedComplaint, setSelectedComplaint] = useState<any>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionSuccess, setActionSuccess] = useState("");
  const [actionError, setActionError] = useState("");

  // Modal form inputs
  const [resolutionSummary, setResolutionSummary] = useState("");
  const [stagedFiles, setStagedFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isBlockedFlag, setIsBlockedFlag] = useState(true);
  const [blockerReason, setBlockerReason] = useState("");

  const [requestedETAInput, setRequestedETAInput] = useState("");
  const [requestedETAReasonInput, setRequestedETAReasonInput] = useState("");

  // Load technician data and assigned complaints
  const loadTechnicianData = useCallback(async () => {
    try {
      setLoading(true);
      const [meRes, compRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/complaints"),
      ]);

      const meData = await meRes.json();
      if (!meData.authenticated || (meData.user.role !== "TECHNICIAN" && meData.user.role !== "ADMIN")) {
        router.push("/staff-login");
        return;
      }
      setCurrentUser(meData.user);

      const compData = await compRes.json();
      if (compRes.ok) {
        setComplaints(compData.complaints || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadTechnicianData();
  }, [loadTechnicianData]);

  // Upload attachments helper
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

  // Action: Start Work
  const handleStartWork = async (complaintId: string) => {
    setActionError("");
    setActionSuccess("");
    try {
      const res = await fetch(`/api/complaints/${complaintId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetStatus: "IN_PROGRESS",
          remarks: "Technician arrived on-site and commenced repair work.",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setActionSuccess("Status updated to In Progress. Work commenced.");
      loadTechnicianData();
    } catch (err: any) {
      setActionError(err.message || "Failed to start work.");
    }
  };

  // Action: Submit Resolution
  const handleMarkResolved = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint) return;
    setActionError("");
    setActionSuccess("");
    setIsSubmitting(true);

    try {
      let attachmentIds: string[] = [];
      if (stagedFiles.length > 0) {
        attachmentIds = await uploadFiles(stagedFiles);
      }

      const res = await fetch(`/api/complaints/${selectedComplaint.id}/status`, {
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

      setActionSuccess(`Job ${selectedComplaint.complaintNumber} marked resolved! Waiting for student confirmation.`);
      setActiveModal(null);
      setSelectedComplaint(null);
      setResolutionSummary("");
      setStagedFiles([]);
      loadTechnicianData();
    } catch (err: any) {
      setActionError(err.message || "Failed to mark resolved.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Action: Report Blocker
  const handleReportBlocker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint) return;
    setActionError("");
    setActionSuccess("");
    setIsSubmitting(true);

    try {
      const res = await fetch(`/api/complaints/${selectedComplaint.id}/blocker`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isBlocked: isBlockedFlag,
          blockerReason,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setActionSuccess(isBlockedFlag ? "Blocker reported to Hostel Warden." : "Blocker resolved.");
      setActiveModal(null);
      setSelectedComplaint(null);
      loadTechnicianData();
    } catch (err: any) {
      setActionError(err.message || "Failed to update blocker.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Action: Request Revised ETA
  const handleRequestETA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint) return;
    setActionError("");
    setActionSuccess("");
    setIsSubmitting(true);

    try {
      const res = await fetch(`/api/complaints/${selectedComplaint.id}/estimate-request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestedETA: requestedETAInput,
          requestedETAReason: requestedETAReasonInput,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setActionSuccess("Estimate revision request dispatched to Warden.");
      setActiveModal(null);
      setSelectedComplaint(null);
      loadTechnicianData();
    } catch (err: any) {
      setActionError(err.message || "Failed to request ETA revision.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/staff-login");
  };

  // Check if scheduled today
  const isScheduledToday = (dateStr: string | null) => {
    if (!dateStr) return false;
    const d = new Date(dateStr);
    const today = new Date();
    return (
      d.getDate() === today.getDate() &&
      d.getMonth() === today.getMonth() &&
      d.getFullYear() === today.getFullYear()
    );
  };

  // Counts
  const assignedJobs = complaints.filter((c) => c.status === "ASSIGNED");
  const inProgressJobs = complaints.filter((c) => c.status === "IN_PROGRESS");
  const todayVisits = complaints.filter(
    (c) =>
      c.status !== "RESOLVED" &&
      c.status !== "CLOSED" &&
      isScheduledToday(c.preferredVisitTime)
  );
  const overdueJobs = complaints.filter((c) => {
    if (c.status === "RESOLVED" || c.status === "CLOSED") return false;
    return c.expectedResolutionDate && new Date(c.expectedResolutionDate) < new Date();
  });
  const blockedJobs = complaints.filter((c) => c.isBlocked);

  // Filtered complaints
  const filteredComplaints = complaints.filter((c) => {
    if (statusFilter === "ASSIGNED" && c.status !== "ASSIGNED") return false;
    if (statusFilter === "IN_PROGRESS" && c.status !== "IN_PROGRESS") return false;
    if (statusFilter === "RESOLVED" && c.status !== "RESOLVED") return false;
    if (statusFilter === "OVERDUE") {
      if (c.status === "RESOLVED" || c.status === "CLOSED") return false;
      if (!c.expectedResolutionDate || new Date(c.expectedResolutionDate) >= new Date())
        return false;
    }
    if (statusFilter === "BLOCKED" && !c.isBlocked) return false;

    if (search.trim()) {
      const q = search.toLowerCase();
      const matchNum = c.complaintNumber?.toLowerCase().includes(q);
      const matchTitle = c.title?.toLowerCase().includes(q);
      const matchLoc = `${c.hostelNameSnapshot} ${c.floorSnapshot} ${c.roomSnapshot || c.sharedAreaDetails}`
        .toLowerCase()
        .includes(q);
      if (!matchNum && !matchTitle && !matchLoc) return false;
    }

    return true;
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-transparent flex flex-col items-center justify-center">
        <div className="w-10 h-10 border-4 border-[#EA580C] dark:border-[#F97316] border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-sm font-sans text-[#666666] dark:text-[#B3B3B3]">Loading technician workspace...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-transparent text-[#262626] dark:text-[#FAFAFA] flex flex-col font-sans transition-colors">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-[#FFFFFF]/95 dark:bg-[#101010]/95 backdrop-blur border-b border-[#E7DDD5] dark:border-[#404040] px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#EA580C] dark:bg-[#F97316] flex items-center justify-center text-white dark:text-[#171717] shadow-sm">
            <Wrench className="w-5 h-5" />
          </div>
          <div>
            <span className="font-heading font-bold text-base text-[#262626] dark:text-[#FAFAFA]">
              HostelCare Technician Workspace
            </span>
            <span className="hidden sm:inline-block text-xs font-sans font-semibold text-[#EA580C] dark:text-[#FDBA74] ml-2 px-2.5 py-0.5 rounded-full bg-[#FFEDD5] dark:bg-[#42210F] border border-[#FDBA74] dark:border-[#F97316]/50">
              Team: {currentUser?.technicianProfile?.specialization || "Maintenance"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/directory"
            className="hidden md:inline-flex items-center gap-1 text-xs font-sans font-semibold text-[#666666] dark:text-[#B3B3B3] hover:text-[#EA580C] dark:hover:text-[#F97316]"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
            <span>Directory</span>
          </Link>

          <Link
            href="/faq"
            className="hidden md:inline-flex items-center gap-1 text-xs font-sans font-semibold text-[#666666] dark:text-[#B3B3B3] hover:text-[#EA580C] dark:hover:text-[#F97316]"
          >
            <HelpCircle className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
            <span>Help</span>
          </Link>

          <NotificationBell />
          <ThemeToggle />

          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-sans font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Maintenance Announcements */}
        <AnnouncementsBanner />

        {/* Alerts */}
        {actionSuccess && (
          <div
            role="status"
            className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-sm flex items-start gap-3"
          >
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <p className="font-sans font-medium">{actionSuccess}</p>
          </div>
        )}

        {actionError && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200 text-sm flex items-start gap-3"
          >
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <p className="font-sans font-medium">{actionError}</p>
          </div>
        )}

        {/* Technician Profile Card */}
        <div className="p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-heading text-2xl font-bold tracking-tight text-[#262626] dark:text-[#FAFAFA]">
              Technician: {currentUser?.fullName}
            </h1>
            <p className="font-sans text-xs sm:text-sm text-[#666666] dark:text-[#B3B3B3]">
              Specialization: <strong className="text-[#262626] dark:text-[#FAFAFA]">{currentUser?.technicianProfile?.specialization}</strong> • {currentUser?.email} • Intercom: {currentUser?.technicianProfile?.phone || "Ext 340"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-xl text-xs font-sans font-semibold bg-[#FFEDD5] text-[#9A3412] dark:bg-[#42210F] dark:text-[#FDBA74] border border-[#FDBA74] dark:border-[#F97316]/50">
              ● Active On-Duty Status
            </span>
          </div>
        </div>

        {/* KPI Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { key: "ALL", label: "All Jobs", count: complaints.length },
            { key: "ASSIGNED", label: "Pending Start", count: assignedJobs.length },
            { key: "IN_PROGRESS", label: "In Progress", count: inProgressJobs.length },
            { key: "OVERDUE", label: "Overdue", count: overdueJobs.length },
            { key: "BLOCKED", label: "Blocked Jobs", count: blockedJobs.length },
          ].map((item, idx) => {
            const isActive = statusFilter === item.key;
            const staggerClass = `stagger-${(idx % 5) + 1}`;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setStatusFilter(item.key)}
                className={`neon-border-card neon-border-card-xl p-4 text-left transition-all animate-fade-in-up ${staggerClass} ${
                  isActive
                    ? "bg-[#FFEDD5] dark:bg-[#42210F] border-2 border-[#EA580C] dark:border-[#F97316] shadow-sm"
                    : "bg-[#FFFFFF] dark:bg-[#262626] border-[#E7DDD5] dark:border-[#404040]"
                }`}
              >
                <div className="flex items-center justify-between text-xs font-sans font-medium uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3]">
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] font-semibold">
                      Active
                    </span>
                  )}
                </div>
                <div className="font-heading text-2xl font-bold mt-1 text-[#262626] dark:text-[#FAFAFA]">
                  <AnimatedCounter value={item.count} />
                </div>
              </button>
            );
          })}
        </div>

        {/* Today's Scheduled Visits Highlight Card */}
        {todayVisits.length > 0 && (
          <div className="neon-border-card p-5 rounded-2xl bg-[#FFF1E6] dark:bg-[#42210F]/60 border border-[#FDBA74] dark:border-[#F97316]/60 space-y-2">
            <div className="flex items-center gap-2 text-[#262626] dark:text-[#FAFAFA] font-heading font-bold text-sm">
              <Calendar className="w-4 h-4 text-[#EA580C] dark:text-[#F97316]" />
              <span>Today&apos;s Preferred Student Maintenance Visits ({todayVisits.length})</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {todayVisits.map((v) => (
                <div
                  key={v.id}
                  className="neon-border-card neon-border-card-xl p-3 bg-[#FFFFFF] dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] text-xs space-y-1"
                >
                  <div className="font-heading font-bold text-[#262626] dark:text-[#FAFAFA] flex items-center justify-between">
                    <span>{v.complaintNumber}</span>
                    <span className="text-[10px] font-sans text-[#EA580C] dark:text-[#FDBA74] font-semibold">
                      {formatDateTime(v.preferredVisitTime)}
                    </span>
                  </div>
                  <div className="font-sans text-[#262626] dark:text-[#FAFAFA] truncate">{v.title}</div>
                  <div className="font-sans text-[11px] text-[#666666] dark:text-[#B3B3B3]">
                    Location: {v.hostelNameSnapshot} • {v.roomSnapshot ? `Room ${v.roomSnapshot}` : v.sharedAreaDetails}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Assigned Jobs List & Search */}
        <div className="bg-[#FFFFFF] dark:bg-[#262626] rounded-2xl border border-[#E7DDD5] dark:border-[#404040] shadow-sm p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-lg font-bold text-[#262626] dark:text-[#FAFAFA]">
                Assigned Work Orders Queue ({filteredComplaints.length})
              </h2>
              <p className="font-sans text-xs text-[#666666] dark:text-[#B3B3B3]">
                Jobs dispatched directly to you by the Hostel Warden
              </p>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-[#666666] dark:text-[#B3B3B3] absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="text"
                placeholder="Search jobs..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] placeholder-[#666666]/60 dark:placeholder-[#B3B3B3]/60 focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
              />
            </div>
          </div>

          {filteredComplaints.length === 0 ? (
            <EmptyState
              icon={Wrench}
              title="No Work Orders Found"
              description="No active work orders match your search or filter. New jobs assigned by wardens will appear here."
            />
          ) : (
            <div className="divide-y divide-[#E7DDD5] dark:divide-[#404040]">
              {filteredComplaints.map((c) => {
                const s = getStatusDetails(c.status);
                const cat = getCategoryDetails(c.category);
                const urg = getUrgencyDetails(c.urgency);
                const rem = getRemainingTime(c.expectedResolutionDate, c.status);

                return (
                  <div
                    key={c.id}
                    className="py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#FFF7F0]/60 dark:hover:bg-[#171717]/40 transition-colors"
                  >
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-xs bg-[#FFF7F0] dark:bg-[#171717] text-[#EA580C] dark:text-[#F97316] border border-[#E7DDD5] dark:border-[#404040] px-2.5 py-0.5 rounded">
                          {c.complaintNumber}
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${s.colorClass}`}>
                          {s.label}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${urg.colorClass}`}>
                          {urg.label}
                        </span>
                        <span className="text-xs text-[#666666] dark:text-[#B3B3B3] font-medium">{cat.label}</span>
                        {rem.isOverdue && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
                            Overdue
                          </span>
                        )}
                        {c.isBlocked && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-600 text-white">
                            Blocked: {c.blockerReason?.slice(0, 30)}...
                          </span>
                        )}
                      </div>

                      <h3 className="font-heading font-bold text-[#262626] dark:text-[#FAFAFA] text-base">
                        {c.title}
                      </h3>

                      <p className="font-sans text-xs text-[#666666] dark:text-[#B3B3B3] line-clamp-2">
                        {c.description}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#666666] dark:text-[#B3B3B3] pt-1 font-sans">
                        <span className="flex items-center gap-1 font-semibold text-[#262626] dark:text-[#FAFAFA]">
                          <Building className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
                          <span>
                            {c.hostelNameSnapshot}, {c.floorSnapshot} • {c.roomSnapshot ? `Room ${c.roomSnapshot}` : c.sharedAreaDetails}
                          </span>
                        </span>

                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
                          <span>Expected: {c.expectedResolutionDate ? formatDateTime(c.expectedResolutionDate) : "Awaiting ETA"} ({rem.text})</span>
                        </span>

                        {c.preferredVisitTime && (
                          <span className="text-[#EA580C] dark:text-[#FDBA74] font-medium">
                            Preferred Visit: {formatDateTime(c.preferredVisitTime)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0 font-sans">
                      {c.status === "ASSIGNED" && (
                        <button
                          type="button"
                          onClick={() => handleStartWork(c.id)}
                          className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-90 shadow-sm flex items-center gap-1"
                        >
                          <Wrench className="w-3.5 h-3.5" />
                          <span>Start Work</span>
                        </button>
                      )}

                      {c.status === "IN_PROGRESS" && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedComplaint(c);
                              setResolutionSummary("");
                              setStagedFiles([]);
                              setActiveModal("MARK_RESOLVED");
                            }}
                            className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-90 shadow-sm flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Mark Resolved</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setSelectedComplaint(c);
                              setIsBlockedFlag(!c.isBlocked);
                              setBlockerReason(c.blockerReason || "");
                              setActiveModal("REPORT_BLOCKER");
                            }}
                            className="px-3 py-2 rounded-xl text-xs font-semibold bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-900 hover:bg-rose-100"
                          >
                            {c.isBlocked ? "Clear Block" : "Report Blocker"}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setSelectedComplaint(c);
                              setRequestedETAInput("");
                              setRequestedETAReasonInput("");
                              setActiveModal("REQUEST_ETA");
                            }}
                            className="px-3 py-2 rounded-xl text-xs font-semibold bg-[#FFF7F0] dark:bg-[#171717] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] text-[#262626] dark:text-[#FAFAFA] border border-[#E7DDD5] dark:border-[#404040]"
                          >
                            Request ETA
                          </button>
                        </>
                      )}

                      <Link
                        href={`/student/complaints/${c.id}`}
                        className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#FFF7F0] dark:bg-[#171717] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] text-[#262626] dark:text-[#FAFAFA] border border-[#E7DDD5] dark:border-[#404040]"
                      >
                        Inspect Details
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* ============================================================== */}
      {/* MODALS */}
      {/* ============================================================== */}

      {/* 1. Mark Resolved Modal */}
      {activeModal === "MARK_RESOLVED" && selectedComplaint && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-[#FFFFFF] dark:bg-[#262626] rounded-2xl p-6 sm:p-8 border border-[#E7DDD5] dark:border-[#404040] shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E7DDD5] dark:border-[#404040]">
              <h3 className="font-heading text-lg font-bold text-[#262626] dark:text-[#FAFAFA]">
                Submit Resolution Report: {selectedComplaint.complaintNumber}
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
                  placeholder="Detail the technical fix performed, parts replaced, and verification tests (e.g. Replaced burnt switch on wall plate, tested load at 15 Amps, fan functioning normally)..."
                  value={resolutionSummary}
                  onChange={(e) => setResolutionSummary(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                  Optional Repair Evidence Photos / Video
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                  onChange={(e) => setStagedFiles(Array.from(e.target.files || []))}
                  className="w-full text-xs text-[#666666] dark:text-[#B3B3B3] file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#FFEDD5] file:text-[#9A3412] dark:file:bg-[#42210F] dark:file:text-[#FDBA74]"
                />
                {stagedFiles.length > 0 && (
                  <p className="text-[11px] text-[#EA580C] dark:text-[#FDBA74] mt-1">
                    {stagedFiles.length} file(s) ready to upload with resolution report.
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
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl text-xs font-semibold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-90 disabled:opacity-50"
                >
                  {isSubmitting ? "Submitting..." : "Submit Resolution"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Report Blocker Modal */}
      {activeModal === "REPORT_BLOCKER" && selectedComplaint && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#FFFFFF] dark:bg-[#262626] rounded-2xl p-6 sm:p-8 border border-[#E7DDD5] dark:border-[#404040] shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E7DDD5] dark:border-[#404040]">
              <h3 className="font-heading text-lg font-bold text-[#262626] dark:text-[#FAFAFA]">
                {isBlockedFlag ? "Report Blocker" : "Clear Blocker"}: {selectedComplaint.complaintNumber}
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
                    placeholder="Specify why repair cannot proceed (e.g. Room locked and student away; part procurement pending)..."
                    value={blockerReason}
                    onChange={(e) => setBlockerReason(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                  />
                </div>
              ) : (
                <p className="text-xs text-[#666666] dark:text-[#B3B3B3]">
                  Are you ready to clear the blocker and resume active work on this repair?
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
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl text-xs font-semibold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-90 disabled:opacity-50"
                >
                  {isSubmitting ? "Updating..." : isBlockedFlag ? "Record Blocker" : "Clear Blocker"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Request ETA Revision Modal */}
      {activeModal === "REQUEST_ETA" && selectedComplaint && (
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
                  placeholder="Explain technical reason for proposed extension..."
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
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl text-xs font-semibold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-90 disabled:opacity-50"
                >
                  {isSubmitting ? "Submitting..." : "Send to Warden"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
