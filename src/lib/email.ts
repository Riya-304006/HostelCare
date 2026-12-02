import nodemailer from "nodemailer";
import { APP_CONFIG } from "./config";

export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  isSecurityEmail?: boolean; // If true, ignores optional preference (e.g. password reset / verification)
  userPrefersEmail?: boolean; // From user profile
}

export interface EmailResult {
  success: boolean;
  deliveryUnavailable?: boolean;
  messageId?: string;
  error?: string;
}

/**
 * Checks if the campus SMTP provider is properly configured via environment variables.
 */
export function isEmailConfigured(): boolean {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();

  return Boolean(host && user && pass);
}

/**
 * Get configured transporter or null if unconfigured
 */
function getTransporter() {
  if (!isEmailConfigured()) {
    return null;
  }

  const rawPort = process.env.SMTP_PORT?.trim();
  const port = rawPort ? parseInt(rawPort, 10) || 587 : 587;
  const secure = port === 465;

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST?.trim(),
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER?.trim(),
      pass: process.env.SMTP_PASS?.trim(),
    },
    // Prevent hanging connections
    connectionTimeout: 5000,
    greetingTimeout: 5000,
  });
}

/**
 * Sends an email using the configured SMTP transport.
 * If SMTP is unconfigured, cleanly returns deliveryUnavailable: true without throwing or claiming success.
 */
export async function sendEmail(options: EmailOptions): Promise<EmailResult> {
  const { to, subject, html, text, isSecurityEmail = false, userPrefersEmail = true } = options;

  // 1. Check if user opted out of optional complaint emails
  if (!isSecurityEmail && userPrefersEmail === false) {
    return {
      success: true,
      messageId: "skipped_user_preference",
    };
  }

  // 2. Check if SMTP credentials are provided
  if (!isEmailConfigured()) {
    return {
      success: false,
      deliveryUnavailable: true,
      error: "SMTP provider is not configured. Automated email delivery is unavailable.",
    };
  }

  try {
    const transporter = getTransporter();
    if (!transporter) {
      return {
        success: false,
        deliveryUnavailable: true,
        error: "SMTP transporter could not be initialized.",
      };
    }

    const fromAddress = process.env.SMTP_FROM || `"${APP_CONFIG.appName}" <no-reply@campus.edu>`;
    const info = await transporter.sendMail({
      from: fromAddress,
      to,
      subject: `[${APP_CONFIG.appName}] ${subject}`,
      html,
      text: text || html.replace(/<[^>]*>/g, ""),
    });

    return {
      success: true,
      messageId: info.messageId,
    };
  } catch (error: any) {
    // Log error safely without exposing passwords or private credentials
    console.warn(`[HostelCare Email] Failed to deliver email to ${to}: ${error?.message || error}`);
    return {
      success: false,
      deliveryUnavailable: false,
      error: error?.message || "Internal mail transfer error.",
    };
  }
}

// -------------------------------------------------------------
// Pre-built Branded HTML Email Templates
// -------------------------------------------------------------

export function buildVerificationEmail(verificationUrl: string, name: string): { subject: string; html: string } {
  return {
    subject: "Verify your institutional account",
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
        <h2 style="color: #0f172a; margin-top: 0;">Welcome to ${APP_CONFIG.appName}</h2>
        <p style="color: #334155; font-size: 15px;">Hello ${name},</p>
        <p style="color: #334155; font-size: 15px;">Please confirm your institutional email to activate your account for hostel maintenance and complaint reporting.</p>
        <div style="margin: 28px 0;">
          <a href="${verificationUrl}" style="background-color: #0d9488; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: 600; display: inline-block;">Verify Email Address</a>
        </div>
        <p style="color: #64748b; font-size: 13px;">If you did not create this account, please disregard this email.</p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
        <p style="color: #94a3b8; font-size: 12px;">${APP_CONFIG.institutionName} • ${APP_CONFIG.appName} Helpdesk</p>
      </div>
    `,
  };
}

export function buildPasswordResetEmail(resetUrl: string, name: string): { subject: string; html: string } {
  return {
    subject: "Password Reset Request",
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
        <h2 style="color: #0f172a; margin-top: 0;">Reset Your Password</h2>
        <p style="color: #334155; font-size: 15px;">Hello ${name},</p>
        <p style="color: #334155; font-size: 15px;">A password reset was requested for your ${APP_CONFIG.appName} account. Click below to securely choose a new password:</p>
        <div style="margin: 28px 0;">
          <a href="${resetUrl}" style="background-color: #0f172a; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: 600; display: inline-block;">Reset Password</a>
        </div>
        <p style="color: #64748b; font-size: 13px;">This link will expire in 1 hour. If you did not request this, please change your password or contact campus security.</p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
        <p style="color: #94a3b8; font-size: 12px;">${APP_CONFIG.institutionName} • Emergency Cell: ${APP_CONFIG.emergencyContact}</p>
      </div>
    `,
  };
}

export function buildComplaintStatusEmail(params: {
  complaintNumber: string;
  title: string;
  status: string;
  details: string;
  actionUrl: string;
}): { subject: string; html: string } {
  const { complaintNumber, title, status, details, actionUrl } = params;
  return {
    subject: `Complaint ${complaintNumber} Status: ${status}`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px;">
          <span style="font-size: 12px; font-weight: 700; color: #0d9488; letter-spacing: 0.05em; text-transform: uppercase;">${APP_CONFIG.appName} Update</span>
          <span style="font-size: 13px; font-family: monospace; background: #f1f5f9; padding: 4px 8px; border-radius: 6px;">${complaintNumber}</span>
        </div>
        <h3 style="color: #0f172a; margin-top: 0;">${title}</h3>
        <p style="color: #334155; font-size: 14px;">Status has been updated to: <strong style="color: #0d9488;">${status}</strong></p>
        <div style="background: #f8fafc; border-left: 4px solid #0d9488; padding: 12px 16px; margin: 16px 0; border-radius: 4px; font-size: 14px; color: #334155;">
          ${details}
        </div>
        <div style="margin: 24px 0;">
          <a href="${actionUrl}" style="background-color: #0f172a; color: #ffffff; padding: 10px 20px; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 14px; display: inline-block;">View Complaint Details</a>
        </div>
        <p style="color: #94a3b8; font-size: 12px; margin-top: 24px;">To adjust your email alert preferences, visit your profile in the student portal.</p>
      </div>
    `,
  };
}
