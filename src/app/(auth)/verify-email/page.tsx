"use client";

import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ThemeToggle } from "@/components/ThemeProvider";
import { Wrench, CheckCircle2, AlertCircle, AlertTriangle, ArrowLeft } from "lucide-react";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [loading, setLoading] = useState(Boolean(token));
  const [success, setSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isEmailConfigured, setIsEmailConfigured] = useState(true);

  useEffect(() => {
    async function verifyToken() {
      if (!token) {
        try {
          const res = await fetch("/api/auth/verify-email?token=");
          const data = await res.json();
          if (data.isEmailConfigured === false) {
            setIsEmailConfigured(false);
          }
        } catch {}
        return;
      }

      try {
        const res = await fetch(`/api/auth/verify-email?token=${encodeURIComponent(token)}`);
        const data = await res.json();
        if (res.ok) {
          setSuccess(true);
        } else {
          setErrorMessage(data.error || "Token is invalid or has expired.");
          if (data.isEmailConfigured === false) {
            setIsEmailConfigured(false);
          }
        }
      } catch {
        setErrorMessage("Network error during verification.");
      } finally {
        setLoading(false);
      }
    }
    verifyToken();
  }, [token]);

  return (
    <div className="bg-white dark:bg-[#262626] py-8 px-6 sm:px-10 shadow-xl border border-[#E7DDD5] dark:border-[#404040] rounded-3xl space-y-4">
      <h2 className="font-heading text-2xl font-bold tracking-tight text-[#262626] dark:text-[#FAFAFA]">
        Email Verification Status
      </h2>

      {loading ? (
        <div className="py-6 text-center text-sm text-[#666666] dark:text-[#B3B3B3]">
          Verifying your security token...
        </div>
      ) : success ? (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-sm flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Email Verified Successfully</p>
            <p className="mt-1 text-xs">
              Your institutional email has been verified. You now have full access to your hostel maintenance portal.
            </p>
          </div>
        </div>
      ) : !isEmailConfigured ? (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs sm:text-sm flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Email Delivery Unavailable</p>
            <p className="mt-1 leading-relaxed">
              Automated email dispatch is currently unconfigured (SMTP environment variables unset).
              Email verification cannot be sent automatically. For manual verification, contact your hostel warden.
            </p>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Verification Unsuccessful</p>
            <p className="mt-1 text-xs">{errorMessage || "No verification token provided."}</p>
          </div>
        </div>
      )}

      <div className="mt-6 pt-6 border-t border-[#E7DDD5] dark:border-[#404040] text-center">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EA580C] dark:text-[#FDBA74] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Student Sign In</span>
        </Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="min-h-screen bg-[#FFF7F0] dark:bg-[#171717] flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md px-4 flex items-center justify-between mb-4">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-[#EA580C] dark:bg-[#F97316] flex items-center justify-center text-white dark:text-[#171717] shadow-sm">
            <Wrench className="w-5 h-5" />
          </div>
          <span className="font-heading font-bold text-xl text-[#262626] dark:text-[#FAFAFA]">
            HostelCare
          </span>
        </Link>
        <ThemeToggle />
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md px-4">
        <Suspense fallback={<div className="p-8 text-center text-sm text-[#666666] dark:text-[#B3B3B3]">Checking verification token...</div>}>
          <VerifyEmailContent />
        </Suspense>
      </div>
    </div>
  );
}
