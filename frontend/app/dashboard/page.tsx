import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/roles";

// Post-login landing: send each role to its own dashboard.
export default async function DashboardIndex() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  redirect(ROLE_HOME[session.user.role] ?? ROLE_HOME.student);
}
