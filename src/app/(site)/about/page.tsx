import Link from "next/link";
import type { Metadata } from "next";
import { getSettings } from "@/lib/site";
import { PageHero } from "@/components/site/PageHero";
import { ShieldIcon, RupeeIcon, DocIcon, SwapIcon, InstagramIcon } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "About Us – Nagpur's Trusted Used Car Dealer",
  description: "Cars By Rajat is a trusted pre-owned car dealer in Nagpur helping people buy, sell and exchange quality used cars with transparency.",
  alternates: { canonical: "/about" },
};

export default async function AboutPage() {
  const s = await getSettings();
  return (
    <>
      <PageHero crumb="About" eyebrow="Our story" title="Trusted cars. Honest deals." intro="Cars By Rajat helps families across Nagpur buy, sell and exchange quality pre-owned cars — with complete transparency." />
      <section className="py-14 sm:py-20">
        <div className="container-x grid gap-12 lg:grid-cols-2 lg:items-center">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/logo.webp" alt="Cars By Rajat — Trusted Cars" width={600} height={374} loading="lazy" className="mx-auto w-full max-w-md rounded-3xl bg-ink-900 p-10" />
          </div>
          <div className="space-y-5 text-lg leading-relaxed text-ink-600">
            <p className="eyebrow">Who we are</p>
            <h2 className="h-section">Buying a used car shouldn&apos;t feel risky.</h2>
            <p>
              We started Cars By Rajat with one simple idea: every customer should know exactly what they are buying. That&apos;s why
              each car we sell is handpicked, inspected and priced transparently.
            </p>
            <p>
              From first-time buyers to luxury car enthusiasts, we help you find the right car, arrange finance, handle the RC transfer and
              even take your old car in exchange.
            </p>
            {s.instagram && (
              <a href={s.instagram} target="_blank" rel="noopener noreferrer" className="btn-dark">
                <InstagramIcon size={18} /> See our daily stock on Instagram
              </a>
            )}
          </div>
        </div>
        <div className="container-x mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: ShieldIcon, t: "Quality checked", d: "Multi-point inspection on every car." },
            { icon: RupeeIcon, t: "Fair pricing", d: "Market-based, upfront prices." },
            { icon: DocIcon, t: "Paperwork done", d: "RC transfer, NOC & insurance handled." },
            { icon: SwapIcon, t: "Exchange & finance", d: "Upgrade easily with our partners." },
          ].map((x) => (
            <div key={x.t} className="card p-6">
              <x.icon size={28} className="text-brand-500" />
              <h3 className="mt-4 font-display font-semibold text-ink-900">{x.t}</h3>
              <p className="mt-1 text-sm text-ink-600">{x.d}</p>
            </div>
          ))}
        </div>
        <div className="container-x mt-16 text-center">
          <Link href="/cars" className="btn-brand !px-8 !py-4 text-base">Explore our cars</Link>
        </div>
      </section>
    </>
  );
}
