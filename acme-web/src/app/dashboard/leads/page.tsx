import type { Metadata } from "next";
import { Suspense } from "react";
import { updateLeadStatus } from "@/app/actions/leads";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Leads" };

const STATUSES = ["NEW", "CONTACTED", "QUALIFIED", "CLOSED"] as const;
const LABELS: Record<(typeof STATUSES)[number], string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  QUALIFIED: "Qualified",
  CLOSED: "Closed",
};

async function LeadTable() {
  await requireUser();
  const leads = await prisma.lead.findMany({ orderBy: { createdAt: "desc" }, take: 200 });

  if (leads.length === 0) {
    return <p className="text-sm text-slate-600">No leads yet. They appear here when someone uses the contact form.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">Received</th>
            <th scope="col" className="px-4 py-3 font-medium">Contact</th>
            <th scope="col" className="px-4 py-3 font-medium">Message</th>
            <th scope="col" className="px-4 py-3 font-medium">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {leads.map((lead) => (
            <tr key={lead.id} className="align-top">
              <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                {lead.createdAt.toISOString().slice(0, 10)}
              </td>
              <td className="px-4 py-3">
                {/* React escapes these values, so visitor-typed HTML renders as plain text. */}
                <p className="font-medium">{lead.name}</p>
                <p className="text-slate-600">{lead.email}</p>
                {lead.company && <p className="text-slate-600">{lead.company}</p>}
              </td>
              <td className="max-w-md whitespace-pre-wrap break-words px-4 py-3 text-slate-700">
                {lead.message}
              </td>
              <td className="px-4 py-3">
                <form action={updateLeadStatus.bind(null, lead.id)} className="flex items-center gap-2">
                  <label htmlFor={`status-${lead.id}`} className="sr-only">
                    Status for {lead.name}
                  </label>
                  <select
                    id={`status-${lead.id}`}
                    name="status"
                    defaultValue={lead.status}
                    className="rounded-md border border-slate-300 bg-white px-2 py-1"
                  >
                    {STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {LABELS[status]}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className="rounded-md border border-slate-300 px-2 py-1 font-medium hover:bg-slate-50">
                    Save
                  </button>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function LeadsPage() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold tracking-tight">Leads</h1>
      <Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}>
        <LeadTable />
      </Suspense>
    </>
  );
}
