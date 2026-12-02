import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function WardenLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/staff-login");
  }

  // Deny access to students attempting direct access
  if (user.role !== "WARDEN" && user.role !== "ADMIN") {
    redirect("/student/dashboard");
  }

  return <>{children}</>;
}
