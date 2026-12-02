"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  PlusCircle,
  Search,
  Filter,
  Clock,
  Building,
  CheckCircle2,
  AlertTriangle,
  Eye,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Wrench,
  Hash,
  DoorClosed,
  User as UserIcon,
  Layers,
  Check,
  RefreshCw,
} from "lucide-react";
import { getStatusDetails, getCategoryDetails, getUrgencyDetails, formatDate } from "@/lib/utils";
import { AnnouncementsBanner } from "@/components/AnnouncementsBanner";
import { AnimatedCounter } from "@/components/AnimatedCounter";
import { EmptyState } from "@/components/EmptyState";
import { ComplaintSummaryCounts, SessionUser } from "@/types";

function StudentDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [complaints, setComplaints] = useState<any[]>([]);
  const [summary, setSummary] = useState<ComplaintSummaryCounts>({
    total: 0,
    submitted: 0,
    assigned: 0,
    inProgress: 0,
    resolved: 0,
    closed: 0,
    reopened: 0,
    awaitingVerification: 0,
    overdue: 0,
  });

  // Filter and pagination states
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [urgencyFilter, setUrgencyFilter] = useState("ALL");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalFiltered, setTotalFiltered] = useState(0);

  // Fetch complaints
  const fetchComplaints = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (category !== "ALL") params.set("category", category);
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (urgencyFilter !== "ALL") params.set("urgency", urgencyFilter);
      params.set("sort", sort);
      params.set("page", page.toString());
      params.set("limit", "8");

      const res = await fetch(`/api/complaints?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setComplaints(data.complaints || []);
        setSummary(data.summary || summary);
        setTotalPages(data.pagination?.totalPages || 1);
        setTotalFiltered(data.pagination?.totalCount || 0);
      }
    } catch (err) {
      console.error("Failed to load complaints:", err);
    } finally {
      setLoading(false);
    }
  }, [search, category, statusFilter, urgencyFilter, sort, page]);

  // Load user profile
  useEffect(() => {
    async function loadUser() {
      try {
        const res = await fetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          if (data.authenticated && data.user) {
            setUser(data.user);
          }
        }
      } catch (err) {
        console.error("Failed to load user profile:", err);
      }
    }
    loadUser();
  }, []);

  useEffect(() => {
    fetchComplaints();
  }, [fetchComplaints]);

  const handleSummaryCardClick = (statusKey: string) => {
    setPage(1);
    if (statusFilter === statusKey && statusKey !== "ALL") {
      setStatusFilter("ALL");
    } else {
      setStatusFilter(statusKey);
    }
  };

  const clearFilters = () => {
    setSearch("");
    setCategory("ALL");
    setStatusFilter("ALL");
    setUrgencyFilter("ALL");
    setSort("newest");
    setPage(1);
  };

  const isFiltered =
    search.trim() !== "" ||
    category !== "ALL" ||
    statusFilter !== "ALL" ||
    urgencyFilter !== "ALL" ||
    sort !== "newest";

  // Status card visual styles
  const statusCardThemes: Record<string, { indicator: string; activeBorder: string; activeBg: string }> = {
    ALL: {
      indicator: "bg-[#EA580C] dark:bg-[#F97316]",
      activeBorder: "border-[#EA580C] dark:border-[#F97316]",
      activeBg: "bg-[#FFEDD5] dark:bg-[#42210F]",
    },
    SUBMITTED: {
      indicator: "bg-blue-500",
      activeBorder: "border-blue-500",
      activeBg: "bg-blue-50 dark:bg-blue-950/50",
    },
    ASSIGNED: {
      indicator: "bg-purple-500",
      activeBorder: "border-purple-500",
      activeBg: "bg-purple-50 dark:bg-purple-950/50",
    },
    IN_PROGRESS: {
      indicator: "bg-amber-500",
      activeBorder: "border-amber-500",
      activeBg: "bg-amber-50 dark:bg-amber-950/50",
    },
    RESOLVED: {
      indicator: "bg-emerald-500",
      activeBorder: "border-emerald-500",
      activeBg: "bg-emerald-50 dark:bg-emerald-950/50",
    },
    CLOSED: {
      indicator: "bg-slate-500",
      activeBorder: "border-slate-500",
      activeBg: "bg-slate-100 dark:bg-slate-900/60",
    },
    REOPENED: {
      indicator: "bg-rose-500",
      activeBorder: "border-rose-500",
      activeBg: "bg-rose-50 dark:bg-rose-950/50",
    },
  };

  return (
    <div className="space-y-6">
      {/* 1. Compact Campus & Hostel Announcements */}
      <AnnouncementsBanner hostelId={user?.studentProfile?.hostelId} />

      {/* 2. Welcome Section with Student Information & Register Action */}
      <div className="bg-[#FFFFFF] dark:bg-[#262626] p-5 sm:p-6 rounded-2xl border border-[#E7DDD5] dark:border-[#404040] shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-5 transition-all">
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-[#262626] dark:text-[#FAFAFA]">
              Welcome back, {user ? user.fullName.split(" ")[0] : "Student"}!
            </h1>
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FFEDD5] dark:bg-[#42210F] text-[#9A3412] dark:text-[#FDBA74] border border-[#FDBA74] dark:border-[#F97316]/40">
              Student Portal
            </span>
          </div>

          {/* Structured Student Details Chips */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {/* Roll Number */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#FFF7F0] dark:bg-[#171717] border border-[#E7DDD5] dark:border-[#404040] text-[#262626] dark:text-[#FAFAFA]">
              <Hash className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
              <span className="text-[#666666] dark:text-[#B3B3B3]">Roll:</span>
              <span className="font-mono font-bold text-[#EA580C] dark:text-[#FDBA74]">
                {user?.studentProfile?.rollNumber || "—"}
              </span>
            </div>

            {/* Hostel Residence */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#FFF7F0] dark:bg-[#171717] border border-[#E7DDD5] dark:border-[#404040] text-[#262626] dark:text-[#FAFAFA]">
              <Building className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
              <span className="text-[#666666] dark:text-[#B3B3B3]">Hostel:</span>
              <span className="font-semibold text-[#262626] dark:text-[#FAFAFA]">
                {user?.studentProfile?.hostelName || "Boys Hostel"}
              </span>
            </div>

            {/* Floor & Room */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#FFF7F0] dark:bg-[#171717] border border-[#E7DDD5] dark:border-[#404040] text-[#262626] dark:text-[#FAFAFA]">
              <DoorClosed className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
              <span className="text-[#666666] dark:text-[#B3B3B3]">Room:</span>
              <span className="font-mono font-semibold text-[#262626] dark:text-[#FAFAFA]">
                {user?.studentProfile?.roomNumber
                  ? `Room ${user.studentProfile.roomNumber}`
                  : "Assigned"}
                {user?.studentProfile?.floorNumber ? ` (${user.studentProfile.floorNumber})` : ""}
              </span>
            </div>
          </div>
        </div>

        {/* Primary Action Button */}
        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/student/complaints/new"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] font-heading font-semibold text-sm shadow-md hover:opacity-90 transition-all interactive-btn shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Register Complaint</span>
          </Link>
        </div>
      </div>

      {/* Verification Notice Prompt (When Repairs Ready) */}
      {summary.awaitingVerification > 0 && (
        <div className="neon-border-card p-4 rounded-2xl bg-[#FFF1E6] dark:bg-[#42210F]/60 border border-[#FDBA74] dark:border-[#F97316]/60 text-[#262626] dark:text-[#FAFAFA] flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in-up">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <p className="font-heading text-sm font-bold text-[#262626] dark:text-[#FAFAFA]">
                {summary.awaitingVerification} Repair{summary.awaitingVerification > 1 ? "s" : ""} Awaiting Your Verification
              </p>
              <p className="font-sans text-xs text-[#666666] dark:text-[#B3B3B3]">
                Technicians have completed work. Please inspect your room and confirm resolution or request reopening.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleSummaryCardClick("RESOLVED")}
            className="px-4 py-2 text-xs font-heading font-semibold rounded-xl bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-90 shrink-0 interactive-btn"
          >
            Review Repairs →
          </button>
        </div>
      )}

      {/* 3. Complaint Statistics Overview (7 Categories with Rotating Neon Borders) */}
      <div>
        <div className="flex items-center justify-between mb-2.5 px-1">
          <h2 className="font-heading text-xs font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3]">
            Complaint Overview (Click card to filter)
          </h2>
          {statusFilter !== "ALL" && (
            <button
              onClick={() => setStatusFilter("ALL")}
              className="text-xs font-sans font-semibold text-[#EA580C] dark:text-[#FDBA74] hover:underline flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Reset filter</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {[
            { key: "ALL", label: "Total", count: summary.total },
            { key: "SUBMITTED", label: "Submitted", count: summary.submitted },
            { key: "ASSIGNED", label: "Assigned", count: summary.assigned },
            { key: "IN_PROGRESS", label: "In Progress", count: summary.inProgress },
            { key: "RESOLVED", label: "Resolved", count: summary.resolved },
            { key: "CLOSED", label: "Closed", count: summary.closed },
            { key: "REOPENED", label: "Reopened", count: summary.reopened },
          ].map((item, idx) => {
            const isActive = statusFilter === item.key;
            const theme = statusCardThemes[item.key] || statusCardThemes.ALL;
            const staggerClass = `stagger-${(idx % 5) + 1}`;

            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSummaryCardClick(item.key)}
                className={`neon-border-card neon-border-card-xl p-3.5 sm:p-4 text-left transition-all animate-fade-in-up ${staggerClass} ${
                  isActive
                    ? `border-2 ${theme.activeBorder} ${theme.activeBg} shadow-sm`
                    : "bg-[#FFFFFF] dark:bg-[#262626] border-[#E7DDD5] dark:border-[#404040]"
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-sans font-semibold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3]">
                  <span className="flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${theme.indicator}`} />
                    <span>{item.label}</span>
                  </span>
                  {isActive && (
                    <span className="text-[9px] px-1.5 py-0.2 rounded bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] font-bold">
                      Active
                    </span>
                  )}
                </div>

                <div className="font-heading text-2xl font-bold mt-1.5 text-[#262626] dark:text-[#FAFAFA]">
                  <AnimatedCounter value={item.count} />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Compact Search and Filter Controls */}
      <div className="bg-[#FFFFFF] dark:bg-[#262626] p-4 rounded-2xl border border-[#E7DDD5] dark:border-[#404040] space-y-3 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {/* Search Box */}
          <div className="md:col-span-2 relative">
            <Search className="w-4 h-4 text-[#666666] dark:text-[#B3B3B3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by ID (e.g. HC-2026-0001) or problem title..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] placeholder-[#888888] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none transition-colors"
            />
          </div>

          {/* Category Filter */}
          <div>
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              aria-label="Filter complaints by category"
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none transition-colors"
            >
              <option value="ALL">All Categories</option>
              <option value="ELECTRICITY">Electricity</option>
              <option value="PLUMBING">Plumbing</option>
              <option value="INTERNET">Internet Connectivity</option>
              <option value="ROOM_FACILITIES">Room Facilities</option>
            </select>
          </div>

          {/* Urgency Filter */}
          <div>
            <select
              value={urgencyFilter}
              onChange={(e) => {
                setUrgencyFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter complaints by urgency"
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none transition-colors"
            >
              <option value="ALL">All Urgencies</option>
              <option value="URGENT">Urgent Priority</option>
              <option value="HIGH">High Priority</option>
              <option value="NORMAL">Normal Priority</option>
              <option value="LOW">Low Priority</option>
            </select>
          </div>
        </div>

        {/* Sorting & Result Counts Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-[#E7DDD5] dark:border-[#404040] text-xs font-sans">
          <div className="flex items-center gap-2">
            <span className="font-medium text-[#666666] dark:text-[#B3B3B3]">Sort by:</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort complaints"
              className="px-2.5 py-1 rounded-lg border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="expected_date">Target Resolution Date</option>
            </select>
          </div>

          <div className="flex items-center gap-3">
            {isFiltered && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs text-[#EA580C] dark:text-[#FDBA74] hover:underline font-semibold"
              >
                Clear all filters
              </button>
            )}
            <span className="text-xs text-[#666666] dark:text-[#B3B3B3]">
              Showing <strong className="text-[#262626] dark:text-[#FAFAFA]">{complaints.length}</strong> of{" "}
              <strong className="text-[#262626] dark:text-[#FAFAFA]">{totalFiltered}</strong> complaints
            </span>
          </div>
        </div>
      </div>

      {/* 5. Organized Complaint List */}
      <div className="bg-[#FFFFFF] dark:bg-[#262626] rounded-2xl border border-[#E7DDD5] dark:border-[#404040] shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-8 h-8 border-3 border-[#EA580C] dark:border-[#F97316] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm font-sans text-[#666666] dark:text-[#B3B3B3]">Loading your complaints...</p>
          </div>
        ) : complaints.length === 0 ? (
          isFiltered ? (
            <EmptyState
              icon={Search}
              title="No complaints match your filters"
              description="Try adjusting your search query, category, or status selection."
              action={
                <button
                  type="button"
                  onClick={clearFilters}
                  className="px-4 py-2 rounded-xl text-xs font-heading font-semibold bg-[#FFF1E6] dark:bg-[#171717] border border-[#EA580C] dark:border-[#F97316] text-[#EA580C] dark:text-[#FDBA74] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] transition-all interactive-btn"
                >
                  Clear Filter Criteria
                </button>
              }
            />
          ) : (
            <EmptyState
              icon={Wrench}
              title="No Maintenance Problems Reported"
              description="You haven't filed any hostel complaints yet. Notice an electrical issue, plumbing leak, or Wi-Fi breakdown? File a ticket to get it resolved quickly."
              action={
                <Link
                  href="/student/complaints/new"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] font-heading font-semibold text-sm shadow-sm interactive-btn"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Register Your First Complaint</span>
                </Link>
              }
            />
          )
        ) : (
          <div className="divide-y divide-[#E7DDD5] dark:divide-[#404040]">
            {complaints.map((c) => {
              const status = getStatusDetails(c.status);
              const cat = getCategoryDetails(c.category);
              const urg = getUrgencyDetails(c.urgency);

              return (
                <div
                  key={c.id}
                  className="p-4 sm:p-5 hover:bg-[#FFF7F0]/60 dark:hover:bg-[#171717]/40 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-2 flex-1 min-w-0">
                    {/* Header Badges Line: ID, Category, Urgency, Status */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-xs text-[#262626] dark:text-[#FAFAFA] bg-[#FFF7F0] dark:bg-[#171717] border border-[#E7DDD5] dark:border-[#404040] px-2.5 py-0.5 rounded-md">
                        {c.complaintNumber}
                      </span>

                      {/* Status Badge */}
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${status.colorClass}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${status.dotClass}`} />
                        <span>{status.label}</span>
                      </span>

                      {/* Urgency Badge */}
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${urg.colorClass}`}
                      >
                        {urg.label}
                      </span>

                      {/* Category Label */}
                      <span className="text-xs font-medium text-[#666666] dark:text-[#B3B3B3]">
                        {cat.label}
                      </span>

                      {/* Overdue Alert */}
                      {c.isOverdue && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                          <AlertTriangle className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                          <span>Overdue</span>
                        </span>
                      )}

                      {/* Awaiting verification */}
                      {c.isAwaitingVerification && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                          <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          <span>Verify Repair</span>
                        </span>
                      )}
                    </div>

                    {/* Complaint Title */}
                    <h3 className="font-heading font-bold text-[#262626] dark:text-[#FAFAFA] text-base truncate">
                      {c.title}
                    </h3>

                    {/* Description preview */}
                    <p className="font-sans text-xs sm:text-sm text-[#666666] dark:text-[#B3B3B3] line-clamp-1 leading-relaxed">
                      {c.description}
                    </p>

                    {/* Meta: Location & Timestamps */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#666666] dark:text-[#B3B3B3] pt-0.5">
                      <span className="flex items-center gap-1">
                        <Building className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
                        <span>
                          {c.hostelNameSnapshot}, {c.floorSnapshot}
                          {c.roomSnapshot ? ` • Room ${c.roomSnapshot}` : ""}
                          {c.sharedAreaDetails ? ` (${c.sharedAreaDetails})` : ""}
                        </span>
                      </span>

                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
                        <span>Submitted: {formatDate(c.createdAt)}</span>
                      </span>

                      {c.expectedResolutionDate && (
                        <span className="flex items-center gap-1 font-semibold text-[#262626] dark:text-[#FAFAFA]">
                          <span>ETA: {formatDate(c.expectedResolutionDate)}</span>
                        </span>
                      )}

                      {c.attachments?.length > 0 && (
                        <span className="text-[#EA580C] dark:text-[#FDBA74] font-medium">
                          📎 {c.attachments.length} file{c.attachments.length > 1 ? "s" : ""}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* View Details Action Link */}
                  <div className="shrink-0 flex items-center">
                    <Link
                      href={`/student/complaints/${c.id}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-heading font-semibold rounded-xl bg-[#FFF7F0] dark:bg-[#171717] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] text-[#262626] dark:text-[#FAFAFA] border border-[#E7DDD5] dark:border-[#404040] hover:border-[#EA580C] dark:hover:border-[#F97316] transition-all interactive-btn"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
                      <span>View Details</span>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-[#E7DDD5] dark:border-[#404040] flex items-center justify-between text-xs text-[#666666] dark:text-[#B3B3B3]">
            <div>
              Page {page} of {totalPages}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage(page - 1)}
                disabled={page <= 1}
                aria-label="Previous complaints page"
                className="p-1.5 rounded-lg border border-[#E7DDD5] dark:border-[#404040] disabled:opacity-40 hover:bg-[#FFF7F0] dark:hover:bg-[#171717] text-[#262626] dark:text-[#FAFAFA]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setPage(page + 1)}
                disabled={page >= totalPages}
                aria-label="Next complaints page"
                className="p-1.5 rounded-lg border border-[#E7DDD5] dark:border-[#404040] disabled:opacity-40 hover:bg-[#FFF7F0] dark:hover:bg-[#171717] text-[#262626] dark:text-[#FAFAFA]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function StudentDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center">
          <div className="w-8 h-8 border-4 border-[#EA580C] dark:border-[#F97316] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-heading font-semibold text-[#262626] dark:text-[#FAFAFA]">
            Loading Student Dashboard...
          </p>
        </div>
      }
    >
      <StudentDashboardContent />
    </Suspense>
  );
}
