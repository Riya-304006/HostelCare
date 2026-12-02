import { NextRequest, NextResponse } from "next/server";
import { APP_CONFIG } from "@/lib/config";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isEmailConfigured, sendEmail, buildVerificationEmail } from "@/lib/email";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const token = searchParams.get("token");

  if (!token) {
    return NextResponse.json(
      { error: "Verification token is missing.", isEmailConfigured: isEmailConfigured() },
      { status: 400 }
    );
  }

  const user = await prisma.user.findFirst({
    where: {
      verificationToken: token,
      verificationTokenExpiry: { gt: new Date() },
    },
  });

  if (!user) {
    return NextResponse.json(
      { error: "Invalid or expired verification token." },
      { status: 400 }
    );
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      isEmailVerified: true,
      verificationToken: null,
      verificationTokenExpiry: null,
    },
  });

  return NextResponse.json({
    success: true,
    message: "Email address has been successfully verified.",
  });
}

export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isEmailConfigured()) {
    return NextResponse.json(
      {
        error: "Email delivery service is currently not configured on this campus instance (SMTP unset). Automated verification emails cannot be dispatched. Please contact the hostel administrative desk to verify your institutional record manually.",
        isEmailConfigured: false,
      },
      { status: 503 }
    );
  }

  // Generate new token
  const token = crypto.randomUUID();
  const expiry = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

  await prisma.user.update({
    where: { id: user.id },
    data: {
      verificationToken: token,
      verificationTokenExpiry: expiry,
    },
  });

  const verificationUrl = `${APP_CONFIG.siteUrl}/verify-email?token=${token}`;
  const { subject, html } = buildVerificationEmail(verificationUrl, user.fullName);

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
    success: true,
    message: "Verification email dispatched successfully.",
  });
}
