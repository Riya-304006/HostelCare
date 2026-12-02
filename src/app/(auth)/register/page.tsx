"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ThemeToggle } from "@/components/ThemeProvider";
import {
  Wrench,
  Eye,
  EyeOff,
  User,
  Mail,
  Lock,
  Layers,
  DoorClosed,
  Phone,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  ShieldAlert,
} from "lucide-react";

export default function StudentRegisterPage() {
  const router = useRouter();

  // Form fields
  const [fullName, setFullName] = useState("");
  const [rollNumber, setRollNumber] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [hostelType, setHostelType] = useState<"BOYS" | "GIRLS">("BOYS");
  const [floorNumber, setFloorNumber] = useState("Ground Floor");
  const [roomNumber, setRoomNumber] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");

  // UI state
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const handleHostelTypeChange = (type: "BOYS" | "GIRLS") => {
    setHostelType(type);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    // Client-side validation
    if (
      !fullName.trim() ||
      !rollNumber.trim() ||
      !email.trim() ||
      !password ||
      !passwordConfirm ||
      !floorNumber ||
      !roomNumber.trim()
    ) {
      setErrorMessage("Please complete all required fields marked with an asterisk (*).");
      return;
    }

    if (password !== passwordConfirm) {
      setErrorMessage("Passwords do not match. Please re-enter.");
      return;
    }

    if (password.length < 8) {
      setErrorMessage("Password must be at least 8 characters long.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          rollNumber,
          email,
          password,
          passwordConfirm,
          hostelType,
          floorNumber,
          roomNumber,
          mobileNumber,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMessage(data.error || "Registration failed. Please check your information.");
        setLoading(false);
        return;
      }

      setSuccessMessage("Account created successfully! Redirecting to student dashboard...");
      setTimeout(() => {
        router.push("/student/dashboard");
      }, 1200);
    } catch {
      setErrorMessage("Network error occurred. Please check your connection and retry.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF7F0] dark:bg-[#171717] flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      {/* Top Bar with Brand and Theme */}
      <div className="sm:mx-auto sm:w-full sm:max-w-2xl px-4 flex items-center justify-between mb-4">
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

      <div className="sm:mx-auto sm:w-full sm:max-w-2xl px-4">
        <div className="bg-[#FFFFFF] dark:bg-[#262626] py-8 px-6 sm:px-10 shadow-xl border border-[#E7DDD5] dark:border-[#404040] rounded-2xl relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#EA580C] via-[#FDBA74] to-[#EA580C]" />

          <div className="mb-6">
            <h2 className="text-2xl font-heading font-bold tracking-tight text-[#262626] dark:text-[#FAFAFA]">
              Student Registration
            </h2>
            <p className="mt-1 text-sm text-[#666666] dark:text-[#B3B3B3]">
              Create your student maintenance account. Public registration is restricted to campus residents.
            </p>
          </div>

          {/* Role Restriction Banner */}
          <div className="mb-6 p-3.5 rounded-xl bg-[#FFF1E6] dark:bg-[#1F1F1F] border border-[#FDBA74] dark:border-[#404040] text-xs text-[#262626] dark:text-[#FAFAFA] flex items-center gap-2.5">
            <ShieldAlert className="w-4 h-4 text-[#EA580C] dark:text-[#F97316] shrink-0" />
            <span>
              <strong>Student Portal:</strong> Hostel wardens and technicians are provisioned through institutional authorization. Staff should use the{" "}
              <Link href="/staff-login" className="underline font-semibold text-[#EA580C] dark:text-[#FDBA74] hover:opacity-90">
                Staff Login
              </Link>.
            </span>
          </div>

          {/* Feedback Alerts */}
          {errorMessage && (
            <div
              role="alert"
              className="mb-6 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200 text-sm flex items-start gap-3"
            >
              <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-heading font-semibold">Registration Incomplete</p>
                <p className="mt-0.5 text-xs sm:text-sm">{errorMessage}</p>
              </div>
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="mb-6 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200 text-sm flex items-start gap-3"
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-heading font-semibold">{successMessage}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Section 1: Personal & Academic Details */}
            <div className="space-y-4">
              <h3 className="text-xs font-heading font-bold uppercase tracking-wider text-[#EA580C] dark:text-[#FDBA74] border-b border-[#E7DDD5] dark:border-[#404040] pb-1">
                Academic & Personal Information
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="fullName" className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                    Full Name *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#888888] dark:text-[#737373] absolute left-3 top-3 pointer-events-none" />
                    <input
                      id="fullName"
                      name="fullName"
                      type="text"
                      required
                      placeholder="e.g. Priya Sharma"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFFFFF] dark:bg-[#1F1F1F] text-[#262626] dark:text-[#FAFAFA] placeholder-[#888888] dark:placeholder-[#737373] focus:border-[#EA580C] dark:focus:border-[#F97316] transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="rollNumber" className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                    Roll Number *
                  </label>
                  <input
                    id="rollNumber"
                    name="rollNumber"
                    type="text"
                    required
                    placeholder="e.g. 2023CS0142"
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFFFFF] dark:bg-[#1F1F1F] text-[#262626] dark:text-[#FAFAFA] placeholder-[#888888] dark:placeholder-[#737373] focus:border-[#EA580C] dark:focus:border-[#F97316] transition-colors uppercase font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="email" className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                    Institutional Email *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#888888] dark:text-[#737373] absolute left-3 top-3 pointer-events-none" />
                    <input
                      id="email"
                      name="email"
                      type="email"
                      required
                      placeholder="student@campus.edu"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFFFFF] dark:bg-[#1F1F1F] text-[#262626] dark:text-[#FAFAFA] placeholder-[#888888] dark:placeholder-[#737373] focus:border-[#EA580C] dark:focus:border-[#F97316] transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="mobileNumber" className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                    Mobile / Intercom (Optional)
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[#888888] dark:text-[#737373] absolute left-3 top-3 pointer-events-none" />
                    <input
                      id="mobileNumber"
                      name="mobileNumber"
                      type="tel"
                      placeholder="Intercom 204 or Mobile"
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFFFFF] dark:bg-[#1F1F1F] text-[#262626] dark:text-[#FAFAFA] placeholder-[#888888] dark:placeholder-[#737373] focus:border-[#EA580C] dark:focus:border-[#F97316] transition-colors"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Section 2: Hostel & Room Allocation */}
            <div className="space-y-4">
              <h3 className="text-xs font-heading font-bold uppercase tracking-wider text-[#EA580C] dark:text-[#FDBA74] border-b border-[#E7DDD5] dark:border-[#404040] pb-1">
                Hostel Residence Details
              </h3>

              {/* Hostel Type (Boys / Girls) */}
              <div>
                <label className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-2">
                  Hostel Type *
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleHostelTypeChange("BOYS")}
                    className={`py-2 px-3 text-sm font-medium rounded-xl border text-center transition-all ${
                      hostelType === "BOYS"
                        ? "bg-[#FFEDD5] dark:bg-[#42210F] border-2 border-[#EA580C] dark:border-[#F97316] text-[#9A3412] dark:text-[#FDBA74] font-semibold"
                        : "border-[#E7DDD5] dark:border-[#404040] text-[#666666] dark:text-[#B3B3B3] hover:bg-[#FFF1E6] dark:hover:bg-[#1F1F1F]"
                    }`}
                  >
                    Boys’ Hostel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleHostelTypeChange("GIRLS")}
                    className={`py-2 px-3 text-sm font-medium rounded-xl border text-center transition-all ${
                      hostelType === "GIRLS"
                        ? "bg-[#FFEDD5] dark:bg-[#42210F] border-2 border-[#EA580C] dark:border-[#F97316] text-[#9A3412] dark:text-[#FDBA74] font-semibold"
                        : "border-[#E7DDD5] dark:border-[#404040] text-[#666666] dark:text-[#B3B3B3] hover:bg-[#FFF1E6] dark:hover:bg-[#1F1F1F]"
                    }`}
                  >
                    Girls’ Hostel
                  </button>
                </div>
              </div>

              {/* Floor and Room Number */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="floorNumber" className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                    Floor Number (including Ground Floor) *
                  </label>
                  <div className="relative">
                    <Layers className="w-4 h-4 text-[#888888] dark:text-[#737373] absolute left-3 top-3 pointer-events-none" />
                    <select
                      id="floorNumber"
                      required
                      value={floorNumber}
                      onChange={(e) => setFloorNumber(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFFFFF] dark:bg-[#1F1F1F] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] transition-colors"
                    >
                      <option value="Ground Floor">Ground Floor</option>
                      <option value="1st Floor">1st Floor</option>
                      <option value="2nd Floor">2nd Floor</option>
                      <option value="3rd Floor">3rd Floor</option>
                      <option value="4th Floor">4th Floor</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="roomNumber" className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                    Room Number (e.g. G-012, A-204) *
                  </label>
                  <div className="relative">
                    <DoorClosed className="w-4 h-4 text-[#888888] dark:text-[#737373] absolute left-3 top-3 pointer-events-none" />
                    <input
                      id="roomNumber"
                      name="roomNumber"
                      type="text"
                      required
                      placeholder="e.g. A-204 or G-012"
                      value={roomNumber}
                      onChange={(e) => setRoomNumber(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFFFFF] dark:bg-[#1F1F1F] text-[#262626] dark:text-[#FAFAFA] placeholder-[#888888] dark:placeholder-[#737373] focus:border-[#EA580C] dark:focus:border-[#F97316] transition-colors uppercase font-mono"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Section 3: Password Security */}
            <div className="space-y-4">
              <h3 className="text-xs font-heading font-bold uppercase tracking-wider text-[#EA580C] dark:text-[#FDBA74] border-b border-[#E7DDD5] dark:border-[#404040] pb-1">
                Account Credentials
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="password" className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                    Password (Min 8 chars) *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#888888] dark:text-[#737373] absolute left-3 top-3 pointer-events-none" />
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      required
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-9 pr-10 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFFFFF] dark:bg-[#1F1F1F] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-2.5 text-[#888888] hover:text-[#262626] dark:hover:text-[#FAFAFA]"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="passwordConfirm" className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                    Confirm Password *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#888888] dark:text-[#737373] absolute left-3 top-3 pointer-events-none" />
                    <input
                      id="passwordConfirm"
                      name="passwordConfirm"
                      type={showConfirmPassword ? "text" : "password"}
                      required
                      placeholder="••••••••"
                      value={passwordConfirm}
                      onChange={(e) => setPasswordConfirm(e.target.value)}
                      className="w-full pl-9 pr-10 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFFFFF] dark:bg-[#1F1F1F] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-2.5 text-[#888888] hover:text-[#262626] dark:hover:text-[#FAFAFA]"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl font-heading font-semibold text-sm text-white dark:text-[#171717] bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#F97316] dark:hover:bg-[#FB923C] shadow-sm disabled:opacity-50 transition-all flex items-center justify-center gap-2"
              >
                {loading ? (
                  <span>Creating Student Account...</span>
                ) : (
                  <>
                    <span>Complete Registration</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>

          <div className="mt-6 pt-6 border-t border-[#E7DDD5] dark:border-[#333333] text-center text-xs text-[#666666] dark:text-[#B3B3B3]">
            Already registered?{" "}
            <Link href="/login" className="font-semibold text-[#EA580C] dark:text-[#FDBA74] hover:underline">
              Log in to your account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
