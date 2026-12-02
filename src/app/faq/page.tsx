"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Search,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  ShieldAlert,
  ArrowLeft,
  LayoutDashboard,
  Building,
  User,
  Wrench,
} from "lucide-react";
import { APP_CONFIG } from "@/lib/config";
import { ThemeToggle } from "@/components/ThemeProvider";

interface FAQItem {
  id: string;
  category: "COMPLAINT" | "TIMELINE" | "WORKFLOW" | "ACCOUNT";
  question: string;
  answer: string;
}

const FAQS: FAQItem[] = [
  {
    id: "1",
    category: "COMPLAINT",
    question: "How do I report a maintenance problem in my hostel room?",
    answer:
      "Log in to your student portal, click the 'Register Complaint' button, choose the appropriate category (Electricity, Plumbing, Internet Connectivity, or Room Facilities), provide a descriptive title and details, and submit. Your room and hostel details are pre-filled automatically from your profile.",
  },
  {
    id: "2",
    category: "COMPLAINT",
    question: "Can I report issues in shared hostel facilities like common rooms or washrooms?",
    answer:
      "Yes. In the complaint registration form, select 'Shared / Common Facility' under Location Type, then describe the exact location (e.g., '2nd Floor West Wing Washroom' or 'Ground Floor Reading Hall').",
  },
  {
    id: "3",
    category: "COMPLAINT",
    question: "What types of attachments can I upload with my complaint?",
    answer:
      "You can upload up to 5 files per complaint. Supported formats include JPEG, PNG, and WebP (up to 10 MB per image) and MP4 or WebM (up to 50 MB per video). File contents and headers are securely verified on upload.",
  },
  {
    id: "4",
    category: "TIMELINE",
    question: "How are expected resolution estimates determined?",
    answer:
      "Upon review, the hostel warden sets an operational target resolution date based on urgency and technician availability. Please note that estimates are operational targets, not legal guarantees. If delays arise due to parts or access, wardens provide a revised estimate with a documented reason in your timeline.",
  },
  {
    id: "5",
    category: "TIMELINE",
    question: "What should I do if my complaint becomes overdue?",
    answer:
      "Overdue complaints are highlighted on student, warden, and technician dashboards. Automated escalations notify the hostel warden once past the resolution target. You may also post a progress inquiry comment directly on your complaint details page.",
  },
  {
    id: "6",
    category: "WORKFLOW",
    question: "How do I confirm that a repair is fixed?",
    answer:
      "When a technician completes repair work and marks the ticket 'Resolved' with a resolution summary, your complaint enters 'Awaiting Verification'. Inspect the repair in your room, then click 'Confirm Fixed & Close'. You will also have the option to leave a 1–5 star rating and feedback.",
  },
  {
    id: "7",
    category: "WORKFLOW",
    question: "What happens if the problem returns or is not fixed properly?",
    answer:
      "Never worry—technicians cannot close complaints on your behalf. If the repair is unsatisfactory or recurs, click 'Issue Not Fixed — Reopen', enter a mandatory explanation, and upload new photos if needed. The complaint enters 'Reopened' (Cycle 2) and returns to the warden's priority reassignment queue with full history preserved.",
  },
  {
    id: "8",
    category: "ACCOUNT",
    question: "What should I do if I change rooms during the semester?",
    answer:
      "Go to your Student Profile page and update your room number and floor. Your future complaints will use your new room, while all previously submitted complaints permanently retain their historical location snapshots for accurate records.",
  },
  {
    id: "9",
    category: "ACCOUNT",
    question: "How are urgent campus emergencies handled after office hours?",
    answer: `For life-safety emergencies, gas leaks, electrical short circuits, or water flooding, immediately contact the ${APP_CONFIG.emergencyDesk} via intercom ext. 100 or call campus security. Office hours for routine complaints are ${APP_CONFIG.hostelOfficeHours}.`,
  },
];

export default function FAQPage() {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [expandedIds, setExpandedIds] = useState<string[]>(["1"]);

  // Role-aware session detection
  const [sessionUser, setSessionUser] = useState<any>(null);
  const [isAuthChecked, setIsAuthChecked] = useState(false);

  useEffect(() => {
    async function checkSession() {
      try {
        const res = await fetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          if (data.authenticated && data.user) {
            setSessionUser(data.user);
          }
        }
      } catch {
        // Unauthenticated or network fault: treat as guest
      } finally {
        setIsAuthChecked(true);
      }
    }
    checkSession();
  }, []);

  // Determine role-aware dashboard target
  const isAuthenticated = !!sessionUser;
  let dashboardUrl = "/";
  let roleBadge = "";
  if (sessionUser) {
    if (sessionUser.role === "STUDENT") {
      dashboardUrl = "/student/dashboard";
      roleBadge = "Student";
    } else if (sessionUser.role === "WARDEN" || sessionUser.role === "ADMIN") {
      dashboardUrl = "/warden/dashboard";
      roleBadge = "Authority";
    } else if (sessionUser.role === "TECHNICIAN") {
      dashboardUrl = "/technician/dashboard";
      roleBadge = "Technician";
    } else {
      dashboardUrl = "/student/dashboard";
      roleBadge = "User";
    }
  }

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const filteredFaqs = FAQS.filter((faq) => {
    const matchesCategory = selectedCategory === "ALL" || faq.category === selectedCategory;
    const query = search.toLowerCase().trim();
    const matchesSearch =
      !query ||
      faq.question.toLowerCase().includes(query) ||
      faq.answer.toLowerCase().includes(query);
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-transparent text-[#262626] dark:text-[#FAFAFA] font-sans py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Top Header with Back to Dashboard navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Link
              href={dashboardUrl}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] hover:border-[#EA580C] dark:hover:border-[#F97316] text-[#262626] dark:text-[#FAFAFA] font-heading font-semibold text-xs sm:text-sm shadow-sm hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] transition-all interactive-btn"
            >
              <ArrowLeft className="w-4 h-4 text-[#EA580C] dark:text-[#F97316]" />
              <span>{isAuthenticated ? "← Back to Dashboard" : "← Return to Home"}</span>
            </Link>

            {isAuthenticated && (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFEDD5] dark:bg-[#42210F] border border-[#FDBA74] dark:border-[#F97316]/40 text-[#9A3412] dark:text-[#FDBA74] text-xs font-semibold">
                <span className="w-2 h-2 rounded-full bg-[#EA580C] dark:bg-[#F97316] animate-pulse-subtle" />
                <span>Signed in: {sessionUser?.fullName?.split(" ")[0]} ({roleBadge})</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {isAuthenticated && (
              <Link
                href={dashboardUrl}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] font-heading font-semibold text-xs shadow-sm hover:opacity-90 transition-all"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Dashboard</span>
              </Link>
            )}

            <Link
              href="/directory"
              className="text-xs font-semibold text-[#EA580C] dark:text-[#FDBA74] hover:underline"
            >
              Campus Directory & Contacts →
            </Link>
            <ThemeToggle />
          </div>
        </div>

        {/* Title & Introduction */}
        <div className="text-center space-y-2.5">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] shadow-sm mb-1 animate-logo-pulse">
            <HelpCircle className="w-6 h-6" />
          </div>
          <h1 className="font-heading text-3xl font-extrabold text-[#262626] dark:text-[#FAFAFA] tracking-tight">
            Frequently Asked Questions & Help Guide
          </h1>
          <p className="text-xs sm:text-sm text-[#666666] dark:text-[#B3B3B3] max-w-2xl mx-auto">
            Find quick answers regarding maintenance requests, technician assignment, estimated timelines, repair verification, and hostel care escalation policies.
          </p>
        </div>

        {/* Search Bar */}
        <div className="relative max-w-xl mx-auto">
          <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-[#666666] dark:text-[#B3B3B3]" />
          <input
            type="text"
            placeholder="Search help topics (e.g. WiFi, plumbing, estimates, reopen)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-11 pr-4 py-3 bg-white dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] rounded-2xl text-xs sm:text-sm text-[#262626] dark:text-[#FAFAFA] placeholder-[#666666] dark:placeholder-[#888888] shadow-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
          />
        </div>

        {/* Category Filters */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {[
            { id: "ALL", label: "All Questions" },
            { id: "COMPLAINT", label: "Filing Complaints" },
            { id: "TIMELINE", label: "Timelines & Estimates" },
            { id: "WORKFLOW", label: "Verification & Reopen" },
            { id: "ACCOUNT", label: "Profile & Account" },
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                selectedCategory === cat.id
                  ? "bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] shadow-sm"
                  : "bg-white dark:bg-[#262626] text-[#666666] dark:text-[#B3B3B3] border border-[#E7DDD5] dark:border-[#404040] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F]"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* FAQ Accordion List with rotating neon borders */}
        <div className="space-y-3">
          {filteredFaqs.length === 0 ? (
            <div className="bg-white dark:bg-[#262626] rounded-2xl p-8 text-center border border-[#E7DDD5] dark:border-[#404040]">
              <p className="font-heading font-bold text-sm text-[#262626] dark:text-[#FAFAFA]">
                No matching questions found
              </p>
              <p className="text-xs text-[#666666] dark:text-[#B3B3B3] mt-1">
                Try searching with different keywords or clear your query to view all topics.
              </p>
              <button
                onClick={() => {
                  setSearch("");
                  setSelectedCategory("ALL");
                }}
                className="mt-3 px-3 py-1.5 text-xs font-semibold text-[#EA580C] dark:text-[#FDBA74] hover:underline"
              >
                Reset Search Filters
              </button>
            </div>
          ) : (
            filteredFaqs.map((faq) => {
              const isExpanded = expandedIds.includes(faq.id);

              return (
                <div
                  key={faq.id}
                  className="neon-border-card bg-white dark:bg-[#262626] rounded-2xl overflow-hidden transition-all shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() => toggleExpand(faq.id)}
                    className="w-full flex items-center justify-between p-4 sm:p-5 text-left focus:outline-none"
                  >
                    <span className="font-heading font-bold text-sm sm:text-base text-[#262626] dark:text-[#FAFAFA] pr-4">
                      {faq.question}
                    </span>
                    <span className="p-1.5 rounded-lg bg-[#FFF7F0] dark:bg-[#171717] border border-[#E7DDD5] dark:border-[#404040] text-[#666666] dark:text-[#B3B3B3] shrink-0">
                      {isExpanded ? <ChevronUp className="w-4 h-4 text-[#EA580C] dark:text-[#F97316]" /> : <ChevronDown className="w-4 h-4" />}
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="px-4 pb-5 sm:px-5 text-xs sm:text-sm text-[#666666] dark:text-[#B3B3B3] leading-relaxed border-t border-[#E7DDD5] dark:border-[#404040] pt-3">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Emergency Notice Card with Neon Border */}
        <div className="neon-border-card p-5 rounded-2xl bg-[#FFF1E6] dark:bg-[#42210F]/70 border border-[#EA580C]/40 dark:border-[#F97316]/40 shadow-sm flex items-start gap-4">
          <div className="p-2 rounded-xl bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] shrink-0">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-1 text-xs sm:text-sm">
            <h4 className="font-heading font-bold text-[#262626] dark:text-[#FAFAFA]">Need Immediate Emergency Maintenance?</h4>
            <p className="text-[#666666] dark:text-[#B3B3B3] leading-relaxed">
              For active water main ruptures, electrical sparks, or life safety hazards, do not wait for online ticket triage. Contact the <strong className="text-[#262626] dark:text-[#FAFAFA]">{APP_CONFIG.emergencyDesk}</strong> immediately at <strong className="text-[#EA580C] dark:text-[#FDBA74]">{APP_CONFIG.emergencyContact}</strong>.
            </p>
          </div>
        </div>

        {/* Bottom Helper Bar with Quick Return to Dashboard */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="space-y-0.5">
            <p className="font-heading font-semibold text-sm text-[#262626] dark:text-[#FAFAFA]">
              {isAuthenticated ? "Finished reviewing questions?" : "Ready to file a hostel complaint?"}
            </p>
            <p className="text-xs text-[#666666] dark:text-[#B3B3B3]">
              {isAuthenticated
                ? "Return directly to your active maintenance workspace without logging in again."
                : "Sign in with your campus student or staff credentials."}
            </p>
          </div>
          <Link
            href={dashboardUrl}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] font-heading font-semibold text-xs sm:text-sm shadow-sm hover:opacity-90 transition-all shrink-0 interactive-btn"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isAuthenticated ? "Back to Dashboard" : "Return to Home"}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
