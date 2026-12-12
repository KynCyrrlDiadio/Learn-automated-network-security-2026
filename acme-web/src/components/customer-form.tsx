"use client";

import { useActionState } from "react";
import { createCustomer, type CustomerFormState } from "@/app/actions/customers";
import { FormField, buttonClass } from "./form-field";

const initialState: CustomerFormState = { ok: false, message: "", errors: {} };

export function CustomerForm() {
  const [state, formAction, pending] = useActionState(createCustomer, initialState);

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField label="Name" name="name" required maxLength={100} error={state.errors.name} />
        <FormField label="Email" name="email" type="email" required maxLength={254} error={state.errors.email} />
        <FormField label="Company" name="company" maxLength={100} error={state.errors.company} />
      </div>
      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending} className={buttonClass}>
          {pending ? "Saving…" : "Add customer"}
        </button>
        {state.message && (
          <p role={state.ok ? "status" : "alert"} className={`text-sm ${state.ok ? "text-green-700" : "text-red-700"}`}>
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}
