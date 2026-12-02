"use client";

import { useState } from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeProvider";
import { Wrench, Mail, AlertTriangle, ArrowLeft, CheckCircle2 } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [warningMessage, setWarningMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage("");
    setWarningMessage("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.isEmailConfigured === false) {
          setWarningMessage(data.error);
        } else {
          setWarningMessage(data.error || "Unable to process password reset request.");
        }
      } else {
        setMessage(data.message);
      }
    } catch {
      setWarningMessage("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF7F0] dark:bg-[#171717] flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md px-4 flex items-center justify-between mb-4">
        <Link href="/" className="inline-flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-[#EA580C] dark:bg-[#F97316] flex items-center justify-center text-white dark:text-[#171717] shadow-sm">
            <Wrench className="w-5 h-5" />
          </div>
          <span className="font-heading font-bold text-lg text-[#262626] dark:text-[#FAFAFA]">
            HostelCare
          </span>
        </Link>
        <ThemeToggle />
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-[#FFFFFF] dark:bg-[#262626] py-8 px-6 sm:px-10 shadow-xl border border-[#E7DDD5] dark:border-[#404040] rounded-2xl relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#EA580C] via-[#FDBA74] to-[#EA580C]" />

          <div className="mb-6">
            <h2 className="text-2xl font-heading font-bold tracking-tight text-[#262626] dark:text-[#FAFAFA]">
              Password Recovery
            </h2>
            <p className="mt-1 text-sm text-[#666666] dark:text-[#B3B3B3]">
              Enter your registered institutional email to request password reset instructions.
            </p>
          </div>

          {warningMessage && (
            <div
              role="alert"
              className="mb-5 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs sm:text-sm flex items-start gap-3"
            >
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-heading font-semibold">Email Delivery Notice</p>
                <p className="mt-1 leading-relaxed">{warningMessage}</p>
              </div>
            </div>
          )}

          {message && (
            <div
              role="status"
              className="mb-5 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200 text-sm flex items-start gap-3"
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <p className="font-heading font-semibold">{message}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="recoveryEmail" className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                Institutional Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#888888] dark:text-[#737373] absolute left-3 top-3 pointer-events-none" />
                <input
                  id="recoveryEmail"
                  name="recoveryEmail"
                  type="email"
                  required
                  placeholder="student@campus.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFFFFF] dark:bg-[#1F1F1F] text-[#262626] dark:text-[#FAFAFA] placeholder-[#888888] dark:placeholder-[#737373] focus:border-[#EA580C] dark:focus:border-[#F97316] transition-colors"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl font-heading font-semibold text-sm text-white dark:text-[#171717] bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#F97316] dark:hover:bg-[#FB923C] shadow-sm disabled:opacity-50 transition-all flex items-center justify-center gap-2"
              >
                {loading ? "Processing..." : "Request Reset Instructions"}
              </button>
            </div>
          </form>

          <div className="mt-6 pt-6 border-t border-[#E7DDD5] dark:border-[#333333] text-center">
            <Link
              href="/login"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C] dark:text-[#FDBA74] hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Sign In</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
