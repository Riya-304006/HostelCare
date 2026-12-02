"use client";

import { useState, useEffect } from "react";
import {
  User,
  Mail,
  Building,
  DoorClosed,
  Layers,
  Phone,
  Bell,
  CheckCircle2,
  AlertCircle,
  ShieldAlert,
  Save,
  Info,
} from "lucide-react";

export default function StudentProfilePage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [user, setUser] = useState<any>(null);

  // Editable fields
  const [mobileNumber, setMobileNumber] = useState("");
  const [floorNumber, setFloorNumber] = useState("");
  const [roomNumber, setRoomNumber] = useState("");
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [inAppNotifications, setInAppNotifications] = useState(true);

  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    async function loadProfile() {
      try {
        setLoading(true);
        const res = await fetch("/api/profile");
        const data = await res.json();
        if (data.user) {
          setUser(data.user);
          setEmailNotifications(data.user.emailNotifications ?? true);
          setInAppNotifications(data.user.inAppNotifications ?? true);
          if (data.user.studentProfile) {
            setMobileNumber(data.user.studentProfile.mobileNumber || "");
            setFloorNumber(data.user.studentProfile.floorNumber || "Ground Floor");
            setRoomNumber(data.user.studentProfile.roomNumber || "");
          }
        }
      } catch (err) {
        console.error("Failed to load profile:", err);
      } finally {
        setLoading(false);
      }
    }
    loadProfile();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage("");
    setErrorMessage("");
    setSaving(true);

    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mobileNumber,
          floorNumber,
          roomNumber,
          emailNotifications,
          inAppNotifications,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || "Failed to update profile.");
      } else {
        setSuccessMessage(data.message || "Profile updated successfully!");
      }
    } catch {
      setErrorMessage("Network error while updating profile.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 text-center space-y-3 font-sans">
        <div className="w-8 h-8 border-3 border-[#EA580C] dark:border-[#F97316] border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm text-[#666666] dark:text-[#B3B3B3]">Loading student profile...</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 font-sans">
      <div>
        <h1 className="font-heading text-2xl font-bold tracking-tight text-[#262626] dark:text-[#FAFAFA]">
          Student Profile & Notification Preferences
        </h1>
        <p className="text-xs sm:text-sm text-[#666666] dark:text-[#B3B3B3] mt-1">
          Manage your contact information, room allocation, and maintenance communication alerts.
        </p>
      </div>

      {/* Critical Location Snapshot Notice */}
      <div className="p-4 rounded-2xl bg-[#FFF1E6] dark:bg-[#42210F]/70 border border-[#EA580C]/30 dark:border-[#F97316]/30 text-xs text-[#262626] dark:text-[#FAFAFA] flex items-start gap-3">
        <Info className="w-5 h-5 text-[#EA580C] dark:text-[#F97316] shrink-0 mt-0.5" />
        <div>
          <p className="font-heading font-bold text-sm text-[#EA580C] dark:text-[#FDBA74]">Location Snapshot Rule</p>
          <p className="mt-0.5 leading-relaxed text-[#666666] dark:text-[#B3B3B3]">
            Updating your room or floor number here updates your current active residence profile for future complaints.
            <strong className="text-[#262626] dark:text-[#FAFAFA]"> Previous complaints retain their immutable historical location snapshots</strong> as recorded at the time of submission.
          </p>
        </div>
      </div>

      {successMessage && (
        <div
          role="status"
          className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-sm flex items-start gap-3"
        >
          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <p className="font-medium">{successMessage}</p>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm flex items-start gap-3"
        >
          <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <p className="font-medium">{errorMessage}</p>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Read-only Academic Records */}
        <div className="bg-white dark:bg-[#262626] p-6 rounded-2xl border border-[#E7DDD5] dark:border-[#404040] shadow-sm space-y-4">
          <h2 className="font-heading text-xs font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] border-b border-[#E7DDD5] dark:border-[#404040] pb-2">
            Institutional Registration (Verified)
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
            <div>
              <span className="text-[#666666] dark:text-[#B3B3B3]">Full Name</span>
              <div className="font-semibold text-[#262626] dark:text-[#FAFAFA] mt-0.5">
                {user?.fullName}
              </div>
            </div>

            <div>
              <span className="text-[#666666] dark:text-[#B3B3B3]">Roll Number</span>
              <div className="font-mono font-bold text-[#EA580C] dark:text-[#FDBA74] mt-0.5">
                {user?.studentProfile?.rollNumber}
              </div>
            </div>

            <div>
              <span className="text-[#666666] dark:text-[#B3B3B3]">Institutional Email</span>
              <div className="font-medium text-[#262626] dark:text-[#FAFAFA] mt-0.5">
                {user?.email}
              </div>
            </div>

            <div>
              <span className="text-[#666666] dark:text-[#B3B3B3]">Hostel Residence</span>
              <div className="font-semibold text-[#262626] dark:text-[#FAFAFA] mt-0.5">
                {user?.studentProfile?.hostel?.name || "Assigned Hostel"} ({user?.studentProfile?.hostelType === "GIRLS" ? "Girls Hostel" : "Boys Hostel"})
              </div>
            </div>
          </div>
        </div>

        {/* Editable Residence Location */}
        <div className="bg-white dark:bg-[#262626] p-6 rounded-2xl border border-[#E7DDD5] dark:border-[#404040] shadow-sm space-y-4">
          <h2 className="font-heading text-xs font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] border-b border-[#E7DDD5] dark:border-[#404040] pb-2">
            Current Room Allocation & Contact
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="profileFloor" className="block text-xs font-semibold text-[#666666] dark:text-[#B3B3B3] mb-1">
                Floor Level
              </label>
              <select
                id="profileFloor"
                value={floorNumber}
                onChange={(e) => setFloorNumber(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
              >
                <option value="Ground Floor">Ground Floor</option>
                <option value="1st Floor">1st Floor</option>
                <option value="2nd Floor">2nd Floor</option>
                <option value="3rd Floor">3rd Floor</option>
                <option value="4th Floor">4th Floor</option>
              </select>
            </div>

            <div>
              <label htmlFor="profileRoom" className="block text-xs font-semibold text-[#666666] dark:text-[#B3B3B3] mb-1">
                Room Number
              </label>
              <input
                id="profileRoom"
                type="text"
                required
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                placeholder="e.g. A-204"
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] uppercase font-mono focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
              />
            </div>

            <div>
              <label htmlFor="profileMobile" className="block text-xs font-semibold text-[#666666] dark:text-[#B3B3B3] mb-1">
                Mobile / Intercom
              </label>
              <input
                id="profileMobile"
                type="text"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder="Intercom 204 or Mobile"
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
              />
            </div>
          </div>
        </div>

        {/* Notification Preferences */}
        <div className="bg-white dark:bg-[#262626] p-6 rounded-2xl border border-[#E7DDD5] dark:border-[#404040] shadow-sm space-y-4">
          <h2 className="font-heading text-xs font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] border-b border-[#E7DDD5] dark:border-[#404040] pb-2">
            Notification Preferences
          </h2>

          <div className="space-y-3">
            <label className="flex items-center justify-between p-3 rounded-xl border border-[#E7DDD5] dark:border-[#404040] hover:bg-[#FFF7F0] dark:hover:bg-[#171717] cursor-pointer transition-colors">
              <div>
                <div className="text-sm font-semibold text-[#262626] dark:text-[#FAFAFA]">
                  Email Notifications
                </div>
                <div className="text-xs text-[#666666] dark:text-[#B3B3B3]">
                  Receive email alerts on warden assignment, ETA updates, and repair completions (subject to campus SMTP).
                </div>
              </div>
              <input
                type="checkbox"
                checked={emailNotifications}
                onChange={(e) => setEmailNotifications(e.target.checked)}
                className="w-4 h-4 text-[#EA580C] dark:text-[#F97316] rounded focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl border border-[#E7DDD5] dark:border-[#404040] hover:bg-[#FFF7F0] dark:hover:bg-[#171717] cursor-pointer transition-colors">
              <div>
                <div className="text-sm font-semibold text-[#262626] dark:text-[#FAFAFA]">
                  In-App System Alerts
                </div>
                <div className="text-xs text-[#666666] dark:text-[#B3B3B3]">
                  Display dashboard banner reminders when complaints are awaiting verification or overdue.
                </div>
              </div>
              <input
                type="checkbox"
                checked={inAppNotifications}
                onChange={(e) => setInAppNotifications(e.target.checked)}
                className="w-4 h-4 text-[#EA580C] dark:text-[#F97316] rounded focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
              />
            </label>
          </div>
        </div>

        {/* Save button */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-[#EA580C] dark:bg-[#F97316] hover:opacity-95 text-white dark:text-[#171717] font-semibold text-sm shadow-sm disabled:opacity-50 transition-all flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? "Saving Changes..." : "Save Preferences"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
