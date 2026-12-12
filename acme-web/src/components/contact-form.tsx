"use client";

import { useActionState } from "react";
import { createLead, type LeadFormState } from "@/app/actions/leads";
import { FormField, buttonClass } from "./form-field";

const initialState: LeadFormState = { ok: false, message: "", errors: {} };

export function ContactForm() {
  const [state, formAction, pending] = useActionState(createLead, initialState);

  if (state.ok) {
    return (
      <p role="status" className="rounded-md bg-green-50 p-4 text-sm font-medium text-green-800">
        {state.message}
      </p>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Name" name="name" required autoComplete="name" maxLength={100} error={state.errors.name} />
        <FormField label="Work email" name="email" type="email" required autoComplete="email" maxLength={254} error={state.errors.email} />
      </div>
      <FormField label="Company" name="company" autoComplete="organization" maxLength={100} error={state.errors.company} />
      <FormField label="How can we help?" name="message" required multiline maxLength={2000} error={state.errors.message} />

      {/* Honeypot: hidden from people, tempting to bots. Leave empty. */}
      <div aria-hidden="true" className="hidden">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending} className={buttonClass}>
          {pending ? "Sending…" : "Send message"}
        </button>
        {state.message && (
          <p role="alert" className="text-sm text-red-700">
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}
