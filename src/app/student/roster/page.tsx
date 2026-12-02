"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Users,
  Search,
  Phone,
  Mail,
  Clock,
  Calendar,
  Building,
  RefreshCw,
  Shield,
  MapPin,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
} from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { RosterEntry, AvailabilityStatus } from "@/types";

export default function StudentRosterPage() {
  const [entries, setEntries] = useState<RosterEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [availabilityFilter, setAvailabilityFilter] = useState<string>("ALL");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchRoster = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    else setIsRefreshing(true);

    try {
      const params = new URLSearchParams();
      if (search) params.append("search", search);
      if (availabilityFilter !== "ALL") params.append("availability", availabilityFilter);

      const res = await fetch(`/api/roster?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setEntries(data.entries || []);
        setLastUpdated(data.lastUpdated);
      }
    } catch (err) {
      console.error("Error fetching roster:", err);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [search, availabilityFilter]);

  useEffect(() => {
    fetchRoster();
  }, [fetchRoster]);

  // Auto-refresh periodically (every 30s) and on window focus
  useEffect(() => {
    const interval = setInterval(() => {
      fetchRoster(true);
    }, 30000);

    const onFocus = () => {
      fetchRoster(true);
    };
    window.addEventListener("focus", onFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [fetchRoster]);

  // Distinct roles for filter
  const distinctRoles = Array.from(new Set(entries.map((e) => e.designation)));

  const filteredEntries = entries.filter((e) => {
    if (roleFilter !== "ALL" && e.designation !== roleFilter) return false;
    return true;
  });

  const getAvailabilityBadge = (status: AvailabilityStatus) => {
    switch (status) {
      case "ON_DUTY":
        return {
          label: "On Duty",
          className:
            "border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300",
        };
      case "OFF_DUTY":
        return {
          label: "Off Duty",
          className:
            "border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400",
        };
      case "ON_LEAVE":
        return {
          label: "On Leave",
          className:
            "border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300",
        };
      case "EMERGENCY_ONLY":
        return {
          label: "Emergency Only",
          className:
            "border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-bold",
        };
      default:
        return {
          label: status,
          className:
            "border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA]",
        };
    }
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Header Card */}
      <div className="bg-white dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] p-6 rounded-2xl shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="font-heading text-2xl font-bold text-[#262626] dark:text-[#FAFAFA] flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-[#FFF1E6] dark:bg-[#42210F] text-[#EA580C] dark:text-[#F97316]">
                <Users className="w-5 h-5" />
              </span>
              Management & Contacts Roster
            </h1>
            <p className="text-xs sm:text-sm text-[#666666] dark:text-[#B3B3B3] mt-1.5">
              Official hostel duty assignments, contact numbers, and duty hours for wardens, caretakers, and supervisors.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {lastUpdated && (
              <span className="text-xs text-[#666666] dark:text-[#B3B3B3] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FDBA74]" />
                <span>Updated: {new Date(lastUpdated).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
              </span>
            )}

            <button
              type="button"
              onClick={() => fetchRoster()}
              disabled={isRefreshing || loading}
              aria-label="Refresh management roster"
              className="p-2 rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] transition-all"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin text-[#EA580C] dark:text-[#F97316]" : ""}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] p-4 rounded-2xl shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Search Box */}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#666666] dark:text-[#B3B3B3]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, role, floor..."
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] placeholder-[#666666] dark:placeholder-[#888888] focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
            />
          </div>

          {/* Role / Designation Filter */}
          <div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs sm:text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
            >
              <option value="ALL">All Designations</option>
              {distinctRoles.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </div>

          {/* Availability Filter */}
          <div>
            <select
              value={availabilityFilter}
              onChange={(e) => setAvailabilityFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs sm:text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
            >
              <option value="ALL">All Availability Statuses</option>
              <option value="ON_DUTY">On Duty</option>
              <option value="OFF_DUTY">Off Duty</option>
              <option value="ON_LEAVE">On Leave</option>
              <option value="EMERGENCY_ONLY">Emergency Only</option>
            </select>
          </div>
        </div>
      </div>

      {/* Roster Cards List */}
      {loading ? (
        <div className="p-12 text-center text-sm text-[#666666] dark:text-[#B3B3B3]">
          Loading published management roster...
        </div>
      ) : filteredEntries.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No Roster Entries Found"
          description={
            search || availabilityFilter !== "ALL" || roleFilter !== "ALL"
              ? "No staff members matched your filter criteria. Try clearing filters or searching for another term."
              : "No management roster is currently published for your assigned hostel. Staff contacts will appear here once published by hostel authorities."
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredEntries.map((staff) => {
            const badge = getAvailabilityBadge(staff.availabilityStatus);
            return (
              <div
                key={staff.id}
                className="bg-white dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] rounded-2xl p-5 shadow-sm space-y-3.5 flex flex-col justify-between hover:border-[#EA580C] dark:hover:border-[#F97316] transition-all"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="font-heading font-bold text-base text-[#262626] dark:text-[#FAFAFA]">
                        {staff.staffName}
                      </h2>
                      <div className="text-xs font-semibold text-[#EA580C] dark:text-[#FDBA74]">
                        {staff.designation}
                      </div>
                      <div className="text-[11px] text-[#666666] dark:text-[#B3B3B3]">
                        {staff.department}
                      </div>
                    </div>

                    <span
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  {/* Floor Coverage */}
                  {staff.floorCoverage && (
                    <div className="mt-3 text-xs text-[#262626] dark:text-[#FAFAFA] flex items-center gap-1.5 bg-[#FFF7F0] dark:bg-[#171717] px-2.5 py-1.5 rounded-xl border border-[#E7DDD5] dark:border-[#404040]">
                      <MapPin className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316] shrink-0" />
                      <span>Coverage: {staff.floorCoverage}</span>
                    </div>
                  )}

                  {/* Duty Hours & Days */}
                  <div className="mt-2.5 space-y-1 text-xs text-[#666666] dark:text-[#B3B3B3]">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FDBA74] shrink-0" />
                      <span>{staff.dutyDays}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FDBA74] shrink-0" />
                      <span>
                        {staff.dutyStartTime} – {staff.dutyEndTime} (Asia/Kolkata)
                      </span>
                    </div>
                  </div>
                </div>

                {/* Contact Actions */}
                <div className="pt-3 border-t border-[#E7DDD5] dark:border-[#404040] flex flex-wrap gap-2">
                  {staff.officialPhone && (
                    <a
                      href={`tel:${staff.officialPhone}`}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] hover:border-[#EA580C] dark:hover:border-[#F97316] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] transition-all"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
                      <span>{staff.officialPhone}</span>
                    </a>
                  )}

                  {staff.officialEmail && (
                    <a
                      href={`mailto:${staff.officialEmail}`}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] hover:border-[#EA580C] dark:hover:border-[#F97316] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] transition-all"
                    >
                      <Mail className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
                      <span>Email</span>
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
