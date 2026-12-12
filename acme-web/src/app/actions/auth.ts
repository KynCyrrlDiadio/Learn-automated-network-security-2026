"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { createSession, destroySession } from "@/lib/session";
import { clientAddress, rateLimit } from "@/lib/rate-limit";
import { field, loginSchema } from "@/lib/validation";

export type LoginState = { message: string };

// One message for every failure, so the form never reveals which emails exist.
const INVALID = "Invalid email or password.";

// Compared against when the email is unknown, so "no such user" takes about
// as long as "wrong password" and timing does not leak which accounts exist.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: field(formData, "email")?.toLowerCase(),
    password: formData.get("password"),
  });
  if (!parsed.success) return { message: INVALID };
  const { email, password } = parsed.data;

  // Limit by address AND by account: stops one machine guessing many
  // accounts, and many machines guessing one account.
  const address = await clientAddress();
  const [byAddress, byAccount] = await Promise.all([
    rateLimit({ name: "login-ip", key: address, limit: 10, windowSeconds: 900, failClosed: true }),
    rateLimit({ name: "login-acct", key: email, limit: 5, windowSeconds: 900, failClosed: true }),
  ]);
  if (!byAddress.allowed || !byAccount.allowed) {
    return { message: "Too many attempts. Please wait 15 minutes and try again." };
  }

  const user = await prisma.user.findUnique({ where: { email } });
  const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !matches) return { message: INVALID };

  await createSession(user.id);
  redirect("/dashboard");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
