import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { APP_CONFIG } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import { isEmailConfigured, sendEmail, buildPasswordResetEmail } from "@/lib/email";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`forgot-pw:${ip}`, 5, 60);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Too many password reset requests. Please wait ${limit.resetInSeconds} seconds.` },
        { status: 429 }
      );
    }

    const { email } = await req.json();

    if (!email) {
      return NextResponse.json(
        { error: "Email address is required." },
        { status: 400 }
      );
    }

    // Check if email provider is configured
    if (!isEmailConfigured()) {
      return NextResponse.json(
        {
          error: "Email delivery service is currently not configured on this campus instance (SMTP unset). Password reset emails cannot be delivered automatically. Please contact your hostel warden or campus IT administrator for credential recovery.",
          isEmailConfigured: false,
        },
        { status: 503 }
      );
    }

    // If configured, look up user and generate token
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (!user) {
      return NextResponse.json(
        { message: "If an account with that email exists, password reset instructions have been dispatched." },
        { status: 200 }
      );
    }

    // Generate reset token and store in DB
    const token = crypto.randomUUID();
    const expiry = new Date(Date.now() + 1000 * 60 * 60); // 1 hour
    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetPasswordToken: token,
        resetPasswordExpiry: expiry,
      },
    });

    const resetUrl = `${APP_CONFIG.siteUrl}/reset-password?token=${token}`;
    const { subject, html } = buildPasswordResetEmail(resetUrl, user.fullName);

    const emailRes = await sendEmail({
      to: user.email,
      subject,
      html,
      isSecurityEmail: true,
    });

    if (!emailRes.success) {
      return NextResponse.json(
        { error: emailRes.error || "Email delivery failed to connect to SMTP provider." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: "Password reset instructions have been dispatched to your institutional email.",
    });
  } catch (error) {
    console.error("Forgot password error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
