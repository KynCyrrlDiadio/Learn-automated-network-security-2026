import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Overview" };

async function Stats() {
  await requireUser();
  const [newLeads, totalLeads, customers] = await Promise.all([
    prisma.lead.count({ where: { status: "NEW" } }),
    prisma.lead.count(),
    prisma.customer.count(),
  ]);
  const stats = [
    { label: "New leads", value: newLeads, href: "/dashboard/leads" },
    { label: "All leads", value: totalLeads, href: "/dashboard/leads" },
    { label: "Customers", value: customers, href: "/dashboard/customers" },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {stats.map((stat) => (
        <Link key={stat.label} href={stat.href} className="rounded-lg border border-slate-200 bg-white p-6 hover:border-slate-300">
          <p className="text-sm text-slate-600">{stat.label}</p>
          <p className="mt-2 text-3xl font-bold tabular-nums">{stat.value}</p>
        </Link>
      ))}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold tracking-tight">Overview</h1>
      <Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}>
        <Stats />
      </Suspense>
    </>
  );
}
