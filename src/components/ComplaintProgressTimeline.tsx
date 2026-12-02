"use client";

import React, { useMemo } from "react";
import {
  FileText,
  UserCheck,
  Wrench,
  CheckCircle2,
  Lock,
  RotateCcw,
} from "lucide-react";

interface TimelineProps {
  status: string; // SUBMITTED | ASSIGNED | IN_PROGRESS | RESOLVED | CLOSED | REOPENED
  reopenCount?: number;
  currentCycle?: number;
  className?: string;
}

interface Step {
  key: string;
  label: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string }>;
}

const STEPS: Step[] = [
  { key: "SUBMITTED", label: "Submitted", shortDesc: "Logged in portal", icon: FileText },
  { key: "ASSIGNED", label: "Assigned", shortDesc: "Tech assigned", icon: UserCheck },
  { key: "IN_PROGRESS", label: "In Progress", shortDesc: "Active repair", icon: Wrench },
  { key: "RESOLVED", label: "Resolved", shortDesc: "Repair summary", icon: CheckCircle2 },
  { key: "CLOSED", label: "Closed", shortDesc: "Verified & closed", icon: Lock },
];

export function ComplaintProgressTimeline({
  status,
  reopenCount = 0,
  currentCycle = 1,
  className = "",
}: TimelineProps) {
  const isReopened = status === "REOPENED";

  // Map status to current active index (0 to 4)
  const activeIndex = useMemo(() => {
    switch (status) {
      case "SUBMITTED":
        return 0;
      case "ASSIGNED":
        return 1;
      case "IN_PROGRESS":
        return 2;
      case "RESOLVED":
        return 3;
      case "CLOSED":
        return 4;
      case "REOPENED":
        return 1; // Reopened returns to assignment/progress queue
      default:
        return 0;
    }
  }, [status]);

  // Percentage for connecting progress line
  const progressPercent = useMemo(() => {
    if (status === "CLOSED") return 100;
    if (status === "RESOLVED") return 75;
    if (status === "IN_PROGRESS") return 50;
    if (status === "ASSIGNED" || status === "REOPENED") return 25;
    return 0;
  }, [status]);

  return (
    <div
      className={`bg-white dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] rounded-2xl p-5 sm:p-6 shadow-sm space-y-4 animate-fade-in-up ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E7DDD5] dark:border-[#404040] pb-3">
        <div>
          <h3 className="font-heading font-bold text-sm text-[#262626] dark:text-[#FAFAFA] flex items-center gap-2">
            <span>Complaint Resolution Lifecycle</span>
            {isReopened && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-300 dark:border-rose-800 animate-pulse-subtle">
                <RotateCcw className="w-3 h-3" />
                <span>Reopened (Cycle {currentCycle})</span>
              </span>
            )}
          </h3>
          <p className="font-sans text-xs text-[#666666] dark:text-[#B3B3B3] mt-0.5">
            Stage progression follows the campus SLA state machine.
          </p>
        </div>

        <div className="text-xs font-mono font-semibold text-[#EA580C] dark:text-[#FDBA74]">
          Stage {activeIndex + 1} of 5
        </div>
      </div>

      {/* Stepper Bar Container */}
      <div className="pt-2 pb-1 relative">
        {/* Background Track Line */}
        <div
          aria-hidden="true"
          className="absolute top-[28px] left-[5%] right-[5%] h-1 bg-[#E7DDD5] dark:bg-[#383838] rounded-full -z-0"
        />

        {/* Animated Active Progress Line */}
        <div
          aria-hidden="true"
          className="absolute top-[28px] left-[5%] h-1 bg-gradient-to-r from-[#EA580C] to-[#F97316] rounded-full transition-all duration-700 ease-out -z-0 shadow-sm"
          style={{ width: `${Math.max(0, (progressPercent * 0.9))}%` }}
        />

        {/* Steps Grid */}
        <div className="grid grid-cols-5 relative z-10">
          {STEPS.map((step, idx) => {
            const isCompleted = idx < activeIndex || (status === "CLOSED" && idx <= 4);
            const isCurrent = idx === activeIndex && status !== "CLOSED";
            const Icon = step.icon;

            return (
              <div
                key={step.key}
                className="flex flex-col items-center text-center group"
              >
                {/* Node Ring Icon */}
                <div className="relative flex items-center justify-center">
                  {/* Active radar ping for current step */}
                  {isCurrent && (
                    <span
                      aria-hidden="true"
                      className="absolute w-10 h-10 rounded-full bg-[#EA580C]/25 dark:bg-[#F97316]/30 animate-radar pointer-events-none"
                    />
                  )}

                  <div
                    className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center transition-all duration-300 ${
                      isCompleted
                        ? "bg-emerald-600 text-white shadow-sm ring-4 ring-emerald-100 dark:ring-emerald-950/60"
                        : isCurrent
                        ? "bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] ring-4 ring-orange-100 dark:ring-orange-950/80 shadow-md scale-105"
                        : "bg-white dark:bg-[#1F1F1F] text-[#888888] dark:text-[#737373] border-2 border-[#E7DDD5] dark:border-[#404040]"
                    }`}
                  >
                    <Icon className="w-4 h-4 sm:w-4.5 sm:h-4.5 transition-transform group-hover:scale-110" />
                  </div>
                </div>

                {/* Step Label */}
                <div className="mt-2.5 space-y-0.5">
                  <span
                    className={`block font-heading font-semibold text-[11px] sm:text-xs transition-colors ${
                      isCurrent
                        ? "text-[#EA580C] dark:text-[#FDBA74] font-bold"
                        : isCompleted
                        ? "text-[#262626] dark:text-[#FAFAFA]"
                        : "text-[#888888] dark:text-[#737373]"
                    }`}
                  >
                    {step.label}
                  </span>
                  <span className="hidden md:block font-sans text-[10px] text-[#888888] dark:text-[#737373] line-clamp-1">
                    {step.shortDesc}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
