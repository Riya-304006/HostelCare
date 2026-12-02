"use client";

import React from "react";
import { Wrench, LucideIcon } from "lucide-react";

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon: Icon = Wrench,
  title,
  description,
  action,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`bg-white dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] rounded-2xl p-8 sm:p-12 text-center space-y-4 shadow-sm animate-fade-in-up ${className}`}
    >
      <div className="relative inline-flex items-center justify-center">
        {/* Soft pulsing warm aura behind icon */}
        <div
          aria-hidden="true"
          className="absolute w-16 h-16 rounded-full bg-[#EA580C]/10 dark:bg-[#F97316]/15 blur-md animate-pulse-subtle"
        />

        {/* Floating icon container */}
        <div className="relative w-14 h-14 rounded-2xl bg-[#FFF7F0] dark:bg-[#1F1F1F] border border-[#E7DDD5] dark:border-[#404040] flex items-center justify-center text-[#EA580C] dark:text-[#F97316] shadow-sm animate-float-slow">
          <Icon className="w-6 h-6" />
        </div>
      </div>

      <div className="space-y-1.5 max-w-md mx-auto">
        <h3 className="font-heading font-bold text-base text-[#262626] dark:text-[#FAFAFA]">
          {title}
        </h3>
        <p className="font-sans text-xs sm:text-sm text-[#666666] dark:text-[#B3B3B3] leading-relaxed">
          {description}
        </p>
      </div>

      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}
