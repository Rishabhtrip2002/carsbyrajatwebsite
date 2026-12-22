import type { Metadata } from "next";
import { getSettings } from "@/lib/site";
import { PageHero } from "@/components/site/PageHero";
import { EnquiryForm } from "@/components/site/EnquiryForm";
import { CheckIcon } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Sell Your Car in Nagpur – Best Price, Instant Payment",
  description: "Sell or exchange your used car in Nagpur with Cars By Rajat. Free evaluation, best price, instant payment and complete RC transfer paperwork.",
  alternates: { canonical: "/sell-your-car" },
};

export default async function SellPage() {
  const s = await getSettings();
  return (
    <>
      <PageHero
        crumb="Sell Your Car"
        eyebrow="Sell or exchange"
        title="Sell your car at the best price — hassle-free."
        intro="Share a few details. We evaluate for free, offer a fair price and pay instantly."
      />
      <section className="py-14 sm:py-20">
        <div className="container-x grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
          <div>
            <h2 className="h-section">How selling works</h2>
            <ol className="mt-8 space-y-6">
              {[
                ["Share car details", "Fill the form or WhatsApp us your car photos and RC."],
                ["Free evaluation", "Our expert inspects your car at our showroom or your location."],
                ["Get the best offer", "Transparent, fair price based on condition and market value."],
                ["Instant payment", "Get paid on the spot. We handle RC transfer and NOC."],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-gradient font-display font-bold text-ink-900">{i + 1}</span>
                  <div>
                    <h3 className="font-display font-semibold text-ink-900">{t}</h3>
                    <p className="mt-1 text-sm text-ink-600">{d}</p>
                  </div>
                </li>
              ))}
            </ol>
            <ul className="mt-10 grid gap-2 rounded-2xl bg-ink-50 p-6 text-sm text-ink-700">
              {["No commission, no hidden charges", "Loan closure assistance", "Exchange against any car in our stock"].map((x) => (
                <li key={x} className="flex items-center gap-2"><CheckIcon size={18} className="text-emerald-600" /> {x}</li>
              ))}
            </ul>
          </div>
          <div className="card p-6 sm:p-8">
            <h2 className="font-display text-xl font-bold text-ink-900">Get a free quote</h2>
            <p className="mb-6 mt-1 text-sm text-ink-500">Takes less than a minute.</p>
            <EnquiryForm type="SELL" whatsapp={s.whatsapp} />
          </div>
        </div>
      </section>
    </>
  );
}
