# HostelCare — Campus Complaint & Maintenance System
**Comprehensive Production System: Full Lifecycle Maintenance, State Machine, In-App & Email Notifications, Verification & Ratings, Authority & Technician Dashboards, Interface Enhancements & Security**

HostelCare is an enterprise-grade campus residential operations platform designed for university hostels. It streamlines maintenance reporting, automated technician dispatch, resolution verification, and institutional oversight.

---

## Architecture & Technology Stack

- **Framework**: Next.js 14 (App Router) with TypeScript
- **Styling & Design System**: Tailwind CSS (Navy `#0f172a`, Teal `#0d9488`, Slate `#f8fafc` palette) with accessible light/dark theme persistence
- **Database & Relational ORM**: SQLite relational storage powered by Prisma ORM (`prisma/schema.prisma`)
- **Authentication & Sessions**: Signed JSON Web Tokens (`jose`) in HttpOnly Lax session cookies with Bcrypt password hashing
- **File Storage**: Private filesystem directory (`private_uploads/`) protected by server-side authorization checks (no direct URL exposure)
- **Timezone & Locale**: Institutional standard `Asia/Kolkata` (`en-IN`) formatting across all timestamps, countdowns, and export files
- **Icons**: Lucide Icons
- **Email Delivery**: Modular SMTP email transport (`nodemailer`) with automatic detection, security email separation, and honest delivery indicators

---

## Complete Features Implemented

### 1. In-App Notifications & Notification Center
- **Notification Bell & Counter**: Live badge counter displaying unread notifications with animated indicators in desktop and mobile headers.
- **Notification Center**: Dropdown drawer with:
  - Role-specific event grouping (Status changes, Assignments, Verification Requests, Overdue notices, and Reminders).
  - Quick action: "Mark as read" per item and "Mark all as read" button.
  - Direct deep-links to linked complaints with server authorization checks.
- **Event Triggers**:
  - *Students notified*: Complaint submission confirmation, technician assignment, work commenced, public progress updates from staff, estimate changes, overdue warnings, work marked resolved, and closure.
  - *Wardens notified*: New complaints logged, reopened complaints awaiting reassignment, overdue tickets, technician requests to revise estimates, and feedback submissions.
  - *Technicians notified*: Work order assignments, reassignment, student replies, and reopening of tickets previously serviced.
- **Deduplication & Policy**:
  - Deduplication key (`dedupKey`) prevents duplicate notification rows during network retries.
  - **Overdue Alert Policy**: Throttled to at most once per 24 hours per complaint to prevent alert spamming.

### 2. Configurable Email Notifications
- **SMTP Transport**: Integrates configurable campus email servers via `nodemailer` (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`).
- **Templates**: Branded HTML and plaintext templates for Account Verification, Password Reset, Complaint Submission Confirmation, Status Updates, and Resolution Verification Requests.
- **Honest Delivery Indication**:
  - If SMTP credentials are unset or incomplete, the application accurately indicates that email delivery is unavailable without throwing errors or simulating fake success.
  - In-app notifications continue to work seamlessly regardless of email configuration.
- **Security Separation**: Account verification and password reset emails are treated as critical security messages and dispatched regardless of optional marketing or alert preferences.

### 3. Student Verification & Optional Maintenance Feedback
- **Verification Workflow**:
  - When work is marked `RESOLVED`, students see prominent "Confirm Fixed & Close" and "Issue Not Fixed — Reopen" controls.
  - Technicians **cannot** close complaints on behalf of students.
- **Multi-Dimensional Feedback**:
  - 1–5 Stars for Overall Service Satisfaction.
  - Subscores (1–5): Quality of Repair, Timeliness, Staff Courtesy / Professionalism.
  - Optional written remarks.
- **Key Rules**:
  - Feedback is explicitly **optional** for closure ("Skip Feedback & Close" option provided).
  - Restricted strictly to the complaint owner.
  - Associated with the specific maintenance cycle (`cycleNumber`).
  - Reopening does not overwrite earlier cycle ratings.
  - Duplicate feedback submissions within the same cycle are rejected with HTTP 409 Conflict.
- **Warden Oversight**:
  - Real computed feedback averages (Overall, Quality, Timeliness, Courtesy) and total response counts displayed on the warden dashboard.
  - Meaningful empty state when no feedback has been submitted.

### 4. Interface Enhancements
- **Searchable FAQ / Help Page (`/faq`)**:
  - Instant client search across topics (WiFi, plumbing, estimates, reopening, escalation).
  - Categorized accordion controls explaining residential maintenance guidelines.
  - Emergency contact details clearly surfaced.
- **Hostel Contact Directory (`/directory`)**:
  - Configurable directory of active hostel blocks, warden administrative rooms, maintenance dispatch intercoms, and 24/7 emergency control desks.
- **Scheduled Maintenance Announcements**:
  - Targeted notices for specific hostel blocks or campus-wide (`Announcement` model).
  - Responsive banner displayed on student, warden, and technician dashboards.
  - Wardens can publish announcements directly for their assigned hostels.
- **Confirmation Dialogs**:
  - Confirmation modals before destructive or major workflow changes (Reopening, Closing, Draft Discard).
- **Accessible Inline Validation**:
  - Preserves entered form inputs across error states without refreshing or losing text.

### 5. Authority & Technician Dashboards with Analytics
- **Live Institutional Metrics**:
  - Counts by status, priority, and category.
  - Unassigned and reopened queues.
- **Documented Resolution Time Calculations**:
  - **Average Complaint Lifetime**: Elapsed hours from initial submission to final technician fix.
  - **Cycle Resolution Time**: Active technician duration per individual maintenance work order cycle.
  - Documented methodology surfaced directly on metrics cards.
- **Hostel-Scoped CSV Exports (`/api/warden/export`)**:
  - Scoped strictly to the warden's assigned hostels.
  - **CSV Formula Injection Sanitization**: All cells starting with dangerous triggers (`=`, `+`, `-`, `@`, `\t`, `\r`) are escaped with a leading single quote `'` (OWASP CSV Injection Standard).
  - Excludes internal staff notes to prevent confidential data leaks.

### 6. Security, Rate Limiting & Reliability
- **Strict Role Boundaries**:
  - Public registration (`/register`) is hard-coded to produce `STUDENT` accounts only.
  - Authority and technician roles are provisioned exclusively via administrative seeding and invite rosters.
- **Object-Level Access Control (IDOR Protection)**:
  - Students cannot access other students' complaints or private attachments (403 Forbidden).
  - Wardens cannot access complaints in hostels they are not assigned to (403 Forbidden).
  - Technicians cannot access work orders not assigned to them (403 Forbidden).
- **Rate Limiting (`src/lib/rateLimit.ts`)**:
  - Login attempts: max 20 per minute per IP.
  - Public registrations: max 10 per minute per IP.
  - Complaint submissions: max 15 per minute per student.
  - File uploads: max 25 per minute per user.
- **File Validation**:
  - Magic byte validation for JPEG (`FF D8 FF`), PNG (`89 50 4E 47`), WebP (`RIFF...WEBP`), MP4 (`ftyp`), and WebM (`1A 45 DF A3`).
  - Strict file count and size limits.
  - Private filesystem storage (`private_uploads/`).
- **Data Persistence**:
  - All data is stored persistently in SQLite (`dev.db`). No browser `localStorage` database simulation.

---

## Environment Variable Configuration

A template is provided in `.env.example`:

```env
# Database Connection (SQLite relational storage)
DATABASE_URL="file:./dev.db"

# Authentication & Session Security (minimum 32 characters in production)
JWT_SECRET="hostelcare-session-secret-change-in-production-32-bytes"

# Runtime Environment
NODE_ENV="development"

# Institutional Information & Emergency Contact Details
NEXT_PUBLIC_APP_NAME="HostelCare"
NEXT_PUBLIC_INSTITUTION_NAME="Campus Institute of Technology"
NEXT_PUBLIC_CAMPUS_EMERGENCY_DESK="Campus Central Security & Hostel Emergency Cell"
NEXT_PUBLIC_CAMPUS_EMERGENCY_CONTACT="Campus Control Room Intercom Ext: 100 / Institutional Security Desk"
NEXT_PUBLIC_CAMPUS_EMERGENCY_EMAIL="hostel-emergency@campus.edu"
NEXT_PUBLIC_HOSTEL_OFFICE_HOURS="Monday to Saturday: 08:00 AM – 08:00 PM"
NEXT_PUBLIC_APP_URL="http://localhost:3000"

# Attachment & Media Upload Limits
MAX_ATTACHMENT_COUNT=5
MAX_IMAGE_SIZE_MB=10
MAX_VIDEO_SIZE_MB=50

# Optional Email Delivery Configuration (Leave blank if SMTP is not configured)
# The system accurately reports email delivery unavailable when unset.
SMTP_HOST=""
SMTP_PORT="587"
SMTP_USER=""
SMTP_PASS=""
SMTP_FROM=""
```

---

## Local Setup & Running Instructions

### 1. Install Dependencies
```bash
npm install
```

### 2. Initialize Database & Push Migrations
```bash
npx prisma db push
npx prisma generate
```

### 3. Seed Initial Hostels, Wardens, Technicians & Sample Complaints
```bash
npm run db:seed
```

### 4. Start Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Automated Verification Suites

The system includes 3 automated test suites testing all real HTTP routes against SQLite:

```bash
# Run All 3 Suites Sequentially (117 checks)
npm run test:all

# Run Part 1 Foundation & Security Suite (30 checks)
npm run test:verify

# Run Part 2 Lifecycle & State Machine Suite (42 checks)
npm run test:part2

# Run Part 3 Complete E2E 20-Point Verification Suite (45 checks)
npm run test:part3
```

---

## Initial Provisioned Test Credentials

The database seeding script (`npm run db:seed`) creates the following initial accounts:

| Role | Email | Password | Scope / Details |
|---|---|---|---|
| **Student** | `student.priya@campus.edu` | `Campus@2026Secure` | Sarojini Naidu Hall, Room A-204 |
| **Warden (Girls)** | `warden.sarojini@campus.edu` | `Campus@2026Secure` | Assigned to Sarojini Naidu Hall |
| **Warden (Boys)** | `warden.aryabhata@campus.edu` | `Campus@2026Secure` | Assigned to Aryabhata Block |
| **Technician (Plumbing)** | `tech.plumbing@campus.edu` | `Campus@2026Secure` | Specialization: Plumbing (Intercom: 342) |
| **Technician (Electricity)** | `tech.electric@campus.edu` | `Campus@2026Secure` | Specialization: Electricity (Intercom: 341) |
| **Technician (Internet)** | `tech.network@campus.edu` | `Campus@2026Secure` | Specialization: Internet Connectivity (Intercom: 343) |

---

## Secure Initial Warden & Staff Provisioning

To prevent public registration of privileged accounts:
1. **Seeding Script**: Run `npm run db:seed` during initial deployment.
2. **Administrative Creation**: Future wardens and technicians can be provisioned using a secure Node script or directly inserted into the database with hashed passwords (`bcryptjs`).
3. **Database Relation**: Link the created warden user to their authorized hostel in `WardenHostelAssignment`.

---

## Role-Based Usage Guide

### For Students:
1. Sign up at `/register` or log in at `/login`.
2. Click **"Register Complaint"** to file an issue with pre-filled room details and optional media.
3. Track progress on the **Student Dashboard** (`/student/dashboard`) or **Complaint Details** page (`/student/complaints/[id]`).
4. Receive in-app notifications via the top bell icon.
5. When work is marked **Resolved**, inspect the fix and click **"Confirm Fixed & Close"** (with optional 1–5 star rating), or **"Issue Not Fixed — Reopen"**.

### For Hostel Wardens:
1. Log in via the **Staff / Authority Login** link (`/staff-login`).
2. Review unassigned complaints, filter by hostel block and floor, and assign technicians.
3. Determine or revise expected resolution dates with mandatory justification notes.
4. Review technician ETA requests and blocker events.
5. Publish maintenance announcements targeted to your hostel blocks.
6. Export authorized records to CSV with formula injection protection.

### For Maintenance Technicians:
1. Log in at `/staff-login`.
2. View active assignments on the **Technician Dashboard** (`/technician/dashboard`).
3. Filter by **"Today's Scheduled Visits"** to prioritize routine repairs.
4. Click **"Start Work"** to move the ticket to `IN_PROGRESS`.
5. Report diagnostic blockers or request an estimate revision if parts are delayed.
6. When repairs are completed, provide a mandatory resolution summary, optionally upload completion photo evidence, and click **"Mark Work Resolved"**.

---

## Complete 20-Point Verification Checklist (Part 3)

| # | Check Description | Status | Evidence / Notes |
|---|---|---|---|
| 1 | Student signup, verification check, and login | **PASSED** | Validates registration, roll number uniqueness, session cookies, and 503 honesty on unset email. |
| 2 | Student submits complaint without attachments | **PASSED** | Returns formatted sequential complaint ID (`HC-YYYY-XXXX`) and `SUBMITTED` status. |
| 3 | Student submits valid photos/videos | **PASSED** | Verified with magic bytes for JPEG, PNG, WebP, MP4, WebM. |
| 4 | Invalid uploads receive clear errors | **PASSED** | Executable `.exe` rejected with HTTP 400. |
| 5 | Warden assigns technician and sets estimate | **PASSED** | Sets resolution date, instructions, and moves status to `ASSIGNED`. |
| 6 | Technician starts work and posts progress update | **PASSED** | Status moves to `IN_PROGRESS`, public comment posted. |
| 7 | Student receives in-app notifications | **PASSED** | Notifications populated with unread count; mark read and mark all read tested. |
| 8 | Revised estimates appear in timeline | **PASSED** | History trail logs revisions with reasons in `ETAHistory`. |
| 9 | Technician marks work Resolved with summary | **PASSED** | Enforces mandatory resolution summary; status moves to `RESOLVED`. |
| 10 | Student closes complaint with or without feedback | **PASSED** | Closes complaint (`CLOSED`); records optional rating and prevents duplicate reviews (409). |
| 11 | Student reopens Resolved or Closed complaint | **PASSED** | Mandatory justification required; status moves to `REOPENED`. |
| 12 | New work cycle preserves all previous history | **PASSED** | Retains all work orders, audit logs, comments, attachments, and feedback. |
| 13 | Student A cannot access Student B's records or files | **PASSED** | Cross-student complaint queries and file downloads rejected with HTTP 403. |
| 14 | Technicians cannot access unassigned work | **PASSED** | Unassigned technician queries rejected with HTTP 403. |
| 15 | Wardens cannot access unauthorized hostels | **PASSED** | Foreign hostel warden queries and exports rejected with HTTP 403. |
| 16 | Public registration cannot create privileged accounts | **PASSED** | Injected `role: "ADMIN"` safely overridden to `STUDENT`. |
| 17 | Duplicate requests do not create duplicate complaints | **PASSED** | Idempotency key intercepts retries with `isDuplicatePrevented: true`. |
| 18 | Data persists after application restart | **PASSED** | Persistent records verified in SQLite database (`dev.db`). |
| 19 | Missing email configuration reported accurately | **PASSED** | Forgot password and verification return HTTP 503 without fake success. |
| 20 | Mobile layouts, directory, announcements, and CSV injection | **PASSED** | CSV cells sanitized with single quotes; directory and announcements operational. |

---

## Missing External Configuration

The application is completely functional and self-contained locally. The following external integrations require real credentials if desired in production:
1. **SMTP Mail Server**:
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`.
   - *Status*: If unconfigured, the application accurately indicates email delivery is unavailable while keeping all in-app notifications, complaint tracking, and workflows 100% operational.
2. **Production Domain & SSL**:
   - `NEXT_PUBLIC_APP_URL` (set to your institutional domain in production).
   - `JWT_SECRET` (generate a 32+ character random string in production).
