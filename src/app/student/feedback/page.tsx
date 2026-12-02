"use client";

import React, { useState, useEffect } from "react";
import {
  Star,
  MessageSquare,
  CheckCircle2,
  Clock,
  AlertCircle,
  HelpCircle,
  Building,
  Wrench,
  Send,
  Calendar,
  MessageSquareQuote,
  ShieldCheck,
  ChevronRight,
} from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { FeedbackItem } from "@/types";

interface EligibleComplaint {
  id: string;
  complaintNumber: string;
  title: string;
  status: string;
  currentCycle: number;
  createdAt: string;
  hasFeedbackForCurrentCycle: boolean;
}

export default function StudentFeedbackPage() {
  const [activeTab, setActiveTab] = useState<"submit" | "history">("submit");
  const [feedbackType, setFeedbackType] = useState<"COMPLAINT" | "GENERAL">("COMPLAINT");

  // Eligible complaints for Option A
  const [eligibleComplaints, setEligibleComplaints] = useState<EligibleComplaint[]>([]);
  const [selectedComplaintId, setSelectedComplaintId] = useState("");
  const [loadingComplaints, setLoadingComplaints] = useState(false);

  // Form states
  const [rating, setRating] = useState<number>(5);
  const [qualityScore, setQualityScore] = useState<number>(5);
  const [timelinessScore, setTimelinessScore] = useState<number>(5);
  const [professionalismScore, setProfessionalismScore] = useState<number>(5);
  const [generalCategory, setGeneralCategory] = useState<string>("MAINTENANCE_SERVICE");
  const [comments, setComments] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // History state
  const [feedbackList, setFeedbackList] = useState<FeedbackItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Load eligible complaints
  const loadEligibleComplaints = async () => {
    setLoadingComplaints(true);
    try {
      const res = await fetch("/api/feedback?resolvedComplaints=true");
      if (res.ok) {
        const data = await res.json();
        setEligibleComplaints(data.complaints || []);
        // Pre-select first eligible complaint without feedback
        const firstUnrated = (data.complaints || []).find(
          (c: EligibleComplaint) => !c.hasFeedbackForCurrentCycle
        );
        if (firstUnrated) {
          setSelectedComplaintId(firstUnrated.id);
        } else if (data.complaints?.length > 0) {
          setSelectedComplaintId(data.complaints[0].id);
        }
      }
    } catch (e) {
      console.error("Failed to load eligible complaints", e);
    } finally {
      setLoadingComplaints(false);
    }
  };

  // Load past feedbacks
  const loadFeedbackHistory = async () => {
    setLoadingHistory(true);
    try {
      const res = await fetch("/api/feedback");
      if (res.ok) {
        const data = await res.json();
        setFeedbackList(data.feedbacks || []);
      }
    } catch (e) {
      console.error("Failed to load feedback history", e);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    loadEligibleComplaints();
    loadFeedbackHistory();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);

    try {
      const payload: any = {
        feedbackType,
        rating,
        comments,
      };

      if (feedbackType === "COMPLAINT") {
        if (!selectedComplaintId) {
          setErrorMsg("Please select a resolved or closed complaint to evaluate.");
          setSubmitting(false);
          return;
        }
        payload.complaintId = selectedComplaintId;
        payload.qualityScore = qualityScore;
        payload.timelinessScore = timelinessScore;
        payload.professionalismScore = professionalismScore;
      } else {
        if (!generalCategory) {
          setErrorMsg("Please select a category for your general feedback.");
          setSubmitting(false);
          return;
        }
        if (!comments.trim()) {
          setErrorMsg("Please provide your comments or message.");
          setSubmitting(false);
          return;
        }
        payload.category = generalCategory;
      }

      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to submit feedback.");
      }

      setSuccessMsg(data.message || "Feedback submitted successfully!");
      setComments("");
      loadEligibleComplaints();
      loadFeedbackHistory();
    } catch (err: any) {
      setErrorMsg(err.message || "An unexpected error occurred.");
    } finally {
      setSubmitting(false);
    }
  };

  const selectedComplaint = eligibleComplaints.find(
    (c) => c.id === selectedComplaintId
  );

  return (
    <div className="space-y-6 font-sans">
      {/* Page Header */}
      <div className="bg-[#FFFFFF] dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] p-6 rounded-2xl shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="font-heading text-2xl font-bold text-[#262626] dark:text-[#FAFAFA] flex items-center gap-2">
              <MessageSquareQuote className="w-6 h-6 text-[#EA580C] dark:text-[#F97316]" />
              Student Feedback Portal
            </h1>
            <p className="text-sm text-[#666666] dark:text-[#B3B3B3] mt-1">
              Provide repair reviews on your completed maintenance work or share general campus living suggestions.
            </p>
          </div>

          {/* Tab Navigation */}
          <div className="flex items-center gap-2 bg-[#FFF7F0] dark:bg-[#171717] p-1.5 rounded-xl border border-[#E7DDD5] dark:border-[#404040]">
            <button
              type="button"
              onClick={() => setActiveTab("submit")}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
                activeTab === "submit"
                  ? "bg-[#FFEDD5] dark:bg-[#42210F] text-[#262626] dark:text-[#FAFAFA] border border-[#EA580C] dark:border-[#F97316] shadow-sm"
                  : "text-[#666666] dark:text-[#B3B3B3] hover:text-[#262626] dark:hover:text-[#FAFAFA]"
              }`}
            >
              Submit Feedback
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("history");
                loadFeedbackHistory();
              }}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
                activeTab === "history"
                  ? "bg-[#FFEDD5] dark:bg-[#42210F] text-[#262626] dark:text-[#FAFAFA] border border-[#EA580C] dark:border-[#F97316] shadow-sm"
                  : "text-[#666666] dark:text-[#B3B3B3] hover:text-[#262626] dark:hover:text-[#FAFAFA]"
              }`}
            >
              My Feedback History ({feedbackList.length})
            </button>
          </div>
        </div>
      </div>

      {/* Messages */}
      {errorMsg && (
        <div className="p-4 rounded-xl border border-[#EA580C] dark:border-[#F97316] bg-[#FFEDD5] dark:bg-[#42210F] text-[#262626] dark:text-[#FAFAFA] flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-[#EA580C] dark:text-[#F97316] shrink-0" />
          <span className="text-sm font-medium">{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-xl border border-[#EA580C] dark:border-[#F97316] bg-[#FFEDD5] dark:bg-[#42210F] text-[#262626] dark:text-[#FAFAFA] flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-[#EA580C] dark:text-[#F97316] shrink-0" />
          <span className="text-sm font-medium">{successMsg}</span>
        </div>
      )}

      {/* Tab 1: Submit Feedback Form */}
      {activeTab === "submit" && (
        <div className="bg-[#FFFFFF] dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] rounded-2xl p-6 shadow-sm">
          {/* Feedback Type Toggle */}
          <div className="mb-6">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] mb-2">
              Select Feedback Mode
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setFeedbackType("COMPLAINT")}
                className={`p-4 rounded-xl border text-left transition-all ${
                  feedbackType === "COMPLAINT"
                    ? "border-2 border-[#EA580C] dark:border-[#F97316] bg-[#FFEDD5] dark:bg-[#42210F] shadow-sm"
                    : "border-[#E7DDD5] dark:border-[#404040] bg-[#FFFFFF] dark:bg-[#262626] hover:border-[rgba(73,44,37,0.35)] dark:hover:border-[rgba(250,250,250,0.35)]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Wrench className="w-5 h-5 text-[#EA580C] dark:text-[#F97316]" />
                    <span className="font-bold text-sm text-[#262626] dark:text-[#FAFAFA]">
                      Option A: Complaint Feedback
                    </span>
                  </div>
                  {feedbackType === "COMPLAINT" && (
                    <span className="text-xs font-bold px-2 py-0.5 rounded border border-[#EA580C] dark:border-[#F97316] text-[#262626] dark:text-[#FAFAFA]">
                      Selected
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#666666] dark:text-[#B3B3B3] mt-2">
                  Review resolution quality, timeliness, and technician professionalism for your resolved or closed complaints.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setFeedbackType("GENERAL")}
                className={`p-4 rounded-xl border text-left transition-all ${
                  feedbackType === "GENERAL"
                    ? "border-2 border-[#EA580C] dark:border-[#F97316] bg-[#FFEDD5] dark:bg-[#42210F] shadow-sm"
                    : "border-[#E7DDD5] dark:border-[#404040] bg-[#FFFFFF] dark:bg-[#262626] hover:border-[rgba(73,44,37,0.35)] dark:hover:border-[rgba(250,250,250,0.35)]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Building className="w-5 h-5 text-[#EA580C] dark:text-[#F97316]" />
                    <span className="font-bold text-sm text-[#262626] dark:text-[#FAFAFA]">
                      Option B: General Feedback
                    </span>
                  </div>
                  {feedbackType === "GENERAL" && (
                    <span className="text-xs font-bold px-2 py-0.5 rounded border border-[#EA580C] dark:border-[#F97316] text-[#262626] dark:text-[#FAFAFA]">
                      Selected
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#666666] dark:text-[#B3B3B3] mt-2">
                  Submit suggestions or general feedback on hostel management, maintenance service, or website experience.
                </p>
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6 font-sans">
            {/* OPTION A: Complaint Specific */}
            {feedbackType === "COMPLAINT" && (
              <div className="space-y-4 p-4 rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717]">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] mb-1">
                    Select Resolved or Closed Complaint *
                  </label>

                  {loadingComplaints ? (
                    <p className="text-xs text-[#666666] dark:text-[#B3B3B3]">
                      Loading your complaints...
                    </p>
                  ) : eligibleComplaints.length === 0 ? (
                    <div className="p-3 bg-[#FFFFFF] dark:bg-[#262626] rounded-lg border border-[#E7DDD5] dark:border-[#404040] text-xs text-[#666666] dark:text-[#B3B3B3]">
                      You currently have no resolved or closed complaints eligible for feedback. Once a technician marks your complaint resolved or you close it, it will appear here.
                    </div>
                  ) : (
                    <select
                      value={selectedComplaintId}
                      onChange={(e) => setSelectedComplaintId(e.target.value)}
                      className="w-full text-sm rounded-lg p-2.5 border border-[#E7DDD5] dark:border-[#404040] bg-[#FFFFFF] dark:bg-[#262626] text-[#262626] dark:text-[#FAFAFA]"
                    >
                      {eligibleComplaints.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.complaintNumber} — {c.title} ({c.status}
                          {c.hasFeedbackForCurrentCycle ? " • Cycle feedback already submitted" : ""})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {selectedComplaint && (
                  <div className="text-xs text-[#666666] dark:text-[#B3B3B3] flex flex-wrap gap-4 pt-1">
                    <span>
                      <strong className="text-[#262626] dark:text-[#FAFAFA]">Cycle:</strong> {selectedComplaint.currentCycle}
                    </span>
                    <span>
                      <strong className="text-[#262626] dark:text-[#FAFAFA]">Reported:</strong>{" "}
                      {new Date(selectedComplaint.createdAt).toLocaleDateString()}
                    </span>
                    <span>
                      <strong className="text-[#262626] dark:text-[#FAFAFA]">Status:</strong> {selectedComplaint.status}
                    </span>
                  </div>
                )}

                {/* Sub-scores */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                      Quality of Repair (1-5)
                    </label>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setQualityScore(num)}
                          aria-label={`Rate quality ${num} of 5`}
                          className={`w-9 h-9 rounded-lg border text-xs font-bold transition-all ${
                            qualityScore === num
                              ? "border-2 border-[#EA580C] dark:border-[#F97316] bg-[#FFEDD5] dark:bg-[#42210F] text-[#262626] dark:text-[#FAFAFA]"
                              : "border-[#E7DDD5] dark:border-[#404040] bg-[#FFFFFF] dark:bg-[#262626] text-[#666666] dark:text-[#B3B3B3]"
                          }`}
                        >
                          {num}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                      Timeliness (1-5)
                    </label>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setTimelinessScore(num)}
                          aria-label={`Rate timeliness ${num} of 5`}
                          className={`w-9 h-9 rounded-lg border text-xs font-bold transition-all ${
                            timelinessScore === num
                              ? "border-2 border-[#EA580C] dark:border-[#F97316] bg-[#FFEDD5] dark:bg-[#42210F] text-[#262626] dark:text-[#FAFAFA]"
                              : "border-[#E7DDD5] dark:border-[#404040] bg-[#FFFFFF] dark:bg-[#262626] text-[#666666] dark:text-[#B3B3B3]"
                          }`}
                        >
                          {num}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                      Staff Professionalism (1-5)
                    </label>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setProfessionalismScore(num)}
                          aria-label={`Rate professionalism ${num} of 5`}
                          className={`w-9 h-9 rounded-lg border text-xs font-bold transition-all ${
                            professionalismScore === num
                              ? "border-2 border-[#EA580C] dark:border-[#F97316] bg-[#FFEDD5] dark:bg-[#42210F] text-[#262626] dark:text-[#FAFAFA]"
                              : "border-[#E7DDD5] dark:border-[#404040] bg-[#FFFFFF] dark:bg-[#262626] text-[#666666] dark:text-[#B3B3B3]"
                          }`}
                        >
                          {num}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* OPTION B: General Feedback */}
            {feedbackType === "GENERAL" && (
              <div className="space-y-4 p-4 rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717]">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] mb-1">
                    Feedback Category *
                  </label>
                  <select
                    value={generalCategory}
                    onChange={(e) => setGeneralCategory(e.target.value)}
                    className="w-full text-sm rounded-lg p-2.5 border border-[#E7DDD5] dark:border-[#404040] bg-[#FFFFFF] dark:bg-[#262626] text-[#262626] dark:text-[#FAFAFA]"
                  >
                    <option value="MAINTENANCE_SERVICE">Maintenance Service</option>
                    <option value="HOSTEL_MANAGEMENT">Hostel Management</option>
                    <option value="WEBSITE_EXPERIENCE">Website Experience</option>
                    <option value="OTHER">Other Suggestions</option>
                  </select>
                </div>
              </div>
            )}

            {/* Overall Rating (1-5) */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] mb-2">
                Overall Experience Rating * ({rating} of 5)
              </label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`Rate overall experience ${star} stars`}
                    className={`p-2 rounded-xl border transition-all flex items-center justify-center ${
                      rating >= star
                        ? "border-[#EA580C] dark:border-[#F97316] bg-[#FFEDD5] dark:bg-[#42210F] text-[#EA580C] dark:text-[#F97316]"
                        : "border-[#E7DDD5] dark:border-[#404040] bg-[#FFFFFF] dark:bg-[#262626] text-[rgba(73,44,37,0.3)] dark:text-[rgba(250,250,250,0.3)]"
                    }`}
                  >
                    <Star
                      className={`w-6 h-6 ${
                        rating >= star ? "fill-amber-400 text-amber-400" : ""
                      }`}
                    />
                  </button>
                ))}
                <span className="text-sm font-bold text-[#262626] dark:text-[#FAFAFA] ml-2">
                  {rating === 5
                    ? "Excellent"
                    : rating === 4
                    ? "Good"
                    : rating === 3
                    ? "Average"
                    : rating === 2
                    ? "Poor"
                    : "Very Unsatisfied"}
                </span>
              </div>
            </div>

            {/* Comments / Message */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] mb-1">
                {feedbackType === "COMPLAINT" ? "Optional Written Comments" : "Your Message & Suggestions *"}
              </label>
              <textarea
                rows={4}
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder={
                  feedbackType === "COMPLAINT"
                    ? "Provide details about the resolution, technician conduct, or any follow-up observations..."
                    : "Describe your feedback or suggestion for hostel authorities..."
                }
                className="w-full text-sm rounded-xl p-3 border border-[#E7DDD5] dark:border-[#404040] bg-[#FFFFFF] dark:bg-[#262626] text-[#262626] dark:text-[#FAFAFA] placeholder-[rgba(73,44,37,0.4)] dark:placeholder-[rgba(250,250,250,0.4)]"
              />
            </div>

            {/* Submit Button */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 rounded-xl font-bold text-sm bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-95 shadow-md flex items-center gap-2 transition-all disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? "Submitting..." : "Submit Feedback"}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tab 2: Feedback History */}
      {activeTab === "history" && (
        <div className="space-y-4">
          {loadingHistory ? (
            <div className="p-8 text-center text-sm text-[#666666] dark:text-[#B3B3B3]">
              Loading your feedback history...
            </div>
          ) : feedbackList.length === 0 ? (
            <EmptyState
              icon={MessageSquareQuote}
              title="No Feedback Submitted Yet"
              description="Once you submit feedback on a complaint or share general suggestions, they will be listed here along with any responses from hostel authorities."
              action={
                <button
                  type="button"
                  onClick={() => setActiveTab("submit")}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#FFEDD5] dark:bg-[#42210F] border border-[#EA580C] dark:border-[#F97316] text-[#EA580C] dark:text-[#FDBA74] hover:bg-[#EA580C] hover:text-white dark:hover:bg-[#F97316] dark:hover:text-[#171717] transition-all"
                >
                  Submit Feedback Now
                </button>
              }
            />
          ) : (
            <div className="space-y-4">
              {feedbackList.map((item) => (
                <div
                  key={item.id}
                  className="bg-[#FFFFFF] dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] rounded-2xl p-5 shadow-sm space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E7DDD5] dark:border-[#404040] pb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold px-2 py-0.5 rounded border border-[#EA580C] dark:border-[#F97316] text-[#262626] dark:text-[#FAFAFA] bg-[#FFEDD5] dark:bg-[#42210F]">
                        {item.feedbackType === "COMPLAINT"
                          ? `Complaint ${item.complaint?.complaintNumber || ""}`
                          : `General: ${(item.category || "").replace(/_/g, " ")}`}
                      </span>

                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded border ${
                          item.status === "REVIEWED"
                            ? "border-[#EA580C] dark:border-[#F97316] bg-[#FFEDD5] dark:bg-[#42210F] text-[#262626] dark:text-[#FAFAFA]"
                            : "border-[#E7DDD5] dark:border-[#404040] text-[#666666] dark:text-[#B3B3B3]"
                        }`}
                      >
                        {item.status === "REVIEWED" ? "Reviewed by Authority" : "Pending Review"}
                      </span>
                    </div>

                    <div className="text-xs text-[#666666] dark:text-[#B3B3B3] flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{new Date(item.createdAt).toLocaleString()}</span>
                    </div>
                  </div>

                  {/* Rating */}
                  <div className="flex items-center gap-2">
                    <div className="flex items-center">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-4 h-4 ${
                            item.rating >= s
                              ? "text-[#EA580C] dark:text-[#F97316] fill-amber-400 text-amber-400"
                              : "text-[rgba(73,44,37,0.2)] dark:text-[rgba(250,250,250,0.2)]"
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-xs font-semibold text-[#262626] dark:text-[#FAFAFA]">
                      {item.rating} / 5
                    </span>

                    {item.feedbackType === "COMPLAINT" && (
                      <div className="text-xs text-[#666666] dark:text-[#B3B3B3] ml-4 flex gap-3">
                        {item.qualityScore && <span>Quality: {item.qualityScore}/5</span>}
                        {item.timelinessScore && <span>Timeliness: {item.timelinessScore}/5</span>}
                        {item.professionalismScore && (
                          <span>Staff: {item.professionalismScore}/5</span>
                        )}
                        <span>(Cycle {item.cycleNumber})</span>
                      </div>
                    )}
                  </div>

                  {/* Student comments */}
                  {item.comments && (
                    <p className="text-sm text-[#262626] dark:text-[#FAFAFA] bg-[#FFF7F0] dark:bg-[#171717] p-3 rounded-xl border border-[#E7DDD5] dark:border-[#404040]">
                      {item.comments}
                    </p>
                  )}

                  {/* Authority Response Card */}
                  {item.authorityResponse && (
                    <div className="p-4 rounded-xl border-2 border-[#EA580C] dark:border-[#F97316] bg-[#FFEDD5] dark:bg-[#42210F] space-y-1.5 mt-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold flex items-center gap-1.5 text-[#262626] dark:text-[#FAFAFA]">
                          <ShieldCheck className="w-4 h-4 text-[#EA580C] dark:text-[#F97316]" />
                          Authority Response ({item.authorityResponder?.fullName || "Hostel Administration"})
                        </span>
                        {item.authorityRespondedAt && (
                          <span className="text-[#666666] dark:text-[#B3B3B3]">
                            {new Date(item.authorityRespondedAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#262626] dark:text-[#FAFAFA]">
                        {item.authorityResponse}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
