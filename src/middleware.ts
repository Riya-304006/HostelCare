import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "hostelcare-session-secret-change-in-production-32-bytes"
);
const COOKIE_NAME = "hostelcare_session";

interface SessionPayload {
  userId: string;
  email: string;
  role: string;
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const token = req.cookies.get(COOKIE_NAME)?.value;
  let session: SessionPayload | null = null;

  if (token) {
    try {
      const { payload } = await jwtVerify(token, JWT_SECRET);
      session = payload as unknown as SessionPayload;
    } catch {
      session = null;
    }
  }

  const isApiRequest = pathname.startsWith("/api/");
  const isJsonRequest = req.headers.get("accept")?.includes("application/json");

  // 1. Authority API Endpoints (/api/warden/*)
  if (pathname.startsWith("/api/warden")) {
    if (!session) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }
    if (session.role !== "WARDEN" && session.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: Access restricted to authorized hostel authorities" },
        { status: 403 }
      );
    }
    return NextResponse.next();
  }

  // 2. Authority Dashboard Pages (/warden/*)
  if (pathname.startsWith("/warden")) {
    if (!session) {
      if (isApiRequest || isJsonRequest) {
        return NextResponse.json(
          { error: "Authentication required" },
          { status: 401 }
        );
      }
      const loginUrl = new URL("/staff-login", req.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }

    // Role check: Students and non-wardens must NEVER access the Authority Dashboard
    if (session.role !== "WARDEN" && session.role !== "ADMIN") {
      if (isApiRequest || isJsonRequest) {
        return NextResponse.json(
          { error: "Forbidden: Access restricted to authorized hostel authorities" },
          { status: 403 }
        );
      }
      // Redirect students attempting to access authority URLs back to their student dashboard
      return NextResponse.redirect(new URL("/student/dashboard?denied=authority", req.url));
    }

    return NextResponse.next();
  }

  // 3. Maintenance Technician Dashboard Pages (/technician/*)
  if (pathname.startsWith("/technician")) {
    if (!session) {
      if (isApiRequest || isJsonRequest) {
        return NextResponse.json(
          { error: "Authentication required" },
          { status: 401 }
        );
      }
      const loginUrl = new URL("/staff-login", req.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (session.role !== "TECHNICIAN" && session.role !== "ADMIN") {
      if (isApiRequest || isJsonRequest) {
        return NextResponse.json(
          { error: "Forbidden: Access restricted to authorized technicians" },
          { status: 403 }
        );
      }
      return NextResponse.redirect(new URL("/student/dashboard?denied=technician", req.url));
    }

    return NextResponse.next();
  }

  // 4. Student Dashboard Pages (/student/*)
  if (pathname.startsWith("/student")) {
    if (!session) {
      if (isApiRequest || isJsonRequest) {
        return NextResponse.json(
          { error: "Authentication required" },
          { status: 401 }
        );
      }
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }

    // Wardens/Technicians entering student portal are routed to their appropriate dashboard
    if (session.role !== "STUDENT" && session.role !== "ADMIN") {
      if (session.role === "WARDEN") {
        return NextResponse.redirect(new URL("/warden/dashboard", req.url));
      }
      if (session.role === "TECHNICIAN") {
        return NextResponse.redirect(new URL("/technician/dashboard", req.url));
      }
    }

    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/warden/:path*",
    "/technician/:path*",
    "/student/:path*",
    "/api/warden/:path*",
  ],
};
