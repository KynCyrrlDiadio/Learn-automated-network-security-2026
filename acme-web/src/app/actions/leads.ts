"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { clientAddress, rateLimit } from "@/lib/rate-limit";
import {
  field,
  fieldErrors,
  leadSchema,
  leadStatusSchema,
  type FieldErrors,
} from "@/lib/validation";

export type LeadFormState = {
  ok: boolean;
  message: string;
  errors: FieldErrors;
};

/** PUBLIC: the contact form on the marketing site. No login required. */
export async function createLead(
  _prev: LeadFormState,
  formData: FormData,
): Promise<LeadFormState> {
  // Honeypot: real visitors never see or fill this field; simple bots do.
  if (field(formData, "website")) {
    return { ok: true, message: "Thanks — we'll be in touch shortly.", errors: {} };
  }

  const { allowed } = await rateLimit({
    name: "lead",
    key: await clientAddress(),
    limit: 5,
    windowSeconds: 60 * 10,
  });
  if (!allowed) {
    return {
      ok: false,
      message: "Too many submissions. Please try again in a few minutes.",
      errors: {},
    };
  }

  const parsed = leadSchema.safeParse({
    name: field(formData, "name"),
    email: field(formData, "email"),
    company: field(formData, "company"),
    message: field(formData, "message"),
  });
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please fix the highlighted fields.",
      errors: fieldErrors(parsed.error),
    };
  }

  await prisma.lead.create({ data: parsed.data });
  revalidatePath("/dashboard/leads");
  return { ok: true, message: "Thanks — we'll be in touch shortly.", errors: {} };
}

/** STAFF: move a lead through the pipeline. */
export async function updateLeadStatus(leadId: string, formData: FormData) {
  await requireUser();
  const status = leadStatusSchema.safeParse(formData.get("status"));
  if (!status.success) return;
  await prisma.lead.update({ where: { id: leadId }, data: { status: status.data } });
  revalidatePath("/dashboard/leads");
}
