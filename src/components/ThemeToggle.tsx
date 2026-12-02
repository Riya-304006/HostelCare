"use client";

import React from "react";
import { useTheme } from "./ThemeProvider";
import { Sun, Moon } from "lucide-react";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className={`relative inline-block text-left ${className}`}>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
        title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
        className="p-2 rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF1E6] dark:bg-[#262626] text-[#262626] dark:text-[#FAFAFA] hover:bg-[#FFEDD5] dark:hover:bg-[#333333] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] dark:focus-visible:ring-[#F97316] transition-colors"
      >
        {theme === "light" ? (
          <Moon className="w-4 h-4 text-[#262626]" aria-hidden="true" />
        ) : (
          <Sun className="w-4 h-4 text-[#FDBA74]" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
