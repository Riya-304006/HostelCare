"use client";

import { useState, useEffect, useMemo } from "react";
import {
  BellRing,
  X,
  ChevronLeft,
  ChevronRight,
  Megaphone,
  Eye,
  ExternalLink,
  ShieldAlert,
} from "lucide-react";

interface Announcement {
  id: string;
  title: string;
  content: string;
  category: string;
  hostel?: { name: string; code: string } | null;
  createdAt: string;
  author?: { fullName: string; role: string } | null;
}

/**
 * AnnouncementsBanner
 * Compact, single-item horizontal announcement strip (65–85px on desktop)
 * Features:
 * - Robust deduplication (by ID and content signature)
 * - Single announcement presentation with Previous / Next navigation
 * - Counter indicator (e.g. 1/3)
 * - "View All" modal for reviewing complete history
 * - Dismiss functionality persisted in component & localStorage
 * - Charcoal & Burnt Orange aesthetic
 */
export function AnnouncementsBanner({ hostelId }: { hostelId?: string }) {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [showAllModal, setShowAllModal] = useState(false);

  // Initialize dismissed notices from storage
  useEffect(() => {
    try {
      const stored = localStorage.getItem("hostelcare_dismissed_announcements");
      if (stored) {
        setDismissed(JSON.parse(stored));
      }
    } catch {
      // quiet
    }
  }, []);

  // Fetch announcements
  useEffect(() => {
    async function load() {
      try {
        const url = hostelId ? `/api/announcements?hostelId=${hostelId}` : "/api/announcements";
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          setAnnouncements(data.announcements || []);
        }
      } catch {
        // quiet
      }
    }
    load();
  }, [hostelId]);

  // Deduplicate announcements defensively on frontend
  const uniqueNotices = useMemo(() => {
    const seenIds = new Set<string>();
    const seenSignatures = new Set<string>();
    const result: Announcement[] = [];

    for (const a of announcements) {
      if (seenIds.has(a.id)) continue;
      const sig = `${(a.title || "").trim().toLowerCase()}::${(a.content || "").trim().toLowerCase()}::${a.hostel?.code || "ALL"}`;
      if (seenSignatures.has(sig)) continue;

      seenIds.add(a.id);
      seenSignatures.add(sig);
      result.push(a);
    }
    return result;
  }, [announcements]);

  // Filter out dismissed notices
  const activeNotices = useMemo(() => {
    return uniqueNotices.filter((a) => !dismissed.includes(a.id));
  }, [uniqueNotices, dismissed]);

  // Adjust index if out of bounds
  useEffect(() => {
    if (currentIndex >= activeNotices.length && activeNotices.length > 0) {
      setCurrentIndex(activeNotices.length - 1);
    }
  }, [activeNotices.length, currentIndex]);

  if (activeNotices.length === 0) return null;

  const currentNotice = activeNotices[currentIndex] || activeNotices[0];

  const handleDismiss = (id: string) => {
    const updated = [...dismissed, id];
    setDismissed(updated);
    try {
      localStorage.setItem("hostelcare_dismissed_announcements", JSON.stringify(updated));
    } catch {
      // quiet
    }
  };

  const nextNotice = () => {
    setCurrentIndex((prev) => (prev + 1) % activeNotices.length);
  };

  const prevNotice = () => {
    setCurrentIndex((prev) => (prev - 1 + activeNotices.length) % activeNotices.length);
  };

  return (
    <>
      {/* Compact Horizontal Announcement Strip (approx 68px height) */}
      <div className="mb-5 rounded-2xl bg-[#FFF1E6] dark:bg-[#262626] border border-[#FDBA74] dark:border-[#F97316]/50 shadow-sm text-[#262626] dark:text-[#FAFAFA] transition-all overflow-hidden relative">
        <div className="px-4 py-3 sm:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Left: Icon & Notice Summary */}
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-xl bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] flex items-center justify-center shrink-0 shadow-sm animate-pulse-subtle">
              <Megaphone className="w-4 h-4" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-heading font-bold text-xs sm:text-sm text-[#262626] dark:text-[#FAFAFA] truncate">
                  {currentNotice.title}
                </span>

                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border border-[#FDBA74] dark:border-[#F97316]/40 bg-[#FFEDD5] dark:bg-[#42210F] text-[#9A3412] dark:text-[#FDBA74] shrink-0">
                  {currentNotice.category}
                </span>

                {currentNotice.hostel ? (
                  <span className="hidden md:inline-block text-[11px] text-[#666666] dark:text-[#B3B3B3] font-medium shrink-0">
                    • {currentNotice.hostel.name}
                  </span>
                ) : (
                  <span className="hidden md:inline-block text-[11px] text-[#666666] dark:text-[#B3B3B3] font-medium shrink-0">
                    • Campus-Wide
                  </span>
                )}
              </div>

              <p className="text-xs text-[#666666] dark:text-[#B3B3B3] truncate mt-0.5 max-w-2xl">
                {currentNotice.content}
              </p>
            </div>
          </div>

          {/* Right: Carousel Controls, View All & Dismiss */}
          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#E7DDD5] dark:border-[#404040]">
            {/* Carousel navigation if multiple notices */}
            {activeNotices.length > 1 && (
              <div className="flex items-center gap-1 bg-white/70 dark:bg-[#171717]/70 rounded-xl px-2 py-1 border border-[#E7DDD5] dark:border-[#404040]">
                <button
                  type="button"
                  onClick={prevNotice}
                  title="Previous announcement"
                  className="p-0.5 text-[#666666] dark:text-[#B3B3B3] hover:text-[#EA580C] dark:hover:text-[#FDBA74] transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>

                <span className="text-[11px] font-mono font-semibold px-1 text-[#262626] dark:text-[#FAFAFA]">
                  {currentIndex + 1}/{activeNotices.length}
                </span>

                <button
                  type="button"
                  onClick={nextNotice}
                  title="Next announcement"
                  className="p-0.5 text-[#666666] dark:text-[#B3B3B3] hover:text-[#EA580C] dark:hover:text-[#FDBA74] transition-colors"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* View All Button */}
            <button
              type="button"
              onClick={() => setShowAllModal(true)}
              className="text-xs font-heading font-semibold text-[#EA580C] dark:text-[#FDBA74] hover:underline px-2 py-1 rounded-lg hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] transition-all"
            >
              View All
            </button>

            {/* Dismiss Button */}
            <button
              type="button"
              onClick={() => handleDismiss(currentNotice.id)}
              title="Dismiss announcement"
              className="p-1.5 text-[#888888] dark:text-[#737373] hover:text-[#EA580C] dark:hover:text-[#FDBA74] hover:bg-white/60 dark:hover:bg-[#171717] rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* View All Announcements Modal */}
      {showAllModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in-up">
          <div className="bg-[#FFFFFF] dark:bg-[#262626] rounded-2xl border border-[#E7DDD5] dark:border-[#404040] shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-[#E7DDD5] dark:border-[#404040] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] flex items-center justify-center">
                  <Megaphone className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-heading font-bold text-base text-[#262626] dark:text-[#FAFAFA]">
                    Hostel & Maintenance Announcements
                  </h3>
                  <p className="text-xs text-[#666666] dark:text-[#B3B3B3]">
                    {uniqueNotices.length} active institutional notices
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowAllModal(false)}
                className="p-1.5 rounded-lg text-[#888888] hover:text-[#262626] dark:hover:text-[#FAFAFA] hover:bg-[#FFF7F0] dark:hover:bg-[#171717] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body: Scrollable Announcements */}
            <div className="p-6 overflow-y-auto space-y-3.5 divide-y divide-[#E7DDD5] dark:divide-[#404040]">
              {uniqueNotices.map((notice, idx) => (
                <div key={notice.id} className={idx > 0 ? "pt-3.5" : ""}>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <span className="font-heading font-bold text-sm text-[#262626] dark:text-[#FAFAFA]">
                      {notice.title}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border border-[#FDBA74] dark:border-[#F97316]/40 bg-[#FFEDD5] dark:bg-[#42210F] text-[#9A3412] dark:text-[#FDBA74]">
                        {notice.category}
                      </span>
                      {notice.hostel ? (
                        <span className="text-[11px] font-mono text-[#666666] dark:text-[#B3B3B3]">
                          {notice.hostel.name}
                        </span>
                      ) : (
                        <span className="text-[11px] font-mono text-[#666666] dark:text-[#B3B3B3]">
                          Campus-Wide
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-[#666666] dark:text-[#B3B3B3] leading-relaxed">
                    {notice.content}
                  </p>

                  <div className="mt-2 flex items-center justify-between text-[11px] text-[#888888] dark:text-[#737373]">
                    <span>
                      Posted by {notice.author?.fullName || "Hostel Administration"}
                    </span>
                    <span>
                      {new Date(notice.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3 border-t border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] flex justify-end">
              <button
                type="button"
                onClick={() => setShowAllModal(false)}
                className="px-4 py-2 rounded-xl bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] font-heading font-semibold text-xs shadow-sm hover:opacity-90 transition-all"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
