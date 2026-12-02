import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function TechnicianLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/staff-login");
  }

  // Deny access to non-technicians
  if (user.role !== "TECHNICIAN" && user.role !== "ADMIN") {
    redirect("/staff-login");
  }

  return <>{children}</>;
}
