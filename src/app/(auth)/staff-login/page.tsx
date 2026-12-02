"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ThemeToggle } from "@/components/ThemeProvider";
import {
  Wrench,
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";

export default function StaffLoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (!email.trim() || !password) {
      setErrorMessage("Please enter both institutional staff email and password.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          portal: "staff",
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMessage(data.error || "Authentication failed. Please verify staff credentials.");
        setLoading(false);
        return;
      }

      setSuccessMessage("Authority authorization verified. Redirecting to workspace...");
      setTimeout(() => {
        window.location.href = data.redirectTo || "/warden/dashboard";
      }, 500);
    } catch {
      setErrorMessage("Network error occurred. Please check your connection and retry.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-transparent flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Top Bar with Brand and Theme */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md px-4 flex items-center justify-between mb-4 relative z-10">
        <Link href="/" className="inline-flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-xl bg-[#EA580C] dark:bg-[#F97316] flex items-center justify-center text-white dark:text-[#171717] shadow-sm animate-logo-pulse group-hover:scale-105 transition-transform">
            <Wrench className="w-5 h-5 transition-transform group-hover:rotate-12" />
          </div>
          <span className="font-heading font-bold text-lg text-[#262626] dark:text-[#FAFAFA] group-hover:text-[#EA580C] dark:group-hover:text-[#FDBA74] transition-colors">
            HostelCare
          </span>
        </Link>
        <ThemeToggle />
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md px-4 relative z-10">
        <div className="bg-[#FFFFFF] dark:bg-[#262626] py-8 px-6 sm:px-10 shadow-xl shadow-orange-500/5 dark:shadow-none border border-[#E7DDD5] dark:border-[#404040] rounded-2xl relative overflow-hidden animate-fade-in-up">
          {/* Top accent badge */}
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#EA580C] via-[#FDBA74] to-[#EA580C]" />

          <div className="mb-6">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFEDD5] dark:bg-[#42210F] border border-[#FDBA74] dark:border-[#F97316]/40 text-[#9A3412] dark:text-[#FDBA74] text-xs font-semibold mb-3">
              <ShieldCheck className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
              <span>Institutional Authority & Staff</span>
            </div>
            <h2 className="text-2xl font-heading font-bold tracking-tight text-[#262626] dark:text-[#FAFAFA]">
              Staff / Warden Sign In
            </h2>
            <p className="mt-1 text-sm text-[#666666] dark:text-[#B3B3B3]">
              For Hostel Wardens, Supervisors, and Maintenance Technicians only.
            </p>
          </div>

          {/* Feedback Alerts */}
          {errorMessage && (
            <div
              role="alert"
              className="mb-5 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200 text-sm flex items-start gap-3 animate-fade-in-up"
            >
              <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-heading font-semibold">Authorization Denied</p>
                <p className="mt-0.5 text-xs sm:text-sm">{errorMessage}</p>
              </div>
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="mb-5 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200 text-sm flex items-start gap-3 animate-fade-in-up"
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <p className="font-heading font-semibold">{successMessage}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="staffEmail" className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                Institutional Staff Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#888888] dark:text-[#737373] absolute left-3 top-3 pointer-events-none transition-colors" />
                <input
                  id="staffEmail"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="warden@campus.edu or tech@campus.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFFFFF] dark:bg-[#1F1F1F] text-[#262626] dark:text-[#FAFAFA] placeholder-[#888888] dark:placeholder-[#737373] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:ring-2 focus:ring-[#EA580C]/20 dark:focus:ring-[#F97316]/20 transition-all duration-200"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="staffPassword" className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA]">
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs text-[#EA580C] dark:text-[#FDBA74] hover:underline transition-colors"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#888888] dark:text-[#737373] absolute left-3 top-3 pointer-events-none transition-colors" />
                <input
                  id="staffPassword"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-10 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFFFFF] dark:bg-[#1F1F1F] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:ring-2 focus:ring-[#EA580C]/20 dark:focus:ring-[#F97316]/20 transition-all duration-200"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-2.5 text-[#888888] hover:text-[#262626] dark:hover:text-[#FAFAFA] transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl font-heading font-semibold text-sm text-white dark:text-[#171717] bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#F97316] dark:hover:bg-[#FB923C] shadow-sm disabled:opacity-50 interactive-btn flex items-center justify-center gap-2"
              >
                {loading ? (
                  <span>Signing In...</span>
                ) : (
                  <>
                    <span>Sign In to Staff Portal</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </>
                )}
              </button>
            </div>
          </form>

          <div className="mt-6 pt-6 border-t border-[#E7DDD5] dark:border-[#333333] text-center">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EA580C] dark:text-[#FDBA74] hover:underline transition-colors"
            >
              <span>← Return to Student Login</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
