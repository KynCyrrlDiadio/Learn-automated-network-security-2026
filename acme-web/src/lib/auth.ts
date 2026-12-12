// Data Access Layer for authentication: the ONE place that turns a session
// cookie into a user. Pages and Server Actions call these; nothing else
// reads the session directly.
import "server-only";
import { redirect } from "next/navigation";
import { prisma } from "./prisma";
import { getSession } from "./session";

export type CurrentUser = {
  id: string;
  email: string;
  name: string | null;
  role: "ADMIN" | "STAFF";
};

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const { userId } = await getSession();
  if (!userId) return null;
  // select: never load passwordHash unless we are verifying a password.
  return prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, role: true },
  });
}

/** Use at the top of every protected page section and every Server Action. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "ADMIN") redirect("/dashboard");
  return user;
}
