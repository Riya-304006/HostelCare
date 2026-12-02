"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ThemeToggle } from "@/components/ThemeProvider";
import { NotificationBell } from "@/components/NotificationBell";
import { APP_CONFIG } from "@/lib/config";
import { SessionUser } from "@/types";
import {
  Wrench,
  LayoutDashboard,
  PlusCircle,
  User,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  ShieldAlert,
  Building,
  Bell,
  HelpCircle,
  BookOpen,
  MessageSquareQuote,
  Users,
} from "lucide-react";

export default function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Load authenticated student
  useEffect(() => {
    async function loadUser() {
      try {
        const res = await fetch("/api/auth/me");
        if (!res.ok) {
          router.push(`/login?redirect=${encodeURIComponent(pathname)}`);
          return;
        }
        const data = await res.json();
        if (data.authenticated && data.user) {
          if (data.user.role !== "STUDENT" && data.user.role !== "ADMIN") {
            if (data.user.role === "WARDEN") router.push("/warden/dashboard");
            else if (data.user.role === "TECHNICIAN") router.push("/technician/dashboard");
            return;
          }
          setCurrentUser(data.user);
        } else {
          router.push(`/login?redirect=${encodeURIComponent(pathname)}`);
        }
      } catch (err) {
        console.error("Failed to load user:", err);
      } finally {
        setLoadingUser(false);
      }
    }
    loadUser();
  }, [pathname, router]);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch {
      router.push("/login");
    }
  };

  const navLinks = [
    {
      label: "Dashboard",
      href: "/student/dashboard",
      icon: LayoutDashboard,
    },
    {
      label: "Register Complaint",
      href: "/student/complaints/new",
      icon: PlusCircle,
      highlight: true,
    },
    {
      label: "Feedback",
      href: "/student/feedback",
      icon: MessageSquareQuote,
    },
    {
      label: "Management & Contacts",
      href: "/student/roster",
      icon: Users,
    },
    {
      label: "Profile & Settings",
      href: "/student/profile",
      icon: User,
    },
    {
      label: "Campus Directory",
      href: "/directory",
      icon: BookOpen,
    },
    {
      label: "Help & FAQs",
      href: "/faq",
      icon: HelpCircle,
    },
  ];

  if (loadingUser) {
    return (
      <div className="min-h-screen bg-transparent flex flex-col items-center justify-center">
        <div className="w-10 h-10 border-4 border-[#EA580C] dark:border-[#F97316] border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-sm font-heading font-semibold text-[#262626] dark:text-[#FAFAFA]">
          Loading student portal...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-transparent flex flex-col lg:flex-row text-[#262626] dark:text-[#FAFAFA]">
      {/* Mobile Top Navigation Bar */}
      <header className="lg:hidden sticky top-0 z-40 bg-[#FFFFFF]/95 dark:bg-[#171717]/95 backdrop-blur border-b border-[#E7DDD5] dark:border-[#404040] px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="p-2 rounded-xl text-[#262626] dark:text-[#FAFAFA] hover:bg-[#FFF1E6] dark:hover:bg-[#262626]"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
          <Link href="/student/dashboard" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#EA580C] dark:bg-[#F97316] flex items-center justify-center text-white dark:text-[#171717] font-bold shadow-sm">
              <Wrench className="w-4 h-4" />
            </div>
            <span className="font-heading font-bold text-base text-[#262626] dark:text-[#FAFAFA]">
              HostelCare
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <NotificationBell />
          <ThemeToggle />
          <button
            onClick={handleLogout}
            title="Sign Out"
            className="p-2 rounded-xl text-[#262626] dark:text-[#FAFAFA] hover:bg-[#FFF1E6] dark:hover:bg-[#262626]"
          >
            <LogOut className="w-5 h-5 text-[#EA580C] dark:text-[#F97316]" />
          </button>
        </div>
      </header>

      {/* Mobile Navigation Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex">
          <div className="w-72 max-w-full bg-[#262626] dark:bg-[#101010] text-[#FAFAFA] h-full p-5 flex flex-col justify-between shadow-2xl border-r border-[#404040]">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-[#404040]">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[#EA580C] dark:bg-[#F97316] flex items-center justify-center text-white dark:text-[#171717] font-bold">
                    <Wrench className="w-4 h-4" />
                  </div>
                  <span className="font-heading font-bold text-base text-white">
                    HostelCare
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1 rounded-lg hover:bg-[#333333]"
                >
                  <X className="w-5 h-5 text-white" />
                </button>
              </div>

              {/* Student info badge */}
              {currentUser && (
                <div className="my-4 p-3 rounded-xl bg-[#1F1F1F] border border-[#404040]">
                  <div className="font-heading font-semibold text-sm text-white">
                    {currentUser.fullName}
                  </div>
                  <div className="text-xs font-mono font-bold text-[#FDBA74]">
                    {currentUser.studentProfile?.rollNumber}
                  </div>
                  <div className="mt-1 text-[11px] text-[#B3B3B3]">
                    {currentUser.studentProfile?.hostelName} • Room {currentUser.studentProfile?.roomNumber}
                  </div>
                </div>
              )}

              {/* Navigation links */}
              <nav className="space-y-1.5 mt-2">
                {navLinks.map((link) => {
                  const Icon = link.icon;
                  const isActive = pathname === link.href;
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                        isActive
                          ? "bg-[#42210F] text-[#FDBA74] border-l-2 border-[#F97316] font-semibold"
                          : link.highlight
                          ? "bg-[#EA580C] text-white font-semibold dark:bg-[#F97316] dark:text-[#171717]"
                          : "text-[#B3B3B3] hover:text-white hover:bg-[#333333]"
                      }`}
                    >
                      <Icon className="w-5 h-5 shrink-0" />
                      <span>{link.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="pt-4 border-t border-[#404040]">
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-3 py-2 text-sm font-medium text-[#B3B3B3] hover:text-white hover:bg-[#333333] rounded-xl transition-colors"
              >
                <LogOut className="w-5 h-5 shrink-0 text-[#F97316]" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col justify-between sticky top-0 h-screen bg-[#262626] dark:bg-[#101010] text-[#FAFAFA] border-r border-[#333333] dark:border-[#404040] transition-all duration-300 z-30 ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
        <div>
          {/* Header */}
          <div className="h-16 px-4 flex items-center justify-between border-b border-[#333333] dark:border-[#262626]">
            {!collapsed && (
              <Link href="/student/dashboard" className="flex items-center gap-2.5 overflow-hidden">
                <div className="w-9 h-9 rounded-xl bg-[#EA580C] dark:bg-[#F97316] flex items-center justify-center text-white dark:text-[#171717] font-bold shrink-0 shadow-sm">
                  <Wrench className="w-5 h-5" />
                </div>
                <div className="overflow-hidden">
                  <div className="font-heading font-bold text-base text-white truncate">
                    HostelCare
                  </div>
                  <div className="text-[10px] text-[#FDBA74] font-bold uppercase tracking-wider truncate">
                    Student Portal
                  </div>
                </div>
              </Link>
            )}

            {collapsed && (
              <div className="mx-auto w-9 h-9 rounded-xl bg-[#EA580C] dark:bg-[#F97316] flex items-center justify-center text-white dark:text-[#171717] font-bold shrink-0">
                <Wrench className="w-5 h-5" />
              </div>
            )}

            <button
              type="button"
              onClick={() => setCollapsed(!collapsed)}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="p-1.5 rounded-lg text-[#B3B3B3] hover:text-white hover:bg-[#333333] transition-colors shrink-0"
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          {/* Student Profile Card (when expanded) */}
          {!collapsed && currentUser && (
            <div className="p-4 mx-3 my-3 rounded-xl bg-[#1F1F1F] dark:bg-[#1A1A1A] border border-[#3A3A3A] dark:border-[#333333] text-xs">
              <div className="font-heading font-semibold text-white truncate">
                {currentUser.fullName}
              </div>
              <div className="text-[#FDBA74] font-mono font-bold mt-0.5">
                {currentUser.studentProfile?.rollNumber}
              </div>
              <div className="mt-1 text-[#B3B3B3] truncate flex items-center gap-1">
                <Building className="w-3 h-3 shrink-0 text-[#F97316]" />
                <span>
                  {currentUser.studentProfile?.hostelName} • {currentUser.studentProfile?.roomNumber}
                </span>
              </div>
            </div>
          )}

          {/* Navigation Links */}
          <nav className="px-3 py-3 space-y-1.5">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = pathname === link.href;

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  title={collapsed ? link.label : undefined}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? "bg-[#42210F] text-[#FDBA74] border-l-2 border-[#F97316] font-semibold shadow-sm translate-x-0.5"
                      : link.highlight
                      ? "bg-[#EA580C] text-white font-semibold hover:bg-[#C2410C] dark:bg-[#F97316] dark:text-[#171717] dark:hover:bg-[#FB923C] interactive-btn shadow-sm"
                      : "text-[#B3B3B3] hover:text-white hover:bg-[#333333] hover:translate-x-1"
                  } ${collapsed ? "justify-center px-2" : ""}`}
                >
                  <Icon className={`w-5 h-5 shrink-0 ${isActive ? "text-[#FDBA74]" : ""}`} />
                  {!collapsed && <span>{link.label}</span>}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Footer actions: Theme toggle and Sign out */}
        <div className="p-3 border-t border-[#333333] dark:border-[#262626] space-y-1">
          <div className={`flex items-center ${collapsed ? "justify-center" : "justify-between"} px-1`}>
            {!collapsed && (
              <span className="text-xs font-semibold text-[#B3B3B3]">
                Appearance
              </span>
            )}
            <ThemeToggle />
          </div>

          <button
            type="button"
            onClick={handleLogout}
            title={collapsed ? "Sign Out" : undefined}
            className={`w-full flex items-center gap-3 px-3 py-2 text-xs font-semibold text-[#B3B3B3] hover:text-white hover:bg-[#333333] rounded-xl transition-colors ${
              collapsed ? "justify-center px-2" : ""
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0 text-[#F97316]" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 bg-transparent">
        {/* Institutional Info Header */}
        <div className="hidden lg:flex items-center justify-between px-8 py-2.5 bg-[#FFFFFF] dark:bg-[#1C1C1C] border-b border-[#E7DDD5] dark:border-[#404040] text-xs text-[#666666] dark:text-[#B3B3B3]">
          <div className="flex items-center gap-2">
            <Building className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
            <span className="font-heading font-medium text-[#262626] dark:text-[#FAFAFA]">
              {APP_CONFIG.institutionName} • Student Portal
            </span>
          </div>

          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 text-[#666666] dark:text-[#B3B3B3] font-medium">
              <ShieldAlert className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
              <span>Emergency Helpdesk: {APP_CONFIG.emergencyContact}</span>
            </span>
            <div className="h-4 w-px bg-[#E7DDD5] dark:bg-[#404040]" />
            <NotificationBell />
          </div>
        </div>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
