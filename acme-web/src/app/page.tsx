import Link from "next/link";
import { BRAND_NAME, BrandAvatar, BrandLink } from "@/components/brand";
import { ContactForm } from "@/components/contact-form";

const features = [
  {
    title: "Capture every lead",
    body: "A contact form that feeds straight into your pipeline, so no enquiry gets lost in an inbox.",
  },
  {
    title: "Know your customers",
    body: "One record per customer, with their company, contact details and history in one place.",
  },
  {
    title: "Keep files together",
    body: "Contracts, quotes and documents stored against the customer they belong to.",
  },
];

const plans = [
  { name: "Starter", price: "$19", detail: "per month", points: ["Up to 500 leads", "2 team members", "Email support"] },
  { name: "Growth", price: "$49", detail: "per month", points: ["Unlimited leads", "10 team members", "Priority support"] },
  { name: "Scale", price: "Custom", detail: "talk to us", points: ["Unlimited everything", "Single sign-on", "Dedicated manager"] },
];

export default function HomePage() {
  return (
    <>
      <header className="border-b border-slate-200">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <BrandLink href="/" />
          <nav aria-label="Main" className="flex items-center gap-6 text-sm font-medium text-slate-700">
            <a href="#features" className="hover:text-slate-900">Features</a>
            <a href="#pricing" className="hover:text-slate-900">Pricing</a>
            <a href="#contact" className="hover:text-slate-900">Contact</a>
            <Link href="/login" className="rounded-md border border-slate-300 px-3 py-1.5 hover:bg-slate-50">
              Staff sign in
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-6 py-20 sm:py-28">
          <div className="mb-8">
            <BrandAvatar size={120} priority />
          </div>
          <h1 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-6xl">
            Customer operations, organized.
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-slate-600">
            {BRAND_NAME} gives growing teams one place to capture leads, manage customers
            and keep their files — without the spreadsheet sprawl.
          </p>
          <div className="mt-8 flex gap-4">
            <a href="#contact" className="rounded-md bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700">
              Talk to sales
            </a>
            <a href="#features" className="rounded-md border border-slate-300 px-5 py-3 text-sm font-semibold hover:bg-slate-50">
              See how it works
            </a>
          </div>
        </section>

        <section id="features" className="border-y border-slate-200 bg-slate-50">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <h2 className="text-2xl font-bold tracking-tight">Everything in one place</h2>
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {features.map((feature) => (
                <div key={feature.title} className="rounded-lg border border-slate-200 bg-white p-6">
                  <h3 className="font-semibold">{feature.title}</h3>
                  <p className="mt-2 text-sm text-slate-600">{feature.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="pricing" className="mx-auto max-w-6xl px-6 py-16">
          <h2 className="text-2xl font-bold tracking-tight">Simple pricing</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {plans.map((plan) => (
              <div key={plan.name} className="rounded-lg border border-slate-200 p-6">
                <h3 className="font-semibold">{plan.name}</h3>
                <p className="mt-3">
                  <span className="text-3xl font-bold">{plan.price}</span>{" "}
                  <span className="text-sm text-slate-600">{plan.detail}</span>
                </p>
                <ul className="mt-4 space-y-2 text-sm text-slate-600">
                  {plan.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section id="contact" className="border-t border-slate-200 bg-slate-50">
          <div className="mx-auto grid max-w-6xl gap-10 px-6 py-16 md:grid-cols-2">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Talk to our team</h2>
              <p className="mt-3 text-slate-600">
                Tell us what you&apos;re working on and we&apos;ll reply within one business day.
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-6">
              <ContactForm />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200">
        <div className="mx-auto max-w-6xl px-6 py-6 text-sm text-slate-600">
          © {BRAND_NAME}. All rights reserved.
        </div>
      </footer>
    </>
  );
}
