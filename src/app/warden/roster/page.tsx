"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ThemeToggle } from "@/components/ThemeProvider";
import { NotificationBell } from "@/components/NotificationBell";
import {
  Users,
  PlusCircle,
  Edit2,
  Trash2,
  Clock,
  Calendar,
  Phone,
  Mail,
  MapPin,
  Building,
  CheckCircle2,
  AlertCircle,
  X,
  Search,
  Filter,
  ArrowLeft,
  Shield,
  RefreshCw,
} from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { RosterEntry, SessionUser, AvailabilityStatus } from "@/types";

export default function WardenRosterPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);

  const [entries, setEntries] = useState<RosterEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selectedHostelId, setSelectedHostelId] = useState<string>("ALL");
  const [availabilityFilter, setAvailabilityFilter] = useState<string>("ALL");

  // Modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<RosterEntry | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Form states
  const [formData, setFormData] = useState({
    staffName: "",
    designation: "",
    department: "",
    hostelId: "",
    floorCoverage: "",
    officialEmail: "",
    officialPhone: "",
    dutyDays: "Mon - Fri",
    dutyStartTime: "09:00",
    dutyEndTime: "17:00",
    availabilityStatus: "ON_DUTY" as AvailabilityStatus,
    effectiveStartDate: "",
    effectiveEndDate: "",
    isActive: true,
  });

  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Load User
  useEffect(() => {
    async function checkAuth() {
      try {
        const res = await fetch("/api/auth/me");
        if (!res.ok) {
          router.push("/staff-login?redirect=/warden/roster");
          return;
        }
        const data = await res.json();
        if (data.authenticated && data.user) {
          if (data.user.role !== "WARDEN" && data.user.role !== "ADMIN") {
            router.push("/staff-login");
            return;
          }
          setCurrentUser(data.user);
          if (data.user.wardenAssignments?.length > 0) {
            setFormData((prev) => ({
              ...prev,
              hostelId: data.user.wardenAssignments[0].hostelId,
            }));
          }
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoadingUser(false);
      }
    }
    checkAuth();
  }, [router]);

  // Load Roster
  const fetchRoster = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.append("search", search);
      if (selectedHostelId !== "ALL") params.append("hostelId", selectedHostelId);
      if (availabilityFilter !== "ALL") params.append("availability", availabilityFilter);
      params.append("includeInactive", "true");

      const res = await fetch(`/api/roster?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setEntries(data.entries || []);
        setLastUpdated(data.lastUpdated);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [search, selectedHostelId, availabilityFilter]);

  useEffect(() => {
    if (currentUser) {
      fetchRoster();
    }
  }, [currentUser, fetchRoster]);

  const openCreateModal = () => {
    setEditingEntry(null);
    setFormError(null);
    setFormSuccess(null);
    setFormData({
      staffName: "",
      designation: "",
      department: "Hostel Administration",
      hostelId: currentUser?.wardenAssignments?.[0]?.hostelId || "",
      floorCoverage: "All Floors",
      officialEmail: "",
      officialPhone: "",
      dutyDays: "Mon - Fri",
      dutyStartTime: "09:00",
      dutyEndTime: "17:00",
      availabilityStatus: "ON_DUTY",
      effectiveStartDate: "",
      effectiveEndDate: "",
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEditModal = (entry: RosterEntry) => {
    setEditingEntry(entry);
    setFormError(null);
    setFormSuccess(null);
    setFormData({
      staffName: entry.staffName,
      designation: entry.designation,
      department: entry.department,
      hostelId: entry.hostelId,
      floorCoverage: entry.floorCoverage || "",
      officialEmail: entry.officialEmail || "",
      officialPhone: entry.officialPhone || "",
      dutyDays: entry.dutyDays,
      dutyStartTime: entry.dutyStartTime,
      dutyEndTime: entry.dutyEndTime,
      availabilityStatus: entry.availabilityStatus,
      effectiveStartDate: entry.effectiveStartDate
        ? new Date(entry.effectiveStartDate).toISOString().split("T")[0]
        : "",
      effectiveEndDate: entry.effectiveEndDate
        ? new Date(entry.effectiveEndDate).toISOString().split("T")[0]
        : "",
      isActive: entry.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);

    try {
      const url = editingEntry ? `/api/roster/${editingEntry.id}` : "/api/roster";
      const method = editingEntry ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save roster entry.");
      }

      setFormSuccess(data.message || "Saved successfully!");
      setTimeout(() => {
        setModalOpen(false);
        fetchRoster();
      }, 500);
    } catch (err: any) {
      setFormError(err.message || "Failed to save roster entry.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/roster/${id}`, { method: "DELETE" });
      if (res.ok) {
        setDeleteConfirmId(null);
        fetchRoster();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const toggleActiveStatus = async (entry: RosterEntry) => {
    try {
      await fetch(`/api/roster/${entry.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !entry.isActive }),
      });
      fetchRoster();
    } catch (e) {
      console.error(e);
    }
  };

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

  if (loadingUser) {
    return (
      <div className="min-h-screen bg-[#FFF7F0] dark:bg-[#171717] flex items-center justify-center text-sm font-semibold text-[#262626] dark:text-[#FAFAFA]">
        Authenticating hostel authority...
      </div>
    );
  }

  const assignedHostels = currentUser?.wardenAssignments || [];

  return (
    <div className="min-h-screen bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] font-sans">
      {/* Top Header */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#101010]/95 backdrop-blur border-b border-[#E7DDD5] dark:border-[#404040] px-4 sm:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/warden/dashboard"
            className="p-2 rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] transition-colors"
            title="Back to Complaints Dashboard"
          >
            <ArrowLeft className="w-4 h-4 text-[#EA580C] dark:text-[#F97316]" />
          </Link>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#EA580C] dark:bg-[#F97316] flex items-center justify-center text-white dark:text-[#171717] font-bold shadow-sm">
              <Users className="w-4 h-4" />
            </div>
            <span className="font-heading font-bold text-base text-[#262626] dark:text-[#FAFAFA]">Management Roster</span>
          </div>
        </div>

        {/* Portal Nav Links */}
        <div className="flex items-center gap-2 sm:gap-4">
          <Link
            href="/warden/dashboard"
            className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] transition-colors"
          >
            Complaints
          </Link>
          <Link
            href="/warden/feedback"
            className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] transition-colors"
          >
            Student Feedback
          </Link>
          <NotificationBell />
          <ThemeToggle />
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Banner Card */}
        <div className="bg-white dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] p-6 rounded-2xl shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="font-heading text-2xl font-bold flex items-center gap-2 text-[#262626] dark:text-[#FAFAFA]">
              <span className="p-2 rounded-xl bg-[#FFF1E6] dark:bg-[#42210F] text-[#EA580C] dark:text-[#F97316]">
                <Users className="w-5 h-5" />
              </span>
              Staff Duty & Management Roster
            </h1>
            <p className="text-xs sm:text-sm text-[#666666] dark:text-[#B3B3B3] mt-1.5">
              Add and maintain staff duty hours, availability, and emergency contacts published to students of your assigned hostels.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="px-5 py-2.5 rounded-xl font-semibold text-xs bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-95 shadow-sm flex items-center gap-2 shrink-0 transition-all"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Add Staff Member</span>
          </button>
        </div>

        {/* Search & Filter Bar */}
        <div className="bg-white dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] p-4 rounded-2xl shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#666666] dark:text-[#B3B3B3] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search staff by name, role, floor..."
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] placeholder-[#666666] dark:placeholder-[#888888] focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
              />
            </div>

            <div>
              <select
                value={selectedHostelId}
                onChange={(e) => setSelectedHostelId(e.target.value)}
                className="w-full py-2 px-3 text-xs sm:text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
              >
                <option value="ALL">All Assigned Hostels</option>
                {assignedHostels.map((h) => (
                  <option key={h.hostelId} value={h.hostelId}>
                    {h.hostelName}
                  </option>
                ))}
              </select>
            </div>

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

        {/* Roster Entries Table / List */}
        {loading ? (
          <div className="p-12 text-center text-sm text-[#666666] dark:text-[#B3B3B3]">
            Loading management roster...
          </div>
        ) : entries.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No Staff Roster Entries Yet"
            description="Add caretakers, assistant wardens, and maintenance supervisors to publish their official contact details and duty schedules for students."
            action={
              <button
                type="button"
                onClick={openCreateModal}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] interactive-btn shadow-sm"
              >
                Add First Staff Member
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {entries.map((entry) => {
              const badge = getAvailabilityBadge(entry.availabilityStatus);
              return (
                <div
                  key={entry.id}
                  className={`bg-white dark:bg-[#262626] border rounded-2xl p-5 shadow-sm space-y-3 flex flex-col justify-between transition-all ${
                    entry.isActive
                      ? "border-[#E7DDD5] dark:border-[#404040]"
                      : "opacity-60 border-dashed border-[#E7DDD5] dark:border-[#404040]"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="font-heading font-bold text-base text-[#262626] dark:text-[#FAFAFA]">
                          {entry.staffName}
                        </h2>
                        <div className="text-xs font-semibold text-[#EA580C] dark:text-[#FDBA74]">
                          {entry.designation}
                        </div>
                        <div className="text-[11px] text-[#666666] dark:text-[#B3B3B3]">
                          {entry.department} • {entry.hostel?.name || "Hostel"}
                        </div>
                      </div>

                      <span
                        className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${
                          entry.isActive
                            ? badge.className
                            : "border-neutral-300 dark:border-neutral-700 text-neutral-500"
                        }`}
                      >
                        {entry.isActive ? badge.label : "INACTIVE"}
                      </span>
                    </div>

                    {entry.floorCoverage && (
                      <div className="mt-3 text-xs flex items-center gap-1.5 bg-[#FFF7F0] dark:bg-[#171717] px-2.5 py-1.5 rounded-xl border border-[#E7DDD5] dark:border-[#404040] text-[#262626] dark:text-[#FAFAFA]">
                        <MapPin className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
                        <span>{entry.floorCoverage}</span>
                      </div>
                    )}

                    <div className="mt-2.5 space-y-1 text-xs text-[#666666] dark:text-[#B3B3B3]">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FDBA74]" />
                        <span>{entry.dutyDays}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FDBA74]" />
                        <span>
                          {entry.dutyStartTime} – {entry.dutyEndTime} (Asia/Kolkata)
                        </span>
                      </div>
                      {entry.officialPhone && (
                        <div className="flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FDBA74]" />
                          <span>{entry.officialPhone}</span>
                        </div>
                      )}
                      {entry.officialEmail && (
                        <div className="flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FDBA74]" />
                          <span className="truncate">{entry.officialEmail}</span>
                        </div>
                      )}
                    </div>

                    {/* Audit Trail Info */}
                    <div className="mt-3 pt-2 border-t border-[#E7DDD5] dark:border-[#404040] text-[10px] text-[#666666] dark:text-[#888888]">
                      {entry.updatedBy ? (
                        <span>
                          Updated by {entry.updatedBy.fullName} on{" "}
                          {new Date(entry.updatedAt).toLocaleDateString()}
                        </span>
                      ) : (
                        <span>Added on {new Date(entry.createdAt).toLocaleDateString()}</span>
                      )}
                    </div>
                  </div>

                  {/* Authority Actions */}
                  <div className="pt-3 border-t border-[#E7DDD5] dark:border-[#404040] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleActiveStatus(entry)}
                      className="text-xs font-semibold px-2.5 py-1 rounded-lg border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F]"
                    >
                      {entry.isActive ? "Mark Inactive" : "Mark Active"}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(entry)}
                        className="p-1.5 rounded-lg border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F]"
                        title="Edit Staff Member"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#F97316]" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteConfirmId(entry.id)}
                        className="p-1.5 rounded-lg border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400"
                        title="Remove Staff Member"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Add / Edit Staff Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] w-full max-w-lg rounded-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E7DDD5] dark:border-[#404040] pb-3">
              <h2 className="font-heading font-bold text-base flex items-center gap-2 text-[#262626] dark:text-[#FAFAFA]">
                <Users className="w-5 h-5 text-[#EA580C] dark:text-[#F97316]" />
                {editingEntry ? "Edit Roster Entry" : "Add Staff to Management Roster"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg border border-[#E7DDD5] dark:border-[#404040] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F]"
              >
                <X className="w-4 h-4 text-[#666666] dark:text-[#B3B3B3]" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 text-xs font-semibold text-rose-700 dark:text-rose-300">
                {formError}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4 text-xs font-sans">
              <div>
                <label className="block font-semibold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] mb-1">
                  Staff Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.staffName}
                  onChange={(e) => setFormData({ ...formData, staffName: e.target.value })}
                  placeholder="e.g. Dr. Rajesh Kumar, Mr. Ramesh Rao"
                  className="w-full p-2.5 rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] mb-1">
                    Designation / Role *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.designation}
                    onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                    placeholder="e.g. Chief Warden, Assistant Warden, Caretaker"
                    className="w-full p-2.5 rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
                  />
                </div>

                <div>
                  <label className="block font-semibold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] mb-1">
                    Department *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    placeholder="e.g. Hostel Administration, Estate Office"
                    className="w-full p-2.5 rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] mb-1">
                    Assigned Hostel *
                  </label>
                  <select
                    value={formData.hostelId}
                    onChange={(e) => setFormData({ ...formData, hostelId: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
                  >
                    {assignedHostels.map((h) => (
                      <option key={h.hostelId} value={h.hostelId}>
                        {h.hostelName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] mb-1">
                    Floor or Area Coverage
                  </label>
                  <input
                    type="text"
                    value={formData.floorCoverage}
                    onChange={(e) => setFormData({ ...formData, floorCoverage: e.target.value })}
                    placeholder="e.g. All Floors, Ground & 1st Floor"
                    className="w-full p-2.5 rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] mb-1">
                    Official Phone
                  </label>
                  <input
                    type="text"
                    value={formData.officialPhone}
                    onChange={(e) => setFormData({ ...formData, officialPhone: e.target.value })}
                    placeholder="e.g. +91 98765 43210"
                    className="w-full p-2.5 rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
                  />
                </div>

                <div>
                  <label className="block font-semibold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] mb-1">
                    Official Email
                  </label>
                  <input
                    type="email"
                    value={formData.officialEmail}
                    onChange={(e) => setFormData({ ...formData, officialEmail: e.target.value })}
                    placeholder="e.g. warden@iiitdwd.ac.in"
                    className="w-full p-2.5 rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] mb-1">
                    Duty Days *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.dutyDays}
                    onChange={(e) => setFormData({ ...formData, dutyDays: e.target.value })}
                    placeholder="e.g. Mon - Fri, All Days"
                    className="w-full p-2.5 rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
                  />
                </div>

                <div>
                  <label className="block font-semibold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] mb-1">
                    Start Time *
                  </label>
                  <input
                    type="time"
                    required
                    value={formData.dutyStartTime}
                    onChange={(e) => setFormData({ ...formData, dutyStartTime: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
                  />
                </div>

                <div>
                  <label className="block font-semibold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] mb-1">
                    End Time *
                  </label>
                  <input
                    type="time"
                    required
                    value={formData.dutyEndTime}
                    onChange={(e) => setFormData({ ...formData, dutyEndTime: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3] mb-1">
                  Availability Status *
                </label>
                <select
                  value={formData.availabilityStatus}
                  onChange={(e) =>
                    setFormData({ ...formData, availabilityStatus: e.target.value as AvailabilityStatus })
                  }
                  className="w-full p-2.5 rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:outline-none focus:ring-2 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
                >
                  <option value="ON_DUTY">On Duty</option>
                  <option value="OFF_DUTY">Off Duty</option>
                  <option value="ON_LEAVE">On Leave</option>
                  <option value="EMERGENCY_ONLY">Emergency Only</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E7DDD5] dark:border-[#404040]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl font-semibold border border-[#E7DDD5] dark:border-[#404040] text-[#262626] dark:text-[#FAFAFA] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl font-semibold bg-[#EA580C] dark:bg-[#F97316] text-white dark:text-[#171717] hover:opacity-95 shadow-sm disabled:opacity-50"
                >
                  {saving ? "Saving..." : editingEntry ? "Save Changes" : "Add to Roster"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#262626] border border-[#E7DDD5] dark:border-[#404040] w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-4">
            <h3 className="font-heading font-bold text-base text-[#262626] dark:text-[#FAFAFA]">
              Confirm Staff Member Removal
            </h3>
            <p className="text-xs text-[#666666] dark:text-[#B3B3B3]">
              Are you sure you want to remove this staff member from the management roster? This will unpublish their contacts from the student portal.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-[#E7DDD5] dark:border-[#404040] text-[#262626] dark:text-[#FAFAFA] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDelete(deleteConfirmId)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white"
              >
                Yes, Remove Staff
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
