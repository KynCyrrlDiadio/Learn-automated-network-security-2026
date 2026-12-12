import type { Metadata } from "next";
import { BrandLink } from "@/components/brand";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = { title: "Staff sign in" };

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-slate-50 px-6 py-16">
      <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-8 shadow-sm">
        <BrandLink href="/" />
        <h1 className="mt-6 text-xl font-semibold">Staff sign in</h1>
        <p className="mt-1 mb-6 text-sm text-slate-600">Use your staff account.</p>
        <LoginForm />
      </div>
    </main>
  );
}
