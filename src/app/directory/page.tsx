"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  Phone,
  Mail,
  ShieldAlert,
  Search,
  Clock,
  MapPin,
  Wrench,
  LayoutDashboard,
} from "lucide-react";
import { APP_CONFIG } from "@/lib/config";
import { ThemeToggle } from "@/components/ThemeProvider";

interface Hostel {
  id: string;
  name: string;
  code: string;
  type: string;
  totalFloors: number;
  description: string | null;
}

export default function DirectoryPage() {
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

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
        // Unauthenticated or network error: treat as guest
      } finally {
        setIsAuthChecked(true);
      }
    }
    checkSession();
  }, []);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/hostels");
        if (res.ok) {
          const data = await res.json();
          setHostels(data.hostels || []);
        }
      } catch (e) {
        // quiet
      } finally {
        setLoading(false);
      }
    }
    load();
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

  const filteredHostels = hostels.filter(
    (h) =>
      h.name.toLowerCase().includes(search.toLowerCase()) ||
      h.code.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-transparent text-[#262626] dark:text-[#FAFAFA] font-sans py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-8">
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
              href="/faq"
              className="text-xs font-semibold text-[#EA580C] dark:text-[#FDBA74] hover:underline"
            >
              Help & FAQs →
            </Link>
            <ThemeToggle />
          </div>
        </div>

        {/* Page Title */}
        <div className="text-center space-y-2.5">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] shadow-sm mb-1 animate-logo-pulse">
            <Building2 className="w-6 h-6" />
          </div>
          <h1 className="font-heading text-3xl font-extrabold text-[#262626] dark:text-[#FAFAFA] tracking-tight">
            Campus Hostel & Maintenance Directory
          </h1>
          <p className="text-xs sm:text-sm text-[#666666] dark:text-[#B3B3B3] max-w-xl mx-auto">
            Official residential contact points, warden administrative desks, maintenance duty cells, and institutional emergency contacts for {APP_CONFIG.institutionName}.
          </p>
        </div>

        {/* Emergency & Dispatch Callout Cards with Rotating Neon Borders */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Emergency Cell */}
          <div className="neon-border-card p-5 rounded-2xl bg-[#FFF1E6] dark:bg-[#42210F]/70 border border-[#EA580C]/40 dark:border-[#F97316]/40 shadow-sm space-y-3">
            <div className="flex items-center gap-2.5 text-[#EA580C] dark:text-[#FDBA74]">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <h3 className="font-heading font-bold text-sm">24/7 Security & Emergency Cell</h3>
            </div>
            <p className="text-xs text-[#666666] dark:text-[#B3B3B3] leading-relaxed">
              {APP_CONFIG.emergencyDesk} is staffed 24 hours daily for fire, flooding, medical, or electrical hazards.
            </p>
            <div className="pt-2 border-t border-[#E7DDD5] dark:border-[#404040] space-y-1.5 text-xs">
              <div className="flex items-center gap-2 font-mono font-semibold text-[#262626] dark:text-[#FAFAFA]">
                <Phone className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
                <span>{APP_CONFIG.emergencyContact}</span>
              </div>
              <div className="flex items-center gap-2 text-[#666666] dark:text-[#B3B3B3]">
                <Mail className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
                <span>{APP_CONFIG.emergencyEmail}</span>
              </div>
            </div>
          </div>

          {/* Maintenance Control Room */}
          <div className="neon-border-card p-5 rounded-2xl bg-white dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] shadow-sm space-y-3">
            <div className="flex items-center gap-2.5 text-[#EA580C] dark:text-[#FDBA74]">
              <Wrench className="w-5 h-5 shrink-0" />
              <h3 className="font-heading font-bold text-sm">Central Maintenance Dispatch Desk</h3>
            </div>
            <p className="text-xs text-[#666666] dark:text-[#B3B3B3] leading-relaxed">
              Coordinates plumbing, electrical grid repairs, and internet connectivity technician rosters.
            </p>
            <div className="pt-2 border-t border-[#E7DDD5] dark:border-[#404040] space-y-1.5 text-xs">
              <div className="flex items-center gap-2 font-semibold text-[#262626] dark:text-[#FAFAFA]">
                <Clock className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
                <span>Operating Hours: {APP_CONFIG.hostelOfficeHours}</span>
              </div>
              <div className="flex items-center gap-2 text-[#666666] dark:text-[#B3B3B3]">
                <Phone className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
                <span>Intercom Ext: 340 (Plumbing: 342 • Electrical: 341)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative max-w-md mx-auto">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#666666] dark:text-[#B3B3B3]" />
          <input
            type="text"
            placeholder="Search hostels..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] rounded-xl text-xs sm:text-sm text-[#262626] dark:text-[#FAFAFA] placeholder-[#666666] dark:placeholder-[#888888] shadow-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
          />
        </div>

        {/* Hostel Blocks Grid with Rotating Neon Borders */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {loading ? (
            <div className="col-span-2 text-center py-10 text-sm text-[#666666] dark:text-[#B3B3B3]">
              Loading campus hostel directory...
            </div>
          ) : filteredHostels.length === 0 ? (
            <div className="col-span-2 text-center py-10 text-sm text-[#666666] dark:text-[#B3B3B3]">
              No matching hostels found.
            </div>
          ) : (
            filteredHostels.map((h) => (
              <div
                key={h.id}
                className="neon-border-card bg-white dark:bg-[#262626] rounded-2xl p-5 border border-[#E7DDD5] dark:border-[#404040] shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-heading font-bold text-base text-[#262626] dark:text-[#FAFAFA]">
                      {h.name}
                    </h3>
                    <p className="text-xs text-[#EA580C] dark:text-[#FDBA74] font-mono mt-0.5">
                      Code: {h.code} • {h.type === "BOYS" ? "Boys Hostel" : "Girls Hostel"}
                    </p>
                  </div>
                  <span className="px-2.5 py-1 text-[10px] font-semibold rounded-full bg-[#FFF7F0] dark:bg-[#171717] border border-[#E7DDD5] dark:border-[#404040] text-[#262626] dark:text-[#FAFAFA]">
                    {h.totalFloors} Floors
                  </span>
                </div>

                {h.description && (
                  <p className="text-xs text-[#666666] dark:text-[#B3B3B3] leading-relaxed">
                    {h.description}
                  </p>
                )}

                <div className="pt-3 border-t border-[#E7DDD5] dark:border-[#404040] space-y-2 text-xs text-[#666666] dark:text-[#B3B3B3]">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316] shrink-0" />
                    <span>Warden Office: Ground Floor, Hostel Administration Desk</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316] shrink-0" />
                    <span>Hostel Caretaker Desk: Intercom Ext: 201</span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Bottom Helper Bar with Quick Return to Dashboard */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="space-y-0.5">
            <p className="font-heading font-semibold text-sm text-[#262626] dark:text-[#FAFAFA]">
              {isAuthenticated ? "Finished reviewing directory contacts?" : "Need to file a hostel complaint?"}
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
