import { Suspense } from "react";
import Link from "next/link";
import { BrandLink } from "@/components/brand";
import { logout } from "@/app/actions/auth";
import { requireUser } from "@/lib/auth";

// Reads the session, so it streams in behind <Suspense>.
async function UserMenu() {
  const user = await requireUser();
  return (
    <div className="flex items-center gap-4 text-sm">
      <span className="text-slate-600">
        {user.name ?? user.email} · {user.role === "ADMIN" ? "Admin" : "Staff"}
      </span>
      <form action={logout}>
        <button type="submit" className="rounded-md border border-slate-300 px-3 py-1.5 font-medium hover:bg-slate-50">
          Sign out
        </button>
      </form>
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
          <nav aria-label="Back office" className="flex items-center gap-6 text-sm font-medium">
            <BrandLink href="/dashboard" />
            <Link href="/dashboard" className="text-slate-700 hover:text-slate-900">Overview</Link>
            <Link href="/dashboard/leads" className="text-slate-700 hover:text-slate-900">Leads</Link>
            <Link href="/dashboard/customers" className="text-slate-700 hover:text-slate-900">Customers</Link>
          </nav>
          <Suspense fallback={<span className="text-sm text-slate-500">Loading…</span>}>
            <UserMenu />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">{children}</main>
    </div>
  );
}
