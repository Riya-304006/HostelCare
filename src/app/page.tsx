import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeProvider";
import { APP_CONFIG } from "@/lib/config";
import {
  Wrench,
  ShieldAlert,
  ArrowRight,
  UserPlus,
  LogIn,
  ShieldCheck,
  Building2,
  FileText,
  HelpCircle,
  Sparkles,
} from "lucide-react";

export default function LandingPage() {
  return (
    <div className="flex-1 flex flex-col bg-transparent text-[#262626] dark:text-[#FAFAFA] transition-colors">
      {/* Top Emergency & Institutional Notice Bar */}
      <aside aria-label="Campus Emergency Notice" className="bg-[#FFF1E6] dark:bg-[#262626] border-b border-[#E7DDD5] dark:border-[#404040] py-2 px-4 text-xs sm:text-sm text-[#262626] dark:text-[#FAFAFA]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-medium">
            <ShieldAlert className="w-4 h-4 text-[#EA580C] dark:text-[#F97316] shrink-0" aria-hidden="true" />
            <span>
              <strong>Emergency & Urgent Hazards:</strong> For fires, structural hazards, or severe water bursts, contact the {APP_CONFIG.emergencyDesk}.
            </span>
          </div>
          <div className="flex items-center gap-3 font-mono font-bold shrink-0 text-[#EA580C] dark:text-[#FDBA74]">
            <span>{APP_CONFIG.emergencyContact}</span>
          </div>
        </div>
      </aside>

      {/* Main Header / Navigation */}
      <header className="sticky top-0 z-30 bg-[#FFFFFF]/90 dark:bg-[#171717]/90 backdrop-blur border-b border-[#E7DDD5] dark:border-[#404040]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EA580C] dark:bg-[#F97316] flex items-center justify-center text-white dark:text-[#171717] font-bold shadow-sm">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <span className="font-heading font-bold text-lg tracking-tight text-[#262626] dark:text-[#FAFAFA]">
                HostelCare
              </span>
              <span className="hidden sm:inline-block text-xs font-semibold text-[#EA580C] dark:text-[#FDBA74] ml-2 px-2.5 py-0.5 rounded-full bg-[#FFEDD5] dark:bg-[#42210F] border border-[#FDBA74] dark:border-[#F97316]/40">
                {APP_CONFIG.institutionName}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/directory"
              className="hidden md:inline-flex text-xs font-semibold text-[#666666] dark:text-[#B3B3B3] hover:text-[#EA580C] dark:hover:text-[#FDBA74] px-2 py-1 transition-colors"
            >
              Directory
            </Link>
            <Link
              href="/faq"
              className="hidden md:inline-flex text-xs font-semibold text-[#666666] dark:text-[#B3B3B3] hover:text-[#EA580C] dark:hover:text-[#FDBA74] px-2 py-1 transition-colors"
            >
              FAQs
            </Link>
            <ThemeToggle />

            {/* Separate Authority Login Link */}
            <Link
              href="/staff-login"
              className="text-xs sm:text-sm font-semibold text-[#262626] dark:text-[#FAFAFA] px-3.5 py-1.5 rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF1E6] dark:bg-[#262626] hover:border-[#EA580C] dark:hover:border-[#F97316] transition-colors flex items-center gap-1.5 shadow-sm"
            >
              <ShieldCheck className="w-4 h-4 text-[#EA580C] dark:text-[#F97316]" />
              <span>Staff / Authority Login</span>
            </Link>

            <Link
              href="/login"
              className="text-xs sm:text-sm font-semibold text-[#262626] dark:text-[#FAFAFA] hover:text-[#EA580C] dark:hover:text-[#FDBA74] px-3 py-1.5 transition-colors"
            >
              Log In
            </Link>

            <Link
              href="/register"
              className="hidden sm:inline-flex items-center justify-center text-xs sm:text-sm font-heading font-semibold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] px-4 py-1.5 rounded-xl shadow-sm hover:opacity-90 transition-opacity"
            >
              Sign Up
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-14 pb-20 md:pt-24 md:pb-28 bg-[#FFFFFF] dark:bg-[#1F1F1F] border-b border-[#E7DDD5] dark:border-[#404040]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-3xl mx-auto space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#FFF1E6] dark:bg-[#262626] border border-[#FDBA74] dark:border-[#F97316]/40 text-[#EA580C] dark:text-[#FDBA74] text-xs sm:text-sm font-bold">
              <Sparkles className="w-4 h-4 text-[#EA580C] dark:text-[#F97316]" />
              <span>Campus Complaint & Maintenance Management System</span>
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-heading font-bold tracking-tight text-[#262626] dark:text-[#FAFAFA] leading-tight">
              Rapid, Accountable Hostel Maintenance for University Living
            </h1>

            <p className="text-base sm:text-lg text-[#666666] dark:text-[#B3B3B3] leading-relaxed max-w-2xl mx-auto">
              Report electricity, plumbing, Wi-Fi, and room amenity issues in seconds.
              Track real-time work orders, communicate directly with authorities and technicians,
              and verify repair completion before closure.
            </p>

            {/* Core Action Buttons */}
            <div className="pt-4 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
              <Link
                href="/login?redirect=/student/complaints/new"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] font-heading font-semibold text-sm sm:text-base shadow-md hover:opacity-90 transition-all interactive-btn"
              >
                <FileText className="w-5 h-5" />
                <span>Register a Complaint</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </Link>

              <Link
                href="/register"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#FFFFFF] dark:bg-[#262626] text-[#262626] dark:text-[#FAFAFA] font-heading font-semibold text-sm sm:text-base border border-[#E7DDD5] dark:border-[#404040] shadow-sm hover:border-[#EA580C] dark:hover:border-[#F97316] transition-all interactive-btn"
              >
                <UserPlus className="w-5 h-5 text-[#EA580C] dark:text-[#F97316]" />
                <span>Student Sign Up</span>
              </Link>

              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#FFF1E6] dark:bg-[#1A1A1A] text-[#262626] dark:text-[#FAFAFA] font-heading font-semibold text-sm sm:text-base border border-[#E7DDD5] dark:border-[#404040] shadow-sm hover:border-[#EA580C] dark:hover:border-[#F97316] transition-all interactive-btn"
              >
                <LogIn className="w-5 h-5 text-[#EA580C] dark:text-[#F97316]" />
                <span>Log In</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Step Resolution Workflow */}
      <section className="py-16 md:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-16">
          <h2 className="text-2xl sm:text-3xl font-heading font-bold text-[#262626] dark:text-[#FAFAFA]">
            Transparent 4-Step Resolution Lifecycle
          </h2>
          <p className="mt-3 text-sm sm:text-base text-[#666666] dark:text-[#B3B3B3]">
            Every ticket follows an audited, accountable workflow from initial report to verified repair.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Step 1 */}
          <div className="neon-border-card p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] shadow-sm relative">
            <div className="w-10 h-10 rounded-xl bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] flex items-center justify-center font-heading font-bold mb-4 shadow-sm">
              1
            </div>
            <h3 className="font-heading font-semibold text-lg text-[#262626] dark:text-[#FAFAFA]">
              Student Submits
            </h3>
            <p className="mt-2 text-sm text-[#666666] dark:text-[#B3B3B3] leading-relaxed">
              Log in, choose category (Electricity, Plumbing, Internet, Facilities), describe the issue, specify urgency, and attach diagnostic photos or videos.
            </p>
            <div className="mt-4 inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/70 dark:text-blue-300 dark:border-blue-800">
              Submitted
            </div>
          </div>

          {/* Step 2 */}
          <div className="neon-border-card p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] shadow-sm relative">
            <div className="w-10 h-10 rounded-xl bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] flex items-center justify-center font-heading font-bold mb-4 shadow-sm">
              2
            </div>
            <h3 className="font-heading font-semibold text-lg text-[#262626] dark:text-[#FAFAFA]">
              Warden Reviews & Assigns
            </h3>
            <p className="mt-2 text-sm text-[#666666] dark:text-[#B3B3B3] leading-relaxed">
              Hostel Warden inspects ticket, verifies hostel allocation, sets an expected resolution date, and issues an official work order to certified technicians.
            </p>
            <div className="mt-4 inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-950/70 dark:text-purple-300 dark:border-purple-800">
              Assigned
            </div>
          </div>

          {/* Step 3 */}
          <div className="neon-border-card p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] shadow-sm relative">
            <div className="w-10 h-10 rounded-xl bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] flex items-center justify-center font-heading font-bold mb-4 shadow-sm">
              3
            </div>
            <h3 className="font-heading font-semibold text-lg text-[#262626] dark:text-[#FAFAFA]">
              Technician Repairs
            </h3>
            <p className="mt-2 text-sm text-[#666666] dark:text-[#B3B3B3] leading-relaxed">
              Technician receives notification, inspects room or common area, performs the maintenance, and submits repair evidence and resolution notes.
            </p>
            <div className="mt-4 flex gap-2">
              <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800">
                In Progress
              </span>
              <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800">
                Resolved
              </span>
            </div>
          </div>

          {/* Step 4 */}
          <div className="neon-border-card p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] shadow-sm relative">
            <div className="w-10 h-10 rounded-xl bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] flex items-center justify-center font-heading font-bold mb-4 shadow-sm">
              4
            </div>
            <h3 className="font-heading font-semibold text-lg text-[#262626] dark:text-[#FAFAFA]">
              Student Verifies & Closes
            </h3>
            <p className="mt-2 text-sm text-[#666666] dark:text-[#B3B3B3] leading-relaxed">
              Student confirms the problem has been completely fixed, submits satisfaction feedback, and closes ticket. If unresolved, ticket can be reopened.
            </p>
            <div className="mt-4 flex gap-2">
              <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-neutral-100 text-neutral-700 border border-neutral-300 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700">
                Closed
              </span>
              <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800">
                Reopened
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Institutional Office & Emergency Contacts */}
      <section className="bg-[#FFFFFF] dark:bg-[#1F1F1F] border-t border-[#E7DDD5] dark:border-[#404040] py-12 px-4 sm:px-6 lg:px-8 mt-auto">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <h4 className="font-heading font-bold text-[#262626] dark:text-[#FAFAFA] text-base flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[#EA580C] dark:text-[#F97316]" />
              <span>Hostel Administrative Office</span>
            </h4>
            <p className="mt-2 text-xs sm:text-sm text-[#666666] dark:text-[#B3B3B3]">
              {APP_CONFIG.institutionName}
            </p>
            <p className="text-xs sm:text-sm text-[#666666] dark:text-[#B3B3B3] mt-1">
              <strong className="text-[#262626] dark:text-[#FAFAFA]">Office Hours:</strong> {APP_CONFIG.hostelOfficeHours}
            </p>
          </div>

          <div>
            <h4 className="font-heading font-bold text-[#262626] dark:text-[#FAFAFA] text-base flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-[#EA580C] dark:text-[#F97316]" />
              <span>Campus Security & Emergency Contact</span>
            </h4>
            <p className="mt-2 text-xs sm:text-sm text-[#666666] dark:text-[#B3B3B3]">
              {APP_CONFIG.emergencyDesk}
            </p>
            <p className="text-xs sm:text-sm text-[#666666] dark:text-[#B3B3B3] mt-1">
              <strong className="text-[#262626] dark:text-[#FAFAFA]">Emergency Helpline:</strong> {APP_CONFIG.emergencyContact}
            </p>
            <p className="text-xs sm:text-sm text-[#666666] dark:text-[#B3B3B3] mt-1">
              <strong className="text-[#262626] dark:text-[#FAFAFA]">Email:</strong> {APP_CONFIG.emergencyEmail}
            </p>
          </div>

          <div>
            <h4 className="font-heading font-bold text-[#262626] dark:text-[#FAFAFA] text-base flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-[#EA580C] dark:text-[#F97316]" />
              <span>Role-Based Access Rules</span>
            </h4>
            <p className="mt-2 text-xs sm:text-sm text-[#666666] dark:text-[#B3B3B3] leading-relaxed">
              Public registration creates verified <strong className="text-[#262626] dark:text-[#FAFAFA]">Student accounts only</strong>. Wardens and maintenance technicians are provisioned through official institutional rosters.
            </p>
            <div className="mt-3">
              <Link
                href="/staff-login"
                className="text-xs font-bold text-[#EA580C] dark:text-[#FDBA74] hover:underline flex items-center gap-1"
              >
                <span>Access Authority & Technician Portal</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto mt-8 pt-6 border-t border-[#E7DDD5] dark:border-[#333333] text-center text-xs text-[#888888] dark:text-[#737373]">
          © {new Date().getFullYear()} {APP_CONFIG.appName} — {APP_CONFIG.institutionName}. All rights reserved.
        </div>
      </section>
    </div>
  );
}
