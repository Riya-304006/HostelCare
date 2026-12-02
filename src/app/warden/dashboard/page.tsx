"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ThemeToggle } from "@/components/ThemeProvider";
import { NotificationBell } from "@/components/NotificationBell";
import { AnnouncementsBanner } from "@/components/AnnouncementsBanner";
import {
  Wrench,
  ShieldCheck,
  Building,
  Users,
  LogOut,
  Clock,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  FileText,
  Search,
  Filter,
  Download,
  Calendar,
  Layers,
  DoorClosed,
  Eye,
  RotateCcw,
  UserCheck,
  Zap,
  Droplets,
  Wifi,
  Home,
  Check,
  X,
  TrendingUp,
  Star,
  PlusCircle,
  MessageSquareQuote,
  BookOpen,
  HelpCircle,
  Megaphone,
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

export default function WardenDashboardPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Stats & Metrics
  const [stats, setStats] = useState<any>({
    statusCounts: {
      total: 0,
      submitted: 0,
      assigned: 0,
      inProgress: 0,
      resolved: 0,
      closed: 0,
      reopened: 0,
      unassigned: 0,
      reopenedAwaitingReassign: 0,
      awaitingVerification: 0,
      overdue: 0,
      blocked: 0,
    },
    categoryCounts: {
      ELECTRICITY: 0,
      PLUMBING: 0,
      INTERNET: 0,
      ROOM_FACILITIES: 0,
    },
    resolutionMetrics: {
      hasData: false,
      sampleSize: 0,
      avgHours: 0,
      minHours: 0,
      maxHours: 0,
      formattedAvg: "No resolved records yet",
      calculationMethod: "Total elapsed time from complaint submission to technician resolution (hours).",
    },
    cycleResolutionMetrics: {
      hasData: false,
      sampleSize: 0,
      avgHours: 0,
      formattedAvg: "No completed work orders yet",
      calculationMethod: "Technician active execution duration per individual work order cycle (hours).",
    },
    feedbackSummary: {
      hasData: false,
      responseCount: 0,
      avgOverall: 0,
      avgQuality: 0,
      avgTimeliness: 0,
      avgProfessionalism: 0,
      recentFeedback: [],
    },
  });

  // Announcement notice state
  const [noticeModalOpen, setNoticeModalOpen] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeContent, setNoticeContent] = useState("");
  const [noticeCategory, setNoticeCategory] = useState("MAINTENANCE");
  const [noticeHostelId, setNoticeHostelId] = useState("");
  const [noticeSubmitting, setNoticeSubmitting] = useState(false);
  const [noticeMessage, setNoticeMessage] = useState("");

  // Mandatory First Login Password Change state
  const [changePasswordModalOpen, setChangePasswordModalOpen] = useState(false);
  const [currentPwdInput, setCurrentPwdInput] = useState("");
  const [newPwdInput, setNewPwdInput] = useState("");
  const [confirmPwdInput, setConfirmPwdInput] = useState("");
  const [pwdError, setPwdError] = useState("");
  const [pwdSuccess, setPwdSuccess] = useState("");
  const [pwdSubmitting, setPwdSubmitting] = useState(false);

  // Technician roster
  const [technicians, setTechnicians] = useState<any[]>([]);
  const [updatingTechId, setUpdatingTechId] = useState<string | null>(null);

  // Complaints Table & Filters
  const [complaints, setComplaints] = useState<any[]>([]);
  const [totalComplaints, setTotalComplaints] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [updatingComplaintId, setUpdatingComplaintId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [hostelFilter, setHostelFilter] = useState("ALL");
  const [floorFilter, setFloorFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [technicianFilter, setTechnicianFilter] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sort, setSort] = useState("newest");

  // Load User and Stats
  const loadInitialData = useCallback(async () => {
    try {
      setLoading(true);
      const [meRes, statsRes, techRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/warden/stats"),
        fetch("/api/warden/technicians"),
      ]);

      const meData = await meRes.json();
      if (!meData.authenticated || (meData.user.role !== "WARDEN" && meData.user.role !== "ADMIN")) {
        router.push("/staff-login");
        return;
      }
      setCurrentUser(meData.user);
      if (meData.user.mustChangePassword) {
        setChangePasswordModalOpen(true);
      }

      const statsData = await statsRes.json();
      if (statsRes.ok) setStats(statsData);

      const techData = await techRes.json();
      if (techRes.ok) setTechnicians(techData.technicians || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [router]);

  // Load Complaints Table
  const fetchComplaintsTable = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (hostelFilter !== "ALL") params.set("hostelId", hostelFilter);
      if (floorFilter !== "ALL") params.set("floor", floorFilter);
      if (categoryFilter !== "ALL") params.set("category", categoryFilter);
      if (priorityFilter !== "ALL") params.set("urgency", priorityFilter);
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (technicianFilter !== "ALL") params.set("technicianId", technicianFilter);
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);
      params.set("sort", sort);
      params.set("page", page.toString());
      params.set("limit", "10");

      const res = await fetch(`/api/complaints?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setComplaints(data.complaints || []);
        if (data.pagination) {
          setTotalComplaints(data.pagination.total);
          setTotalPages(data.pagination.totalPages);
        }
      }
    } catch (err) {
      console.error("Error loading complaints:", err);
    }
  }, [
    search,
    hostelFilter,
    floorFilter,
    categoryFilter,
    priorityFilter,
    statusFilter,
    technicianFilter,
    startDate,
    endDate,
    sort,
    page,
  ]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    fetchComplaintsTable();
  }, [fetchComplaintsTable]);

  // Toggle technician availability
  const toggleTechAvailability = async (techId: string, currentStatus: boolean) => {
    try {
      setUpdatingTechId(techId);
      const res = await fetch("/api/warden/technicians", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          technicianUserId: techId,
          isAvailable: !currentStatus,
        }),
      });
      if (res.ok) {
        setTechnicians((prev) =>
          prev.map((t) => (t.id === techId ? { ...t, isAvailable: !currentStatus } : t))
        );
      }
    } catch (err) {
      console.error("Failed to toggle availability:", err);
    } finally {
      setUpdatingTechId(null);
    }
  };

  // Authority directly changes complaint status
  const handleStatusChange = async (complaintId: string, newStatus: string) => {
    try {
      setUpdatingComplaintId(complaintId);
      setActionMessage(null);
      const res = await fetch(`/api/complaints/${complaintId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetStatus: newStatus,
          remarks: `Status updated to ${newStatus} by Hostel Authority`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionMessage({ text: data.error || "Failed to update status", type: "error" });
        return;
      }
      setComplaints((prev) =>
        prev.map((c) =>
          c.id === complaintId
            ? {
                ...c,
                status: newStatus,
                assignedTechnician:
                  newStatus === "SUBMITTED" ? null : c.assignedTechnician,
                assignedTechnicianId:
                  newStatus === "SUBMITTED" ? null : c.assignedTechnicianId,
              }
            : c
        )
      );
      setActionMessage({ text: `Complaint status updated to ${newStatus}.`, type: "success" });
      setTimeout(() => setActionMessage(null), 3500);
      const statsRes = await fetch("/api/warden/stats");
      if (statsRes.ok) setStats(await statsRes.json());
    } catch (err: any) {
      console.error("Status update error:", err);
      setActionMessage({ text: "Network error updating complaint status.", type: "error" });
    } finally {
      setUpdatingComplaintId(null);
    }
  };

  // Authority switches assigned technician
  const handleTechnicianSwitch = async (complaintId: string, techId: string) => {
    try {
      setUpdatingComplaintId(complaintId);
      setActionMessage(null);
      const targetTech = technicians.find((t) => t.id === techId);
      const res = await fetch(`/api/complaints/${complaintId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          technicianId: techId,
          remarks:
            techId === "UNASSIGNED"
              ? "Technician unassigned by Hostel Authority"
              : `Assigned to ${targetTech?.fullName || "technician"} by Hostel Authority`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionMessage({ text: data.error || "Failed to switch technician", type: "error" });
        return;
      }
      setComplaints((prev) =>
        prev.map((c) => {
          if (c.id !== complaintId) return c;
          if (techId === "UNASSIGNED") {
            return {
              ...c,
              assignedTechnicianId: null,
              assignedTechnician: null,
              status: c.status === "ASSIGNED" ? "SUBMITTED" : c.status,
            };
          } else {
            return {
              ...c,
              assignedTechnicianId: techId,
              assignedTechnician: targetTech
                ? {
                    id: targetTech.id,
                    fullName: targetTech.fullName,
                    email: targetTech.email,
                    technicianProfile: {
                      specialization: targetTech.specialization,
                      phone: targetTech.phone,
                      isAvailable: targetTech.isAvailable,
                    },
                  }
                : c.assignedTechnician,
              status: c.status === "SUBMITTED" ? "ASSIGNED" : c.status,
            };
          }
        })
      );
      setActionMessage({
        text:
          techId === "UNASSIGNED"
            ? "Complaint unassigned successfully."
            : `Assigned to ${targetTech?.fullName || "technician"}.`,
        type: "success",
      });
      setTimeout(() => setActionMessage(null), 3500);
      const statsRes = await fetch("/api/warden/stats");
      if (statsRes.ok) setStats(await statsRes.json());
    } catch (err: any) {
      console.error("Technician assignment error:", err);
      setActionMessage({ text: "Network error updating technician assignment.", type: "error" });
    } finally {
      setUpdatingComplaintId(null);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/staff-login");
  };

  const clearFilters = () => {
    setSearch("");
    setHostelFilter("ALL");
    setFloorFilter("ALL");
    setCategoryFilter("ALL");
    setPriorityFilter("ALL");
    setStatusFilter("ALL");
    setTechnicianFilter("ALL");
    setStartDate("");
    setEndDate("");
    setSort("newest");
    setPage(1);
  };

  const isFiltered =
    search.trim() !== "" ||
    hostelFilter !== "ALL" ||
    floorFilter !== "ALL" ||
    categoryFilter !== "ALL" ||
    priorityFilter !== "ALL" ||
    statusFilter !== "ALL" ||
    technicianFilter !== "ALL" ||
    startDate !== "" ||
    endDate !== "" ||
    sort !== "newest";

  const handleMandatoryPasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError("");
    setPwdSuccess("");

    if (newPwdInput !== confirmPwdInput) {
      setPwdError("New password and confirmation do not match.");
      return;
    }
    if (newPwdInput.length < 8) {
      setPwdError("New password must be at least 8 characters long.");
      return;
    }

    setPwdSubmitting(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: currentPwdInput,
          newPassword: newPwdInput,
          confirmPassword: confirmPwdInput,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPwdError(data.error || "Failed to update password.");
        setPwdSubmitting(false);
        return;
      }
      setPwdSuccess("Password updated successfully. Continuing to workspace...");
      setTimeout(() => {
        setChangePasswordModalOpen(false);
        setCurrentUser((prev: any) => ({ ...prev, mustChangePassword: false }));
      }, 900);
    } catch {
      setPwdError("Network error. Please try again.");
    } finally {
      setPwdSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-transparent flex flex-col items-center justify-center">
        <div className="w-10 h-10 border-4 border-[#EA580C] dark:border-[#F97316] border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-sm font-sans text-[#666666] dark:text-[#B3B3B3]">Loading authority workspace...</p>
      </div>
    );
  }

  const assignedHostelNames =
    currentUser?.wardenAssignments?.map((a: any) => a.hostelName).join(", ") ||
    "Boys Hostel, Girls Hostel";

  return (
    <div className="min-h-screen bg-transparent text-[#262626] dark:text-[#FAFAFA] flex flex-col font-sans transition-colors">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#FFFFFF]/95 dark:bg-[#101010]/95 backdrop-blur border-b border-[#E7DDD5] dark:border-[#404040] px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#EA580C] dark:bg-[#F97316] flex items-center justify-center text-white dark:text-[#171717] shadow-sm">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-heading font-bold text-base text-[#262626] dark:text-[#FAFAFA]">
                HostelCare Authority Portal
              </span>
              <span className="hidden sm:inline-block text-xs font-sans font-semibold text-[#EA580C] dark:text-[#FDBA74] px-2.5 py-0.5 rounded-full bg-[#FFEDD5] dark:bg-[#42210F] border border-[#FDBA74] dark:border-[#F97316]/50">
                {assignedHostelNames}
              </span>
            </div>
            <div className="text-[11px] font-sans font-medium text-[#666666] dark:text-[#B3B3B3]">
              Indian Institute Of Information Technology, Dharwad
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/warden/roster"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#262626] text-xs font-sans font-semibold hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] text-[#262626] dark:text-[#FAFAFA] transition-colors"
          >
            <Users className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
            <span className="hidden sm:inline">Roster</span>
          </Link>

          <Link
            href="/warden/feedback"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#262626] text-xs font-sans font-semibold hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] text-[#262626] dark:text-[#FAFAFA] transition-colors"
          >
            <MessageSquareQuote className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
            <span className="hidden sm:inline">Feedback</span>
          </Link>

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

          <a
            href="/api/warden/export"
            download
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#262626] text-[#262626] dark:text-[#FAFAFA] text-xs font-sans font-semibold hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
            <span>Export CSV</span>
          </a>

          <NotificationBell />
          <ThemeToggle />

          <button
            onClick={handleLogout}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-sans font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Maintenance Announcements */}
        <AnnouncementsBanner />

        {/* Warden Greeting & Summary Banner */}
        <div className="p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-heading text-2xl font-bold tracking-tight text-[#262626] dark:text-[#FAFAFA]">
              Hostel Authority Desk: {currentUser?.fullName}
            </h1>
            <p className="font-sans text-xs sm:text-sm text-[#666666] dark:text-[#B3B3B3]">
              Authority scope: <strong className="text-[#262626] dark:text-[#FAFAFA]">{assignedHostelNames}</strong> • {currentUser?.email}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => {
                setNoticeTitle("");
                setNoticeContent("");
                setNoticeHostelId(currentUser?.wardenAssignments?.[0]?.hostelId || "");
                setNoticeMessage("");
                setNoticeModalOpen(true);
              }}
              className="px-4 py-2 rounded-xl bg-[#EA580C] dark:bg-[#F97316] hover:opacity-90 text-white dark:text-[#171717] font-sans font-semibold text-xs flex items-center gap-1.5 shadow-sm transition-all"
            >
              <Megaphone className="w-3.5 h-3.5" />
              <span>Post Maintenance Notice</span>
            </button>

            <a
              href="/api/warden/export"
              download
              className="px-3.5 py-2 rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] text-xs font-sans font-semibold flex items-center gap-1 hover:bg-[#FFEDD5] dark:hover:bg-[#42210F]"
            >
              <Download className="w-4 h-4 text-[#EA580C] dark:text-[#F97316]" />
              <span>Export CSV</span>
            </a>
          </div>
        </div>

        {/* Action Required Quick Filter Badges */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          {[
            { key: "ALL", label: "Total In Scope", count: stats.statusCounts.total },
            { key: "SUBMITTED", label: "Unassigned", count: stats.statusCounts.unassigned },
            { key: "REOPENED", label: "Reopened Queue", count: stats.statusCounts.reopenedAwaitingReassign },
            { key: "OVERDUE", label: "Overdue", count: stats.statusCounts.overdue },
            { key: "AWAITING_VERIFICATION", label: "Awaiting Verify", count: stats.statusCounts.awaitingVerification },
            { key: "BLOCKED", label: "Blocked Jobs", count: stats.statusCounts.blocked },
          ].map((item, idx) => {
            const isActive =
              item.key === "BLOCKED" ? search === "blocked" : statusFilter === item.key;
            const staggerClass = `stagger-${(idx % 5) + 1}`;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  if (item.key === "BLOCKED") {
                    setSearch("blocked");
                    setPage(1);
                  } else {
                    setStatusFilter(item.key);
                    setPage(1);
                  }
                }}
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

        {/* Analytics & Metrics: Resolution Times + Student Satisfaction + Technician Workload */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Resolution-time Summary */}
          <div className="neon-border-card p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[#E7DDD5] dark:border-[#404040]">
              <h2 className="font-heading text-sm font-bold text-[#262626] dark:text-[#FAFAFA] flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#EA580C] dark:text-[#F97316]" />
                <span>Resolution Time Metrics</span>
              </h2>
              <span className="text-[10px] font-sans text-[#666666] dark:text-[#B3B3B3] font-mono">Real records</span>
            </div>

            {stats.resolutionMetrics.hasData ? (
              <div className="space-y-3.5">
                <div>
                  <div className="flex items-center justify-between text-xs font-sans text-[#666666] dark:text-[#B3B3B3]">
                    <span>Average Complaint Lifetime:</span>
                    <span className="text-[10px] text-[#666666] dark:text-[#B3B3B3]">Submission to Resolution</span>
                  </div>
                  <div className="font-heading text-2xl font-bold text-[#EA580C] dark:text-[#F97316] mt-0.5">
                    {stats.resolutionMetrics.formattedAvg}
                  </div>
                  <p className="text-[10px] font-sans text-[#666666] dark:text-[#B3B3B3] italic mt-0.5">
                    {stats.resolutionMetrics.calculationMethod}
                  </p>
                </div>

                {stats.cycleResolutionMetrics?.hasData && (
                  <div className="pt-2 border-t border-[#E7DDD5] dark:border-[#404040]">
                    <div className="flex items-center justify-between text-xs font-sans text-[#666666] dark:text-[#B3B3B3]">
                      <span>Technician Cycle Duration:</span>
                      <span className="text-[10px] text-[#666666] dark:text-[#B3B3B3] font-semibold">{stats.cycleResolutionMetrics.sampleSize} work orders</span>
                    </div>
                    <div className="font-heading text-lg font-bold text-[#262626] dark:text-[#FAFAFA] mt-0.5">
                      {stats.cycleResolutionMetrics.formattedAvg}
                    </div>
                    <p className="text-[10px] font-sans text-[#666666] dark:text-[#B3B3B3] italic mt-0.5">
                      {stats.cycleResolutionMetrics.calculationMethod}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E7DDD5] dark:border-[#404040] text-[11px] font-sans text-[#666666] dark:text-[#B3B3B3]">
                  <div>
                    Fastest Repair: <strong className="text-[#262626] dark:text-[#FAFAFA]">{stats.resolutionMetrics.minHours} hrs</strong>
                  </div>
                  <div>
                    Longest Repair: <strong className="text-[#262626] dark:text-[#FAFAFA]">{stats.resolutionMetrics.maxHours} hrs</strong>
                  </div>
                </div>

                <div className="text-[11px] font-sans text-[#666666] dark:text-[#B3B3B3]">
                  Based on sample of {stats.resolutionMetrics.sampleSize} resolved hostel repairs.
                </div>
              </div>
            ) : (
              <div className="py-8 text-center space-y-2">
                <Clock className="w-8 h-8 text-[#EA580C] dark:text-[#F97316] mx-auto" />
                <p className="text-xs font-sans text-[#666666] dark:text-[#B3B3B3]">
                  No complaints resolved yet in this authority scope to compute average resolution duration.
                </p>
              </div>
            )}
          </div>

          {/* Student Satisfaction Summary */}
          <div className="neon-border-card p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[#E7DDD5] dark:border-[#404040]">
              <h2 className="font-heading text-sm font-bold text-[#262626] dark:text-[#FAFAFA] flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-500" />
                <span>Student Satisfaction Rating</span>
              </h2>
              <span className="text-[10px] font-sans text-[#666666] dark:text-[#B3B3B3] font-mono">
                {stats.feedbackSummary?.responseCount || 0} reviews
              </span>
            </div>

            {stats.feedbackSummary?.hasData ? (
              <div className="space-y-3.5">
                <div>
                  <div className="text-xs font-sans text-[#666666] dark:text-[#B3B3B3]">Average Overall Rating</div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="font-heading text-3xl font-bold text-amber-500">
                      {stats.feedbackSummary.avgOverall}
                    </span>
                    <span className="text-xs font-sans text-[#666666] dark:text-[#B3B3B3]">/ 5.0</span>
                    <div className="flex items-center gap-0.5 ml-1">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${
                            s <= Math.round(stats.feedbackSummary.avgOverall)
                              ? "fill-amber-400 text-amber-400"
                              : "text-[#E7DDD5] dark:text-[#404040]"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E7DDD5] dark:border-[#404040] text-center">
                  <div className="p-2 rounded-xl bg-[#FFF7F0] dark:bg-[#171717] border border-[#E7DDD5] dark:border-[#404040]">
                    <div className="text-[10px] font-sans text-[#666666] dark:text-[#B3B3B3] uppercase font-bold">Quality</div>
                    <div className="font-heading text-sm font-bold text-[#262626] dark:text-[#FAFAFA] mt-0.5">
                      {stats.feedbackSummary.avgQuality || "—"} / 5
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-[#FFF7F0] dark:bg-[#171717] border border-[#E7DDD5] dark:border-[#404040]">
                    <div className="text-[10px] font-sans text-[#666666] dark:text-[#B3B3B3] uppercase font-bold">Timeliness</div>
                    <div className="font-heading text-sm font-bold text-[#262626] dark:text-[#FAFAFA] mt-0.5">
                      {stats.feedbackSummary.avgTimeliness || "—"} / 5
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-[#FFF7F0] dark:bg-[#171717] border border-[#E7DDD5] dark:border-[#404040]">
                    <div className="text-[10px] font-sans text-[#666666] dark:text-[#B3B3B3] uppercase font-bold">Courtesy</div>
                    <div className="font-heading text-sm font-bold text-[#262626] dark:text-[#FAFAFA] mt-0.5">
                      {stats.feedbackSummary.avgProfessionalism || "—"} / 5
                    </div>
                  </div>
                </div>

                <div className="text-[11px] font-sans text-[#666666] dark:text-[#B3B3B3]">
                  Calculated from verified student evaluations in assigned hostels.
                </div>
              </div>
            ) : (
              <div className="py-8 text-center space-y-2">
                <Star className="w-8 h-8 text-[#EA580C] dark:text-[#F97316] mx-auto" />
                <p className="text-xs font-sans text-[#666666] dark:text-[#B3B3B3]">
                  No student feedback submitted yet for completed repairs in this scope.
                </p>
              </div>
            )}
          </div>

          {/* Technician Workload & Availability */}
          <div className="neon-border-card p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[#E7DDD5] dark:border-[#404040]">
              <h2 className="font-heading text-sm font-bold text-[#262626] dark:text-[#FAFAFA] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#EA580C] dark:text-[#F97316]" />
                <span>Authorized Technicians & Workload</span>
              </h2>
              <span className="text-[11px] font-sans text-[#666666] dark:text-[#B3B3B3]">Roster & Availability</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {technicians.map((t) => (
                <div
                  key={t.id}
                  className="p-3.5 rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] space-y-2"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-heading font-bold text-xs text-[#262626] dark:text-[#FAFAFA]">
                        {t.fullName}
                      </div>
                      <div className="text-[11px] font-sans text-[#EA580C] dark:text-[#FDBA74] font-semibold">
                        {t.specialization}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        t.isAvailable
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                          : "bg-neutral-200 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-300"
                      }`}
                    >
                      {t.isAvailable ? "Available" : "On Leave"}
                    </span>
                  </div>

                  <div className="text-[11px] font-sans text-[#666666] dark:text-[#B3B3B3] flex items-center justify-between pt-1 border-t border-[#E7DDD5] dark:border-[#404040]">
                    <span>Active Work Orders:</span>
                    <span className="font-bold font-mono text-[#262626] dark:text-[#FAFAFA]">
                      {t.activeJobsCount}
                    </span>
                  </div>

                  <div className="pt-1">
                    <button
                      type="button"
                      disabled={updatingTechId === t.id}
                      onClick={() => toggleTechAvailability(t.id, t.isAvailable)}
                      className="w-full py-1.5 rounded-lg border border-[#E7DDD5] dark:border-[#404040] bg-[#FFFFFF] dark:bg-[#262626] hover:bg-[#EA580C] hover:text-white dark:hover:bg-[#F97316] dark:hover:text-[#171717] text-[10px] font-sans font-semibold text-[#262626] dark:text-[#FAFAFA] transition-colors"
                    >
                      {updatingTechId === t.id
                        ? "Updating..."
                        : t.isAvailable
                        ? "Mark On Leave"
                        : "Mark Available"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Complaint Management Table & Comprehensive Filters */}
        <div className="bg-[#FFFFFF] dark:bg-[#262626] rounded-2xl border border-[#E7DDD5] dark:border-[#404040] shadow-sm overflow-hidden space-y-4 p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-lg font-bold text-[#262626] dark:text-[#FAFAFA]">
                Complaint Management Roster ({totalComplaints})
              </h2>
              <p className="font-sans text-xs text-[#666666] dark:text-[#B3B3B3]">
                Authorized records within {assignedHostelNames}
              </p>
            </div>

            {isFiltered && (
              <button
                onClick={clearFilters}
                className="text-xs font-sans font-semibold text-[#EA580C] dark:text-[#FDBA74] hover:underline"
              >
                Reset All Filters
              </button>
            )}
          </div>

          {/* Multi-Faceted Filters Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 pt-2">
            {/* Search */}
            <div className="sm:col-span-2 relative">
              <Search className="w-4 h-4 text-[#666666] dark:text-[#B3B3B3] absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="text"
                placeholder="Search by ID, title, student name, roll..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] placeholder-[#666666]/60 dark:placeholder-[#B3B3B3]/60 focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
              />
            </div>

            {/* Category */}
            <div>
              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
              >
                <option value="ALL">All Categories</option>
                <option value="ELECTRICITY">Electricity</option>
                <option value="PLUMBING">Plumbing</option>
                <option value="INTERNET">Internet</option>
                <option value="ROOM_FACILITIES">Room Facilities</option>
              </select>
            </div>

            {/* Priority */}
            <div>
              <select
                value={priorityFilter}
                onChange={(e) => {
                  setPriorityFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
              >
                <option value="ALL">All Priorities</option>
                <option value="URGENT">Urgent</option>
                <option value="HIGH">High</option>
                <option value="NORMAL">Normal</option>
                <option value="LOW">Low</option>
              </select>
            </div>

            {/* Status */}
            <div>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
              >
                <option value="ALL">All Statuses</option>
                <option value="SUBMITTED">Submitted (Unassigned)</option>
                <option value="ASSIGNED">Assigned</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="RESOLVED">Resolved</option>
                <option value="CLOSED">Closed</option>
                <option value="REOPENED">Reopened</option>
                <option value="OVERDUE">Overdue</option>
              </select>
            </div>

            {/* Technician */}
            <div>
              <select
                value={technicianFilter}
                onChange={(e) => {
                  setTechnicianFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
              >
                <option value="ALL">All Technicians</option>
                <option value="UNASSIGNED">Unassigned Only</option>
                {technicians.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName} ({t.specialization})
                  </option>
                ))}
              </select>
            </div>

            {/* Floor */}
            <div>
              <select
                value={floorFilter}
                onChange={(e) => {
                  setFloorFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
              >
                <option value="ALL">All Floors</option>
                <option value="Ground Floor">Ground Floor</option>
                <option value="1st Floor">1st Floor</option>
                <option value="2nd Floor">2nd Floor</option>
                <option value="3rd Floor">3rd Floor</option>
                <option value="4th Floor">4th Floor</option>
              </select>
            </div>

            {/* Start Date */}
            <div>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
              />
            </div>

            {/* End Date */}
            <div>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
              />
            </div>
          </div>

          {/* Action Feedback Banner */}
          {actionMessage && (
            <div
              className={`p-3 rounded-xl text-xs sm:text-sm font-sans font-semibold flex items-center gap-2 transition-all ${
                actionMessage.type === "success"
                  ? "bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200"
                  : "bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200"
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{actionMessage.text}</span>
            </div>
          )}

          {/* Table */}
          <div className="overflow-x-auto">
            {complaints.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="No Complaints Found"
                description={
                  isFiltered
                    ? "No complaint records match your current filter criteria."
                    : "There are currently no maintenance complaints logged in your assigned hostel residence."
                }
                action={
                  isFiltered ? (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="px-3.5 py-1.5 rounded-xl text-xs font-sans font-semibold bg-[#FFF1E6] dark:bg-[#171717] text-[#EA580C] dark:text-[#FDBA74] border border-[#EA580C] dark:border-[#F97316] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] transition-all"
                    >
                      Clear Filter Parameters
                    </button>
                  ) : null
                }
              />
            ) : (
              <table className="w-full text-left text-sm font-sans">
                <thead>
                  <tr className="border-b border-[#E7DDD5] dark:border-[#404040] text-[#666666] dark:text-[#B3B3B3]">
                    <th className="py-3.5 px-3 font-semibold text-xs uppercase tracking-wider">Complaint ID & Title</th>
                    <th className="py-3.5 px-3 font-semibold text-xs uppercase tracking-wider">Student & Roll</th>
                    <th className="py-3.5 px-3 font-semibold text-xs uppercase tracking-wider">Location</th>
                    <th className="py-3.5 px-3 font-semibold text-xs uppercase tracking-wider">Category & Priority</th>
                    <th className="py-3.5 px-3 font-semibold text-xs uppercase tracking-wider">Status</th>
                    <th className="py-3.5 px-3 font-semibold text-xs uppercase tracking-wider">Technician</th>
                    <th className="py-3.5 px-3 font-semibold text-xs uppercase tracking-wider">Expected Resolution</th>
                    <th className="py-3.5 px-3 font-semibold text-xs uppercase tracking-wider text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7DDD5] dark:divide-[#404040]">
                  {complaints.map((c) => {
                    const s = getStatusDetails(c.status);
                    const cat = getCategoryDetails(c.category);
                    const urg = getUrgencyDetails(c.urgency);
                    const rem = getRemainingTime(c.expectedResolutionDate, c.status);

                    return (
                      <tr
                        key={c.id}
                        className="hover:bg-[#FFF7F0]/60 dark:hover:bg-[#171717]/40 transition-colors"
                      >
                        <td className="py-3.5 px-3 max-w-xs">
                          <div className="font-mono font-bold text-xs sm:text-sm text-[#EA580C] dark:text-[#F97316]">
                            {c.complaintNumber}
                          </div>
                          <div className="font-heading font-bold text-sm sm:text-base text-[#262626] dark:text-[#FAFAFA] mt-0.5 line-clamp-2">
                            {c.title}
                          </div>
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="font-heading font-semibold text-sm sm:text-base text-[#262626] dark:text-[#FAFAFA]">
                            {c.student?.fullName || "Student"}
                          </div>
                          <div className="text-xs font-mono font-medium text-[#666666] dark:text-[#B3B3B3] mt-0.5">
                            {c.student?.studentProfile?.rollNumber || "—"}
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-[#262626] dark:text-[#FAFAFA]">
                          <div className="text-xs sm:text-sm font-medium text-[#666666] dark:text-[#B3B3B3]">{c.floorSnapshot}</div>
                          <div className="font-heading font-bold text-sm sm:text-base text-[#262626] dark:text-[#FAFAFA] mt-0.5">
                            {c.roomSnapshot ? `Room ${c.roomSnapshot}` : c.sharedAreaDetails}
                          </div>
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="text-xs sm:text-sm font-medium text-[#262626] dark:text-[#FAFAFA]">
                            {cat.label}
                          </div>
                          <span className={`inline-block px-2 py-0.5 rounded text-xs font-semibold border mt-1 ${urg.colorClass}`}>
                            {urg.label}
                          </span>
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="relative inline-block">
                            <select
                              value={c.status}
                              disabled={updatingComplaintId === c.id}
                              onChange={(e) => handleStatusChange(c.id, e.target.value)}
                              className={`cursor-pointer appearance-none pl-3 pr-7 py-1.5 rounded-xl text-xs sm:text-sm font-semibold border transition-all ${s.colorClass} focus:outline-none focus:ring-1 focus:ring-[#EA580C] dark:focus:ring-[#F97316] disabled:opacity-50`}
                              title="Click to change complaint status directly"
                            >
                              <option value="SUBMITTED" className="bg-[#FFFFFF] dark:bg-[#262626] text-[#262626] dark:text-[#FAFAFA]">
                                Submitted
                              </option>
                              <option value="ASSIGNED" className="bg-[#FFFFFF] dark:bg-[#262626] text-[#262626] dark:text-[#FAFAFA]">
                                Assigned
                              </option>
                              <option value="IN_PROGRESS" className="bg-[#FFFFFF] dark:bg-[#262626] text-[#262626] dark:text-[#FAFAFA]">
                                In Progress
                              </option>
                              <option value="RESOLVED" className="bg-[#FFFFFF] dark:bg-[#262626] text-[#262626] dark:text-[#FAFAFA]">
                                Resolved
                              </option>
                              <option value="CLOSED" className="bg-[#FFFFFF] dark:bg-[#262626] text-[#262626] dark:text-[#FAFAFA]">
                                Closed
                              </option>
                              <option value="REOPENED" className="bg-[#FFFFFF] dark:bg-[#262626] text-[#262626] dark:text-[#FAFAFA]">
                                Reopened
                              </option>
                            </select>
                            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-current opacity-75">
                              ▼
                            </span>
                          </div>
                          {c.isBlocked && (
                            <span className="block mt-1 text-xs font-bold text-rose-600 dark:text-rose-400">
                              ⚠️ Blocked
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="relative inline-block min-w-[150px]">
                            <select
                              value={c.assignedTechnicianId || "UNASSIGNED"}
                              disabled={updatingComplaintId === c.id}
                              onChange={(e) => handleTechnicianSwitch(c.id, e.target.value)}
                              className="w-full cursor-pointer appearance-none pl-3 pr-7 py-1.5 rounded-xl text-xs sm:text-sm font-medium border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:outline-none focus:ring-1 focus:ring-[#EA580C] dark:focus:ring-[#F97316] disabled:opacity-50"
                              title="Assign or switch technician"
                            >
                              <option
                                value="UNASSIGNED"
                                className="bg-[#FFFFFF] dark:bg-[#262626] text-[#EA580C] dark:text-[#FDBA74] font-semibold italic"
                              >
                                -- Unassigned --
                              </option>
                              {technicians.map((t) => (
                                <option
                                  key={t.id}
                                  value={t.id}
                                  className="bg-[#FFFFFF] dark:bg-[#262626] text-[#262626] dark:text-[#FAFAFA]"
                                >
                                  {t.fullName} ({t.specialization}) {t.isAvailable ? "• Avail" : "• Leave"}
                                </option>
                              ))}
                            </select>
                            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-[#262626] dark:text-[#FAFAFA] opacity-70">
                              ▼
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-3">
                          {c.expectedResolutionDate ? (
                            <div>
                              <div className="text-xs sm:text-sm font-semibold text-[#262626] dark:text-[#FAFAFA]">
                                {formatDate(c.expectedResolutionDate)}
                              </div>
                              <div className={`text-xs font-medium mt-0.5 ${rem.isOverdue ? "text-rose-600 dark:text-rose-400 font-semibold" : "text-[#666666] dark:text-[#B3B3B3]"}`}>
                                {rem.text}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[#666666] dark:text-[#B3B3B3] italic text-xs sm:text-sm">
                              Awaiting Assessment
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-3 text-right">
                          <Link
                            href={`/student/complaints/${c.id}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFF7F0] dark:bg-[#171717] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] border border-[#E7DDD5] dark:border-[#404040] text-[#262626] dark:text-[#FAFAFA] text-xs sm:text-sm font-semibold transition-colors"
                          >
                            <Eye className="w-4 h-4 text-[#EA580C] dark:text-[#F97316]" />
                            <span>Review / Action</span>
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-3 border-t border-[#E7DDD5] dark:border-[#404040] text-xs text-[#666666] dark:text-[#B3B3B3] font-sans">
              <div>
                Page {page} of {totalPages} ({totalComplaints} complaints)
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="px-3 py-1 rounded-lg border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="px-3 py-1 rounded-lg border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Notice Publishing Modal */}
        {noticeModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="max-w-lg w-full bg-[#FFFFFF] dark:bg-[#262626] rounded-2xl p-6 sm:p-8 border border-[#E7DDD5] dark:border-[#404040] shadow-2xl space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#E7DDD5] dark:border-[#404040]">
                <h3 className="font-heading text-lg font-bold text-[#262626] dark:text-[#FAFAFA] flex items-center gap-2">
                  <Megaphone className="w-5 h-5 text-[#EA580C] dark:text-[#F97316]" />
                  <span>Publish Maintenance Notice</span>
                </h3>
                <button
                  onClick={() => setNoticeModalOpen(false)}
                  className="p-1 rounded-lg text-[#666666] dark:text-[#B3B3B3] hover:text-[#EA580C] dark:hover:text-[#F97316]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setNoticeSubmitting(true);
                  setNoticeMessage("");
                  try {
                    const res = await fetch("/api/announcements", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        title: noticeTitle,
                        content: noticeContent,
                        category: noticeCategory,
                        hostelId: noticeHostelId || null,
                      }),
                    });
                    const d = await res.json();
                    if (!res.ok) throw new Error(d.error);
                    setNoticeMessage("Notice published successfully.");
                    setTimeout(() => {
                      setNoticeModalOpen(false);
                      router.refresh();
                    }, 800);
                  } catch (err: any) {
                    setNoticeMessage(err.message || "Failed to publish notice.");
                  } finally {
                    setNoticeSubmitting(false);
                  }
                }}
                className="space-y-4"
              >
                {noticeMessage && (
                  <div className="p-3 rounded-xl bg-[#FFF1E6] dark:bg-[#42210F]/60 border border-[#FDBA74] dark:border-[#F97316] text-xs font-sans text-[#262626] dark:text-[#FAFAFA]">
                    {noticeMessage}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-sans font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                    Notice Headline *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Overhead Water Tank Cleaning & Supply Interruption"
                    value={noticeTitle}
                    onChange={(e) => setNoticeTitle(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-sans font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                      Category
                    </label>
                    <select
                      value={noticeCategory}
                      onChange={(e) => setNoticeCategory(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                    >
                      <option value="MAINTENANCE">General Maintenance</option>
                      <option value="WATER_SUPPLY">Water Supply</option>
                      <option value="ELECTRICITY">Electricity & Grid</option>
                      <option value="INTERNET">Internet & WiFi</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-sans font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                      Target Hostel
                    </label>
                    <select
                      value={noticeHostelId}
                      onChange={(e) => setNoticeHostelId(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                    >
                      <option value="">Campus-Wide (All Hostels)</option>
                      {currentUser?.wardenAssignments?.map((a: any) => (
                        <option key={a.hostelId} value={a.hostelId}>
                          {a.hostelName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-sans font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                    Detailed Notice Content *
                  </label>
                  <textarea
                    rows={4}
                    required
                    placeholder="Specify affected dates, times, floors, and instructions for residents..."
                    value={noticeContent}
                    onChange={(e) => setNoticeContent(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2 font-sans">
                  <button
                    type="button"
                    onClick={() => setNoticeModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-[#666666] dark:text-[#B3B3B3] hover:bg-[#FFF7F0] dark:hover:bg-[#171717]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={noticeSubmitting}
                    className="px-5 py-2 rounded-xl text-xs font-semibold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-90 disabled:opacity-50"
                  >
                    {noticeSubmitting ? "Publishing..." : "Publish Notice"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Mandatory First-Time Login Password Change Modal */}
        {changePasswordModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-[#FFFFFF] dark:bg-[#262626] rounded-2xl p-6 sm:p-8 border border-[#E7DDD5] dark:border-[#404040] shadow-2xl space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[#E7DDD5] dark:border-[#404040]">
                <ShieldCheck className="w-5 h-5 text-[#EA580C] dark:text-[#F97316]" />
                <h3 className="font-heading text-lg font-bold text-[#262626] dark:text-[#FAFAFA]">
                  Security Update: Set New Password
                </h3>
              </div>

              <p className="font-sans text-xs text-[#666666] dark:text-[#B3B3B3]">
                Your authority account was provisioned with a temporary password. To protect hostel records and student data, please set your new private password before proceeding.
              </p>

              {pwdError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200 text-xs">
                  {pwdError}
                </div>
              )}

              {pwdSuccess && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200 text-xs">
                  {pwdSuccess}
                </div>
              )}

              <form onSubmit={handleMandatoryPasswordChange} className="space-y-3.5 font-sans">
                <div>
                  <label className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                    Current / Temporary Password *
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="Enter the initial temporary password"
                    value={currentPwdInput}
                    onChange={(e) => setCurrentPwdInput(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                    New Secure Password (minimum 8 characters) *
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="Enter your new secure password"
                    value={newPwdInput}
                    onChange={(e) => setNewPwdInput(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                    Confirm New Password *
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="Re-type new password"
                    value={confirmPwdInput}
                    onChange={(e) => setConfirmPwdInput(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                  />
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={pwdSubmitting}
                    className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-90 disabled:opacity-50 transition-all shadow-sm"
                  >
                    {pwdSubmitting ? "Updating Password..." : "Save Password & Enter Workspace"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
