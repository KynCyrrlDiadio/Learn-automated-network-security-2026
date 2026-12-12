"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin, requireUser } from "@/lib/auth";
import { customerSchema, field, fieldErrors, type FieldErrors } from "@/lib/validation";

export type CustomerFormState = {
  ok: boolean;
  message: string;
  errors: FieldErrors;
};

/** STAFF: add a customer record. */
export async function createCustomer(
  _prev: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  await requireUser();

  const parsed = customerSchema.safeParse({
    name: field(formData, "name"),
    email: field(formData, "email")?.toLowerCase(),
    company: field(formData, "company"),
  });
  if (!parsed.success) {
    return { ok: false, message: "Please fix the highlighted fields.", errors: fieldErrors(parsed.error) };
  }

  const existing = await prisma.customer.findUnique({ where: { email: parsed.data.email } });
  if (existing) {
    return { ok: false, message: "", errors: { email: "A customer with this email already exists." } };
  }

  await prisma.customer.create({ data: parsed.data });
  revalidatePath("/dashboard/customers");
  return { ok: true, message: "Customer added.", errors: {} };
}

/** ADMIN only: deleting a customer also deletes their file records. */
export async function deleteCustomer(customerId: string) {
  await requireAdmin();
  await prisma.customer.deleteMany({ where: { id: customerId } });
  revalidatePath("/dashboard/customers");
}
