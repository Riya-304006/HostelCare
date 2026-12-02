"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Wrench,
  Zap,
  Droplets,
  Wifi,
  Home,
  Upload,
  X,
  FileText,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Calendar,
  Building,
  DoorClosed,
  Layers,
  ArrowRight,
  Clock,
  Sparkles,
  FileCheck,
  Video,
  Image as ImageIcon,
} from "lucide-react";
import { formatFileSize } from "@/lib/utils";
import { SessionUser } from "@/types";

interface StagedFile {
  id: string;
  file: File;
  previewUrl: string;
  isImage: boolean;
  isVideo: boolean;
  uploadedAttachmentId?: string;
}

interface SubmittedComplaintResult {
  id: string;
  complaintNumber: string;
  status: string;
  recordedLocation: string;
  submittedAt: string;
  detailsUrl: string;
}

export default function NewComplaintPage() {
  const router = useRouter();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);

  // Form Fields
  const [category, setCategory] = useState<
    "ELECTRICITY" | "PLUMBING" | "INTERNET" | "ROOM_FACILITIES"
  >("ROOM_FACILITIES");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  // Location fields
  const [locationType, setLocationType] = useState<"ROOM" | "SHARED">("ROOM");
  const [hostelId, setHostelId] = useState("");
  const [hostelName, setHostelName] = useState("");
  const [floorNumber, setFloorNumber] = useState("");
  const [roomNumber, setRoomNumber] = useState("");
  const [sharedFacilityType, setSharedFacilityType] = useState("Washroom");
  const [sharedAreaSpecifics, setSharedAreaSpecifics] = useState("");

  // Urgency & Scheduling
  const [urgency, setUrgency] = useState<"LOW" | "NORMAL" | "HIGH" | "URGENT">("NORMAL");
  const [preferredVisitTime, setPreferredVisitTime] = useState("");

  // Attachments
  const [stagedFiles, setStagedFiles] = useState<StagedFile[]>([]);
  const [uploadError, setUploadError] = useState("");
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Idempotency token to prevent double-submit
  const [idempotencyKey, setIdempotencyKey] = useState("");

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [submissionResult, setSubmissionResult] = useState<SubmittedComplaintResult | null>(null);

  // Initialize idempotency key and fetch student profile
  useEffect(() => {
    setIdempotencyKey(crypto.randomUUID());

    async function loadStudent() {
      try {
        const res = await fetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          if (data.user) {
            setUser(data.user);
            if (data.user.studentProfile) {
              setHostelId(data.user.studentProfile.hostelId);
              setHostelName(data.user.studentProfile.hostelName);
              setFloorNumber(data.user.studentProfile.floorNumber);
              setRoomNumber(data.user.studentProfile.roomNumber);
            }
          }
        }
      } catch (err) {
        console.error("Error loading user:", err);
      } finally {
        setLoadingUser(false);
      }
    }
    loadStudent();
  }, []);

  // Handle file staging and validation
  const handleFiles = (incomingFiles: FileList | null) => {
    if (!incomingFiles) return;
    setUploadError("");

    const maxAllowedCount = 5;
    const currentCount = stagedFiles.length;
    const newFilesArray = Array.from(incomingFiles);

    if (currentCount + newFilesArray.length > maxAllowedCount) {
      setUploadError(
        `Upload limit exceeded: You can attach at most ${maxAllowedCount} files in total. You currently have ${currentCount} staged.`
      );
      return;
    }

    const validNewStaged: StagedFile[] = [];

    for (const file of newFilesArray) {
      const mime = file.type.toLowerCase();
      const isImg = ["image/jpeg", "image/png", "image/webp"].includes(mime);
      const isVid = ["video/mp4", "video/webm"].includes(mime);

      if (!isImg && !isVid) {
        setUploadError(
          `Unsupported file format "${file.name}". Please upload JPEG, PNG, WebP images or MP4, WebM videos.`
        );
        continue;
      }

      // Check sizes: 10MB for image, 50MB for video
      const maxImageBytes = 10 * 1024 * 1024;
      const maxVideoBytes = 50 * 1024 * 1024;

      if (isImg && file.size > maxImageBytes) {
        setUploadError(`Image "${file.name}" exceeds the 10 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`);
        continue;
      }

      if (isVid && file.size > maxVideoBytes) {
        setUploadError(`Video "${file.name}" exceeds the 50 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`);
        continue;
      }

      const previewUrl = URL.createObjectURL(file);
      validNewStaged.push({
        id: crypto.randomUUID(),
        file,
        previewUrl,
        isImage: isImg,
        isVideo: isVid,
      });
    }

    setStagedFiles((prev) => [...prev, ...validNewStaged]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeStagedFile = (id: string) => {
    setStagedFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((f) => f.id !== id);
    });
  };

  // Submit Complaint or Save Draft
  const handleSubmit = async (isDraft = false) => {
    setErrorMessage("");
    setUploadError("");

    if (!isDraft) {
      if (!title.trim()) {
        setErrorMessage("Please enter a short descriptive title for the complaint.");
        return;
      }
      if (!description.trim()) {
        setErrorMessage("Please provide a detailed description of the maintenance issue.");
        return;
      }
      if (locationType === "SHARED" && !sharedAreaSpecifics.trim()) {
        setErrorMessage("Please specify shared location details (e.g. 2nd Floor West Wing Washroom).");
        return;
      }
    }

    setSubmitting(true);

    try {
      // Step 1: Upload staged files if any
      let uploadedAttachmentIds: string[] = [];

      if (stagedFiles.length > 0) {
        const formData = new FormData();
        stagedFiles.forEach((staged) => {
          formData.append("files", staged.file);
        });

        const uploadRes = await fetch("/api/attachments", {
          method: "POST",
          body: formData,
        });

        const uploadData = await uploadRes.json();
        if (!uploadRes.ok) {
          setErrorMessage(uploadData.error || "Failed to upload attachments. Please check sizes and formats.");
          setSubmitting(false);
          return;
        }

        uploadedAttachmentIds = uploadData.attachments.map((a: any) => a.id);
      }

      // Step 2: Submit Complaint
      const sharedAreaDetails =
        locationType === "SHARED"
          ? `${sharedFacilityType} - ${sharedAreaSpecifics.trim()}`
          : null;

      const res = await fetch("/api/complaints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          category,
          urgency,
          locationType,
          hostelId,
          floorNumber,
          roomNumber: locationType === "ROOM" ? roomNumber : null,
          sharedAreaDetails,
          preferredVisitTime: preferredVisitTime ? new Date(preferredVisitTime).toISOString() : null,
          attachmentIds: uploadedAttachmentIds,
          isDraft,
          idempotencyKey,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMessage(data.error || "Failed to record complaint.");
        setSubmitting(false);
        return;
      }

      // Successful registration
      setSubmissionResult(data.complaint);
    } catch {
      setErrorMessage("Network error occurred during submission. Please check connection.");
      setSubmitting(false);
    }
  };

  // If successfully submitted, display result view
  if (submissionResult) {
    return (
      <div className="max-w-2xl mx-auto py-8 font-sans">
        <div className="bg-[#FFFFFF] dark:bg-[#262626] p-8 sm:p-10 rounded-2xl border border-[#E7DDD5] dark:border-[#404040] shadow-xl text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-emerald-50 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-sm">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <div className="space-y-2">
            <span className="font-heading text-xs font-bold uppercase tracking-wider text-[#EA580C] dark:text-[#FDBA74]">
              Complaint Registered Successfully
            </span>
            <h1 className="font-heading text-3xl font-bold text-[#262626] dark:text-[#FAFAFA]">
              {submissionResult.complaintNumber}
            </h1>
            <p className="font-sans text-sm text-[#666666] dark:text-[#B3B3B3] max-w-md mx-auto">
              Your maintenance ticket has been registered in the campus queue. The hostel warden and maintenance team have been notified.
            </p>
          </div>

          {/* Details summary card */}
          <div className="p-5 rounded-xl bg-[#FFF7F0] dark:bg-[#171717] border border-[#E7DDD5] dark:border-[#404040] text-left space-y-3 text-xs sm:text-sm">
            <div className="flex justify-between items-center py-1 border-b border-[#E7DDD5] dark:border-[#404040]">
              <span className="text-[#666666] dark:text-[#B3B3B3]">Ticket ID</span>
              <span className="font-mono font-bold text-[#EA580C] dark:text-[#FDBA74]">
                {submissionResult.complaintNumber}
              </span>
            </div>

            <div className="flex justify-between items-center py-1 border-b border-[#E7DDD5] dark:border-[#404040]">
              <span className="text-[#666666] dark:text-[#B3B3B3]">Initial Status</span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400" />
                <span>Submitted</span>
              </span>
            </div>

            <div className="flex justify-between items-center py-1 border-b border-[#E7DDD5] dark:border-[#404040]">
              <span className="text-[#666666] dark:text-[#B3B3B3]">Recorded Location</span>
              <span className="font-medium text-[#262626] dark:text-[#FAFAFA] text-right">
                {submissionResult.recordedLocation}
              </span>
            </div>

            <div className="flex justify-between items-center py-1">
              <span className="text-[#666666] dark:text-[#B3B3B3]">Submission Timestamp</span>
              <span className="font-medium text-[#262626] dark:text-[#FAFAFA]">
                {new Date(submissionResult.submittedAt).toLocaleString("en-GB")}
              </span>
            </div>
          </div>

          {/* Action buttons */}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href={submissionResult.detailsUrl}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#EA580C] dark:bg-[#F97316] hover:opacity-95 text-white dark:text-[#171717] font-semibold text-sm shadow-sm transition-all flex items-center justify-center gap-2"
            >
              <span>View Complaint Details</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <Link
              href="/student/dashboard"
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#FFF7F0] hover:bg-[#FFEDD5] text-[#262626] dark:bg-[#171717] dark:hover:bg-[#42210F] dark:text-[#FAFAFA] border border-[#E7DDD5] dark:border-[#404040] font-semibold text-sm transition-all"
            >
              Return to Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 font-sans">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-[#262626] dark:text-[#FAFAFA]">
            Register Maintenance Complaint
          </h1>
          <p className="font-sans text-xs sm:text-sm text-[#666666] dark:text-[#B3B3B3]">
            Submit a repair request to your hostel authority. Attach diagnostic photos or videos to expedite technical resolution.
          </p>
        </div>
        <Link
          href="/student/dashboard"
          className="text-xs font-semibold text-[#EA580C] dark:text-[#FDBA74] hover:underline"
        >
          Cancel & Return
        </Link>
      </div>

      {/* Error alert */}
      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-900 text-rose-800 dark:text-rose-200 text-sm flex items-start gap-3"
        >
          <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Unable to Submit</p>
            <p className="text-xs sm:text-sm mt-0.5">{errorMessage}</p>
          </div>
        </div>
      )}

      <div className="bg-[#FFFFFF] dark:bg-[#262626] p-6 sm:p-8 rounded-2xl border border-[#E7DDD5] dark:border-[#404040] shadow-sm space-y-8">
        {/* 1. Category Selection */}
        <div className="space-y-3">
          <label className="block text-xs font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3]">
            1. Select Complaint Category *
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              {
                id: "ELECTRICITY",
                label: "Electricity",
                icon: Zap,
                desc: "Lighting, switches, fans, wiring",
                color: "text-amber-500",
              },
              {
                id: "PLUMBING",
                label: "Plumbing",
                icon: Droplets,
                desc: "Taps, leakages, geysers, drainage",
                color: "text-sky-500",
              },
              {
                id: "INTERNET",
                label: "Internet Connectivity",
                icon: Wifi,
                desc: "Wi-Fi signals, LAN ports, drops",
                color: "text-indigo-500",
              },
              {
                id: "ROOM_FACILITIES",
                label: "Room Facilities",
                icon: Home,
                desc: "Doors, locks, beds, chairs, desks",
                color: "text-[#EA580C] dark:text-[#F97316]",
              },
            ].map((cat) => {
              const Icon = cat.icon;
              const isSelected = category === cat.id;

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id as any)}
                  className={`p-4 rounded-xl border text-left transition-all relative ${
                    isSelected
                      ? "border-2 border-[#EA580C] dark:border-[#F97316] bg-[#FFEDD5] dark:bg-[#42210F] shadow-sm"
                      : "border-[#E7DDD5] dark:border-[#404040] hover:border-[#EA580C] dark:hover:border-[#F97316] bg-[#FFF7F0] dark:bg-[#171717]"
                  }`}
                >
                  <Icon className={`w-6 h-6 ${cat.color} mb-2`} />
                  <div className="font-heading font-bold text-sm text-[#262626] dark:text-[#FAFAFA]">
                    {cat.label}
                  </div>
                  <div className="text-[11px] text-[#666666] dark:text-[#B3B3B3] mt-0.5 leading-snug">
                    {cat.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Title & Description */}
        <div className="space-y-4">
          <label className="block text-xs font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3]">
            2. Problem Details *
          </label>

          <div>
            <label htmlFor="complaintTitle" className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
              Complaint Title *
            </label>
            <input
              id="complaintTitle"
              type="text"
              required
              placeholder="e.g. Ceiling fan speed regulator broken and buzzing"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] placeholder-[#666666]/60 dark:placeholder-[#B3B3B3]/60 focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none transition-colors"
            />
          </div>

          <div>
            <label htmlFor="complaintDesc" className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
              Detailed Description *
            </label>
            <textarea
              id="complaintDesc"
              rows={4}
              required
              placeholder="Describe the problem, when it started, and specific symptoms (e.g. spark, water dripping rate, error message)..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] placeholder-[#666666]/60 dark:placeholder-[#B3B3B3]/60 focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none transition-colors"
            />
          </div>
        </div>

        {/* 3. Location Details */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3]">
              3. Maintenance Location *
            </label>
            <span className="text-[11px] text-[#666666] dark:text-[#B3B3B3]">
              Recorded snapshot preserved on complaint
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setLocationType("ROOM")}
              className={`p-4 rounded-xl border text-left transition-all ${
                locationType === "ROOM"
                  ? "border-2 border-[#EA580C] dark:border-[#F97316] bg-[#FFEDD5] dark:bg-[#42210F] text-[#9A3412] dark:text-[#FDBA74]"
                  : "border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA]"
              }`}
            >
              <div className="flex items-center gap-2">
                <DoorClosed className="w-4 h-4 text-[#EA580C] dark:text-[#F97316]" />
                <span className="font-semibold">My Assigned Room</span>
              </div>
              <div className="text-xs font-normal text-[#666666] dark:text-[#B3B3B3] mt-1">
                {hostelName || "Hostel"} • Floor: {floorNumber} • Room: {roomNumber}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setLocationType("SHARED")}
              className={`p-4 rounded-xl border text-left transition-all ${
                locationType === "SHARED"
                  ? "border-2 border-[#EA580C] dark:border-[#F97316] bg-[#FFEDD5] dark:bg-[#42210F] text-[#9A3412] dark:text-[#FDBA74]"
                  : "border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA]"
              }`}
            >
              <div className="flex items-center gap-2">
                <Building className="w-4 h-4 text-[#EA580C] dark:text-[#F97316]" />
                <span className="font-semibold">Shared Hostel / Campus Facility</span>
              </div>
              <div className="text-xs font-normal text-[#666666] dark:text-[#B3B3B3] mt-1">
                Corridor, washroom, common room, dining hall, etc.
              </div>
            </button>
          </div>

          {/* If shared location selected */}
          {locationType === "SHARED" && (
            <div className="p-4 rounded-xl bg-[#FFF7F0] dark:bg-[#171717] border border-[#E7DDD5] dark:border-[#404040] space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sharedFacilityType" className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                    Facility Type *
                  </label>
                  <select
                    id="sharedFacilityType"
                    value={sharedFacilityType}
                    onChange={(e) => setSharedFacilityType(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFFFFF] dark:bg-[#262626] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                  >
                    <option value="Washroom">Common Washroom / Restroom</option>
                    <option value="Corridor / Stairway">Corridor / Stairway</option>
                    <option value="Common Room / TV Lounge">Common Room / TV Lounge</option>
                    <option value="Reading Room / Library">Reading Room / Study Hall</option>
                    <option value="Dining Hall / Mess">Dining Hall / Mess</option>
                    <option value="Water Cooler Station">Water Cooler / RO Station</option>
                    <option value="Other Shared Facility">Other Shared Area</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="sharedAreaSpecifics" className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
                    Specific Wing / Floor / Details *
                  </label>
                  <input
                    id="sharedAreaSpecifics"
                    type="text"
                    required
                    placeholder="e.g. 2nd Floor West Wing near Room 210"
                    value={sharedAreaSpecifics}
                    onChange={(e) => setSharedAreaSpecifics(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFFFFF] dark:bg-[#262626] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 4. Urgency & Visit Preference */}
        <div className="space-y-4">
          <label className="block text-xs font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3]">
            4. Urgency & Visit Preference
          </label>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              {
                id: "LOW",
                label: "Low",
                desc: "Minor, non-disruptive",
                color: "hover:border-neutral-400",
                activeClass: "border-2 border-neutral-600 dark:border-neutral-400 bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white",
              },
              {
                id: "NORMAL",
                label: "Normal",
                desc: "Standard daily issue",
                color: "hover:border-blue-400",
                activeClass: "border-2 border-blue-500 bg-blue-50 dark:bg-blue-950/70 text-blue-900 dark:text-blue-200",
              },
              {
                id: "HIGH",
                label: "High",
                desc: "Affecting study or comfort",
                color: "hover:border-amber-400",
                activeClass: "border-2 border-amber-500 bg-amber-50 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200",
              },
              {
                id: "URGENT",
                label: "Urgent",
                desc: "Hazard, power loss, flood",
                color: "hover:border-rose-400",
                activeClass: "border-2 border-rose-500 bg-rose-50 dark:bg-rose-950/70 text-rose-900 dark:text-rose-200",
              },
            ].map((u) => {
              const isSelected = urgency === u.id;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setUrgency(u.id as any)}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    isSelected
                      ? `${u.activeClass} font-semibold ring-1 ring-[#EA580C]`
                      : `border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#666666] dark:text-[#B3B3B3] ${u.color}`
                  }`}
                >
                  <div className="text-sm font-bold text-[#262626] dark:text-[#FAFAFA]">{u.label}</div>
                  <div className="text-[11px] opacity-80 mt-0.5">{u.desc}</div>
                </button>
              );
            })}
          </div>

          <div>
            <label htmlFor="preferredTime" className="block text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] mb-1">
              Optional Preferred Technician Visit Date/Time
            </label>
            <div className="relative max-w-sm">
              <Calendar className="w-4 h-4 text-[#EA580C] dark:text-[#F97316] absolute left-3 top-3 pointer-events-none" />
              <input
                id="preferredTime"
                type="datetime-local"
                value={preferredVisitTime}
                onChange={(e) => setPreferredVisitTime(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFF7F0] dark:bg-[#171717] text-[#262626] dark:text-[#FAFAFA] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none transition-colors"
              />
            </div>
            <p className="mt-1 text-[11px] text-[#666666] dark:text-[#B3B3B3]">
              Technicians will endeavor to schedule repair visits around this preference during standard hostel maintenance hours.
            </p>
          </div>
        </div>

        {/* 5. Media Uploads (Photos & Videos) */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#666666] dark:text-[#B3B3B3]">
              5. Photo & Video Attachments (Optional)
            </label>
            <span className="text-[11px] text-[#666666] dark:text-[#B3B3B3]">
              Max 5 files • Up to 10MB per image, 50MB per video
            </span>
          </div>

          {/* Actionable upload error */}
          {uploadError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-900 text-rose-800 dark:text-rose-200 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <span>{uploadError}</span>
            </div>
          )}

          {/* Drag & Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragOver(false);
              handleFiles(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
              isDragOver
                ? "border-[#EA580C] dark:border-[#F97316] bg-[#FFEDD5] dark:bg-[#42210F]"
                : "border-[#E7DDD5] dark:border-[#404040] hover:border-[#EA580C] dark:hover:border-[#F97316] bg-[#FFF7F0] dark:bg-[#171717]"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
              onChange={(e) => handleFiles(e.target.files)}
              className="hidden"
            />
            <div className="w-12 h-12 rounded-2xl bg-[#FFEDD5] dark:bg-[#42210F] text-[#EA580C] dark:text-[#FDBA74] flex items-center justify-center mx-auto mb-3 shadow-sm">
              <Upload className="w-6 h-6" />
            </div>
            <p className="font-heading text-sm font-semibold text-[#262626] dark:text-[#FAFAFA]">
              Click to browse or drag and drop photos & videos
            </p>
            <p className="text-xs text-[#666666] dark:text-[#B3B3B3] mt-1">
              Supports JPEG, PNG, WebP (≤ 10MB) and MP4, WebM (≤ 50MB)
            </p>
          </div>

          {/* Staged file previews with removal */}
          {stagedFiles.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#262626] dark:text-[#FAFAFA]">
                Staged Files ({stagedFiles.length} of 5):
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {stagedFiles.map((staged) => (
                  <div
                    key={staged.id}
                    className="p-2.5 rounded-xl border border-[#E7DDD5] dark:border-[#404040] bg-[#FFFFFF] dark:bg-[#262626] flex items-center gap-3 relative shadow-sm"
                  >
                    {/* Thumbnail / Preview */}
                    <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#FFF7F0] dark:bg-[#171717] shrink-0 flex items-center justify-center border border-[#E7DDD5] dark:border-[#404040]">
                      {staged.isImage ? (
                        <img
                          src={staged.previewUrl}
                          alt={staged.file.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Video className="w-6 h-6 text-[#EA580C] dark:text-[#F97316]" />
                      )}
                    </div>

                    {/* File Meta */}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-[#262626] dark:text-[#FAFAFA] truncate">
                        {staged.file.name}
                      </div>
                      <div className="text-[11px] text-[#666666] dark:text-[#B3B3B3]">
                        {formatFileSize(staged.file.size)} • {staged.isImage ? "Image" : "Video"}
                      </div>
                    </div>

                    {/* Remove Button */}
                    <button
                      type="button"
                      onClick={() => removeStagedFile(staged.id)}
                      title="Remove file"
                      className="p-1 rounded-md text-[#666666] dark:text-[#B3B3B3] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Action Buttons: Submit Complaint & Save Draft */}
        <div className="pt-4 border-t border-[#E7DDD5] dark:border-[#404040] flex flex-col sm:flex-row items-center justify-between gap-4 font-sans">
          <button
            type="button"
            onClick={() => handleSubmit(true)}
            disabled={submitting}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-[#E7DDD5] dark:border-[#404040] hover:bg-[#FFEDD5] dark:hover:bg-[#42210F] text-[#262626] dark:text-[#FAFAFA] font-semibold text-sm transition-colors disabled:opacity-50"
          >
            {submitting ? "Processing..." : "Save as Draft"}
          </button>

          <button
            type="button"
            onClick={() => handleSubmit(false)}
            disabled={submitting}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#EA580C] dark:bg-[#F97316] hover:opacity-95 text-white dark:text-[#171717] font-semibold text-sm shadow-sm disabled:opacity-50 transition-all flex items-center justify-center gap-2"
          >
            {submitting ? (
              <span>Submitting Complaint...</span>
            ) : (
              <>
                <span>Submit Complaint</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
