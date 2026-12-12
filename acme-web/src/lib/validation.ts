// Input schemas. Everything arriving from a browser is untrusted until it
// has passed one of these — length caps included.
import { z } from "zod";

export const leadSchema = z.object({
  name: z.string().trim().min(1, "Please enter your name").max(100),
  email: z.email("Please enter a valid email").max(254),
  company: z.string().trim().max(100).optional(),
  message: z.string().trim().min(10, "Tell us a little more (10+ characters)").max(2000),
});

export const loginSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(200),
});

export const customerSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  email: z.email("Enter a valid email").max(254),
  company: z.string().trim().max(100).optional(),
});

export const leadStatusSchema = z.enum(["NEW", "CONTACTED", "QUALIFIED", "CLOSED"]);

export type FieldErrors = Record<string, string>;

/** First error message per field, for showing next to form inputs. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "form");
    if (!out[field]) out[field] = issue.message;
  }
  return out;
}

/** Read a form field as a string; empty optional fields become undefined. */
export function field(formData: FormData, name: string): string | undefined {
  const value = formData.get(name);
  if (typeof value !== "string") return undefined;
  return value.trim() === "" ? undefined : value;
}
