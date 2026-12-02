"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ThemeToggle } from "@/components/ThemeProvider";
import { NotificationBell } from "@/components/NotificationBell";
import {
  MessageSquareQuote,
  Star,
  CheckCircle2,
  Clock,
  Calendar,
  Building,
  User,
  ArrowLeft,
  Send,
  Filter,
  ShieldCheck,
  Search,
  MessageSquare,
  X,
} from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { FeedbackItem, SessionUser } from "@/types";

export default function WardenFeedbackPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);

  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [ratingFilter, setRatingFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [hostelFilter, setHostelFilter] = useState<string>("ALL");
  const [dateFilter, setDateFilter] = useState<string>("ALL");

  // Respond Modal
  const [selectedFeedback, setSelectedFeedback] = useState<FeedbackItem | null>(null);
  const [responseText, setResponseText] = useState("");
  const [responding, setResponding] = useState(false);
  const [respondError, setRespondError] = useState<string | null>(null);
  const [respondSuccess, setRespondSuccess] = useState<string | null>(null);

  useEffect(() => {
    async function checkAuth() {
      try {
        const res = await fetch("/api/auth/me");
        if (!res.ok) {
          router.push("/staff-login?redirect=/warden/feedback");
          return;
        }
        const data = await res.json();
        if (data.authenticated && data.user) {
          if (data.user.role !== "WARDEN" && data.user.role !== "ADMIN") {
            router.push("/staff-login");
            return;
          }
          setCurrentUser(data.user);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoadingUser(false);
      }
    }
    checkAuth();
  }, [router]);

  const fetchFeedbacks = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (typeFilter !== "ALL") params.append("type", typeFilter);
      if (ratingFilter !== "ALL") params.append("rating", ratingFilter);
      if (statusFilter !== "ALL") params.append("status", statusFilter);
      if (hostelFilter !== "ALL") params.append("hostelId", hostelFilter);
      if (dateFilter !== "ALL") params.append("date", dateFilter);

      const res = await fetch(`/api/feedback?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setFeedbacks(data.feedbacks || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [typeFilter, ratingFilter, statusFilter, hostelFilter, dateFilter]);

  useEffect(() => {
    if (currentUser) {
      fetchFeedbacks();
    }
  }, [currentUser, fetchFeedbacks]);

  const openRespondModal = (item: FeedbackItem) => {
    setSelectedFeedback(item);
    setResponseText(item.authorityResponse || "");
    setRespondError(null);
    setRespondSuccess(null);
  };

  const handleRespond = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFeedback) return;
    if (!responseText.trim()) {
      setRespondError("Response text cannot be empty.");
      return;
    }

    setResponding(true);
    setRespondError(null);

    try {
      const res = await fetch(`/api/feedback/${selectedFeedback.id}/respond`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          response: responseText.trim(),
          markReviewed: true,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit response.");
      }

      setRespondSuccess("Response posted and student notified!");
      setTimeout(() => {
        setSelectedFeedback(null);
        fetchFeedbacks();
      }, 700);
    } catch (err: any) {
      setRespondError(err.message || "Failed to submit response.");
    } finally {
      setResponding(false);
    }
  };

  if (loadingUser) {
    return (
      <div className="min-h-screen bg-[#FFF7F0] dark:bg-[#171717] flex items-center justify-center text-sm font-semibold text-[#262626] dark:text-[#FAFAFA]">
        Authenticating hostel authority...
      </div>
    );
  }

  const assignedHostels = currentUser?.wardenAssignments || [];

  return (
    <div className="min-h-screen bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] font-sans">
      {/* Top Header */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#101010]/95 backdrop-blur border-b border-[#E7DDD5] dark:border-[#404040] px-4 sm:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/warden/dashboard"
            className="p-2 rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] transition-colors"
            title="Back to Complaints Dashboard"
          >
            <ArrowLeft className="w-4 h-4 text-[#EA580C] dark:text-[#F97316]" />
          </Link>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#EA580C] dark:bg-[#F97316] flex items-center justify-center text-white dark:text-[#171717] font-bold shadow-sm">
              <MessageSquareQuote className="w-4 h-4" />
            </div>
            <span className="font-heading font-bold text-base text-[#262626] dark:text-[#FAFAFA]">Student Feedback</span>
          </div>
        </div>

        {/* Portal Nav Links */}
        <div className="flex items-center gap-2 sm:gap-4">
          <Link
            href="/warden/dashboard"
            className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] transition-colors"
          >
            Complaints
          </Link>
          <Link
            href="/warden/roster"
            className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] transition-colors"
          >
            Management Roster
          </Link>
          <NotificationBell />
          <ThemeToggle />
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Banner Card */}
        <div className="bg-white dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] p-6 rounded-2xl shadow-sm">
          <h1 className="font-heading text-2xl font-bold flex items-center gap-2.5 text-[#262626] dark:text-[#FAFAFA]">
            <span className="p-2 rounded-xl bg-[#FFF1E6] dark:bg-[#42210F] text-[#EA580C] dark:text-[#F97316]">
              <MessageSquareQuote className="w-5 h-5" />
            </span>
            Student Feedback & Repair Reviews
          </h1>
          <p className="text-xs sm:text-sm text-[#666666] dark:text-[#B3B3B3] mt-1.5">
            Review repair ratings, general suggestions, and maintenance feedback submitted by students across your assigned hostels. Post responses that notify students directly.
          </p>
        </div>

        {/* Filter Controls */}
        <div className="bg-white dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] p-4 rounded-2xl shadow-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
            {/* Type */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] mb-1">
                Type
              </label>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="w-full py-2 px-3 text-xs sm:text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
              >
                <option value="ALL">All Types</option>
                <option value="COMPLAINT">Complaint Feedback</option>
                <option value="GENERAL">General Feedback</option>
              </select>
            </div>

            {/* Rating */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] mb-1">
                Rating
              </label>
              <select
                value={ratingFilter}
                onChange={(e) => setRatingFilter(e.target.value)}
                className="w-full py-2 px-3 text-xs sm:text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
              >
                <option value="ALL">All Ratings</option>
                <option value="5">5 Stars</option>
                <option value="4">4 Stars</option>
                <option value="3">3 Stars</option>
                <option value="2">2 Stars</option>
                <option value="1">1 Star</option>
              </select>
            </div>

            {/* Status */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] mb-1">
                Status
              </label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full py-2 px-3 text-xs sm:text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">Pending Review</option>
                <option value="REVIEWED">Reviewed</option>
              </select>
            </div>

            {/* Hostel */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] mb-1">
                Hostel
              </label>
              <select
                value={hostelFilter}
                onChange={(e) => setHostelFilter(e.target.value)}
                className="w-full py-2 px-3 text-xs sm:text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
              >
                <option value="ALL">All Assigned Hostels</option>
                {assignedHostels.map((h) => (
                  <option key={h.hostelId} value={h.hostelId}>
                    {h.hostelName}
                  </option>
                ))}
              </select>
            </div>

            {/* Date */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] mb-1">
                Date Range
              </label>
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="w-full py-2 px-3 text-xs sm:text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
              >
                <option value="ALL">All Time</option>
                <option value="today">Today</option>
                <option value="week">Past 7 Days</option>
                <option value="month">Past 30 Days</option>
              </select>
            </div>
          </div>
        </div>

        {/* Feedback List */}
        {loading ? (
          <div className="p-12 text-center text-sm text-[#666666] dark:text-[#B3B3B3]">
            Loading student feedback...
          </div>
        ) : feedbacks.length === 0 ? (
          <EmptyState
            icon={MessageSquareQuote}
            title="No Student Feedback Matching Criteria"
            description="No feedback records were found for the chosen filters. Try widening your criteria to see all submissions."
          />
        ) : (
          <div className="space-y-4">
            {feedbacks.map((item) => (
              <div
                key={item.id}
                className="bg-white dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] rounded-2xl p-5 shadow-sm space-y-3.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E7DDD5] dark:border-[#404040] pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full border border-[#EA580C] dark:border-[#F97316] text-[#EA580C] dark:text-[#FDBA74] bg-[#FFF1E6] dark:bg-[#42210F]">
                      {item.feedbackType === "COMPLAINT"
                        ? `Complaint ${item.complaint?.complaintNumber || ""}`
                        : `General: ${(item.category || "").replace(/_/g, " ")}`}
                    </span>

                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                        item.status === "REVIEWED"
                          ? "border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                          : "border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300"
                      }`}
                    >
                      {item.status === "REVIEWED" ? "Reviewed" : "Pending Review"}
                    </span>

                    <span className="text-xs text-[#666666] dark:text-[#B3B3B3]">
                      {item.hostel?.name || "Hostel"}
                    </span>
                  </div>

                  <div className="text-xs text-[#666666] dark:text-[#B3B3B3] flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FDBA74]" />
                    <span>{new Date(item.createdAt).toLocaleString()}</span>
                  </div>
                </div>

                {/* Student Info & Rating */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs">
                    <User className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
                    <span className="font-semibold text-[#262626] dark:text-[#FAFAFA]">{item.student?.fullName || "Student"}</span>
                    {item.student?.studentProfile && (
                      <span className="text-[#666666] dark:text-[#B3B3B3]">
                        (Roll: {item.student.studentProfile.rollNumber} • Room:{" "}
                        {item.student.studentProfile.roomNumber})
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-4 h-4 ${
                            item.rating >= s
                              ? "text-[#EA580C] dark:text-[#F97316] fill-[#EA580C] dark:fill-[#F97316]"
                              : "text-[#E7DDD5] dark:text-[#404040]"
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-xs font-bold text-[#262626] dark:text-[#FAFAFA]">{item.rating}/5</span>
                  </div>
                </div>

                {/* Sub-ratings if complaint */}
                {item.feedbackType === "COMPLAINT" && (
                  <div className="text-xs text-[#666666] dark:text-[#B3B3B3] flex flex-wrap gap-4 bg-[#FFF7F0] dark:bg-[#171717] p-2.5 rounded-xl border border-[#E7DDD5] dark:border-[#404040]">
                    {item.qualityScore && <span>Repair Quality: {item.qualityScore}/5</span>}
                    {item.timelinessScore && <span>Timeliness: {item.timelinessScore}/5</span>}
                    {item.professionalismScore && (
                      <span>Staff Professionalism: {item.professionalismScore}/5</span>
                    )}
                    <span>Cycle: {item.cycleNumber}</span>
                  </div>
                )}

                {/* Student message */}
                {item.comments && (
                  <div className="text-xs text-[#262626] dark:text-[#FAFAFA] bg-[#FFF7F0] dark:bg-[#171717] p-3 rounded-xl border border-[#E7DDD5] dark:border-[#404040]">
                    <p>{item.comments}</p>
                  </div>
                )}

                {/* Authority Response if present */}
                {item.authorityResponse && (
                  <div className="p-3.5 rounded-xl border border-[#EA580C] dark:border-[#F97316] bg-[#FFF1E6] dark:bg-[#42210F] space-y-1">
                    <div className="flex items-center justify-between text-xs font-semibold text-[#262626] dark:text-[#FAFAFA]">
                      <span className="flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-[#EA580C] dark:text-[#F97316]" />
                        Authority Response ({item.authorityResponder?.fullName || "Authority"})
                      </span>
                      {item.authorityRespondedAt && (
                        <span className="text-[10px] text-[#666666] dark:text-[#B3B3B3]">
                          {new Date(item.authorityRespondedAt).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#262626] dark:text-[#FAFAFA]">{item.authorityResponse}</p>
                  </div>
                )}

                {/* Action button: Respond / Edit Response */}
                <div className="flex items-center justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => openRespondModal(item)}
                    className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-95 transition-all flex items-center gap-1.5 shadow-sm"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{item.authorityResponse ? "Edit Authority Response" : "Mark Reviewed & Respond"}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Respond Modal */}
      {selectedFeedback && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] w-full max-w-lg rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#E7DDD5] dark:border-[#404040] pb-3">
              <h2 className="font-heading font-bold text-base flex items-center gap-2 text-[#262626] dark:text-[#FAFAFA]">
                <MessageSquareQuote className="w-5 h-5 text-[#EA580C] dark:text-[#F97316]" />
                Authority Response to Student
              </h2>
              <button
                type="button"
                onClick={() => setSelectedFeedback(null)}
                className="p-1.5 rounded-lg border border-[#E7DDD5] dark:border-[#404040] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F]"
              >
                <X className="w-4 h-4 text-[#666666] dark:text-[#B3B3B3]" />
              </button>
            </div>

            {respondError && (
              <div className="p-3 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 text-xs font-semibold text-rose-700 dark:text-rose-300">
                {respondError}
              </div>
            )}

            {respondSuccess && (
              <div className="p-3 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                {respondSuccess}
              </div>
            )}

            <div className="text-xs bg-[#FFF7F0] dark:bg-[#171717] p-3 rounded-xl border border-[#E7DDD5] dark:border-[#404040] space-y-1">
              <div className="font-semibold text-[#262626] dark:text-[#FAFAFA]">
                Student: {selectedFeedback.student?.fullName} ({selectedFeedback.rating}/5 Stars)
              </div>
              {selectedFeedback.comments && (
                <div className="text-[#666666] dark:text-[#B3B3B3]">
                  &ldquo;{selectedFeedback.comments}&rdquo;
                </div>
              )}
            </div>

            <form onSubmit={handleRespond} className="space-y-4 text-xs font-sans">
              <div>
                <label className="block font-semibold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] mb-1">
                  Authority Official Response *
                </label>
                <textarea
                  rows={4}
                  required
                  value={responseText}
                  onChange={(e) => setResponseText(e.target.value)}
                  placeholder="Acknowledge the student's rating, describe actions taken, or provide institutional clarification..."
                  className="w-full p-3 rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] placeholder-[#666666] dark:placeholder-[#888888] focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedFeedback(null)}
                  className="px-4 py-2 rounded-xl font-semibold border border-[#E7DDD5] dark:border-[#404040] text-[#262626] dark:text-[#FAFAFA] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={responding}
                  className="px-5 py-2 rounded-xl font-semibold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-95 shadow-sm disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{responding ? "Sending..." : "Post Response & Notify"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
