import type { Metadata } from "next";
import { Suspense } from "react";
import { deleteCustomer } from "@/app/actions/customers";
import { CustomerForm } from "@/components/customer-form";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Customers" };

async function CustomerTable() {
  const user = await requireUser();
  const customers = await prisma.customer.findMany({ orderBy: { createdAt: "desc" }, take: 200 });

  if (customers.length === 0) {
    return <p className="text-sm text-slate-600">No customers yet. Add your first one above.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">Name</th>
            <th scope="col" className="px-4 py-3 font-medium">Email</th>
            <th scope="col" className="px-4 py-3 font-medium">Company</th>
            <th scope="col" className="px-4 py-3 font-medium">Added</th>
            {user.role === "ADMIN" && <th scope="col" className="px-4 py-3 font-medium"><span className="sr-only">Actions</span></th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {customers.map((customer) => (
            <tr key={customer.id}>
              <td className="px-4 py-3 font-medium">{customer.name}</td>
              <td className="px-4 py-3 text-slate-600">{customer.email}</td>
              <td className="px-4 py-3 text-slate-600">{customer.company ?? "—"}</td>
              <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                {customer.createdAt.toISOString().slice(0, 10)}
              </td>
              {/* Hiding the button is convenience only; deleteCustomer re-checks the role itself. */}
              {user.role === "ADMIN" && (
                <td className="px-4 py-3 text-right">
                  <form action={deleteCustomer.bind(null, customer.id)}>
                    <button type="submit" className="font-medium text-red-700 hover:underline">
                      Delete<span className="sr-only"> {customer.name}</span>
                    </button>
                  </form>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function CustomersPage() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold tracking-tight">Customers</h1>
      <section aria-label="Add customer" className="mb-8 rounded-lg border border-slate-200 bg-white p-6">
        <CustomerForm />
      </section>
      <Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}>
        <CustomerTable />
      </Suspense>
    </>
  );
}
