import Link from "next/link";
import type { Metadata } from "next";
import { getBrands, getBudgetBrackets, getEnquiryOptions, getHomepageSections, getModelFolders, getStats } from "@/lib/cars";
import { getSettings, telHref, waHref } from "@/lib/site";
import { adClickHref, getAds } from "@/lib/ads";
import { imageUrl } from "@/lib/format";
import { CarSectionSlider } from "@/components/site/CarSectionSlider";
import { BudgetSection } from "@/components/site/BudgetSection";
import { ModelExplorer } from "@/components/site/ModelExplorer";
import { AdCarousel } from "@/components/site/AdCarousel";
import { EmiWidget } from "@/components/site/EmiWidget";
import { HomeHero } from "@/components/site/HomeHero";
import { EnquiryForm } from "@/components/site/EnquiryForm";
import { Faq, faqJsonLd } from "@/components/site/Faq";
import { Reveal, Stagger, StaggerItem, Marquee, HoverLift } from "@/components/motion";
import {
  ArrowRight, CarIcon, DocIcon, InstagramIcon, PhoneIcon, RupeeIcon, ShieldIcon, SwapIcon, WhatsAppIcon, CheckIcon,
} from "@/components/icons";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "Cars By Rajat | Trusted Second Hand Cars in Nagpur" },
  description:
    "Buy handpicked, inspected second-hand cars in Nagpur from Cars By Rajat. Transparent pricing, easy finance, exchange and complete RC transfer. Enquire in seconds.",
  alternates: { canonical: "/" },
};

const WHY = [
  { icon: ShieldIcon, title: "Inspected & Verified", text: "Every car is checked for engine, body, electricals and accident history before it reaches you." },
  { icon: RupeeIcon, title: "Transparent Pricing", text: "Fair, upfront prices with no hidden charges. What you see is what you pay." },
  { icon: DocIcon, title: "RC Transfer Handled", text: "We take care of the complete paperwork — RC transfer, NOC and insurance." },
  { icon: SwapIcon, title: "Easy Finance & Exchange", text: "Quick loan approvals and the best value for your old car in exchange." },
];

const FALLBACK_BRANDS = ["Maruti Suzuki", "Hyundai", "Tata", "Mahindra", "Kia", "Toyota", "Honda", "MG", "Skoda", "Mercedes-Benz", "BMW", "Audi"];

export default async function HomePage() {
  const [sections, brands, options, stats, s, brackets, folders, ads] = await Promise.all([
    getHomepageSections(),
    getBrands(),
    getEnquiryOptions(),
    getStats(),
    getSettings(),
    getBudgetBrackets(),
    getModelFolders(),
    getAds("HOME_BANNER"),
  ]);
  const wa = waHref(s.whatsapp, "Hi Cars By Rajat, I'm looking for a car. Please help me choose.");
  const brandNames = brands.map((b) => b.brand);
  const marquee = [...new Set([...brandNames, ...FALLBACK_BRANDS])].slice(0, 14);

  return (
    <div className="-mt-16 lg:-mt-20">
      <HomeHero />

      {/* ───────────── BRAND TICKER ───────────── */}
      <section aria-label="Brands" className="border-y border-ink-100 bg-white py-6">
        <Marquee items={marquee} />
      </section>

      {ads.length > 0 && (
        <section aria-label="Offers" className="container-x pt-6 sm:pt-10">
          <AdCarousel
            ads={ads.map((a) => ({ ...a, imageSrc: a.image ? imageUrl(a.image, 1200) : null, href: adClickHref(a.id) }))}
          />
        </section>
      )}

      <BudgetSection brackets={brackets} total={stats.live} />
      <ModelExplorer folders={folders} />

      {/* ───────────── CAR SECTIONS WITH SLIDERS ───────────── */}
      <section className="py-16 sm:py-24 space-y-16 sm:space-y-24 bg-white" aria-labelledby="featured-h">
        <div className="container-x space-y-16 sm:space-y-20">
          {/* Quick discovery pills bar - like screenshot with tactile micro-interactions */}
          <div className="flex items-center gap-2.5 overflow-x-auto pb-2 scrollbar-none text-xs font-semibold py-1">
            <Link
              href="/cars"
              className="flex items-center gap-2 rounded-full bg-slate-900 text-white px-4 py-2 shadow-sm shrink-0 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-95"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-500 text-[10px] font-bold">
                {stats.available || 11}
              </span>
              <span>All Available Cars</span>
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 pulse-dot" />
            </Link>
            <Link
              href="/cars?transmission=Automatic"
              className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 text-slate-700 px-4 py-2 hover:bg-slate-100 hover:border-slate-300 hover:-translate-y-0.5 hover:shadow-xs shrink-0 transition-all duration-200 active:scale-95"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[10px] text-white font-bold">
                ✓
              </span>
              <span>One Click Buy</span>
            </Link>
            <Link
              href="/cars"
              className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-slate-700 hover:border-blue-500 hover:text-blue-600 hover:-translate-y-0.5 hover:shadow-xs shrink-0 transition-all duration-200 active:scale-95"
            >
              ⭐ PRIME Certified
            </Link>
            <Link
              href="/cars?body=SUV"
              className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-slate-700 hover:border-blue-500 hover:text-blue-600 hover:-translate-y-0.5 hover:shadow-xs shrink-0 transition-all duration-200 active:scale-95"
            >
              🚙 SUVs &amp; MUVs
            </Link>
            <Link
              href="/cars?budget=0-1000000"
              className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-slate-700 hover:border-blue-500 hover:text-blue-600 hover:-translate-y-0.5 hover:shadow-xs shrink-0 transition-all duration-200 active:scale-95"
            >
              💰 Under ₹10 Lakhs
            </Link>
            <Link
              href="/cars?transmission=Automatic"
              className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-slate-700 hover:border-blue-500 hover:text-blue-600 hover:-translate-y-0.5 hover:shadow-xs shrink-0 transition-all duration-200 active:scale-95"
            >
              ⚙️ Automatics
            </Link>
          </div>

          {/* Section 1: Fresh Arrivals */}
          {sections.featured.length > 0 ? (
            <CarSectionSlider
              eyebrow="Fresh arrivals in Nagpur"
              title="Featured Cars"
              subtitle="Handpicked this week — 140+ checkpoints inspected, documented and ready to drive."
              cars={sections.featured}
              viewAllHref="/cars"
              viewAllText="View all cars"
              whatsapp={s.whatsapp}
              priorityFirst
            />
          ) : (
            <div className="overflow-hidden rounded-3xl border border-ink-100 bg-gradient-to-br from-brand-50 via-white to-white p-10 text-center sm:p-16">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-gradient text-ink-900 shadow-lg">
                <CarIcon size={32} />
              </div>
              <p className="mt-5 font-display text-2xl font-bold text-ink-900">New stock arriving soon</p>
              <p className="mx-auto mt-2 max-w-md text-ink-600">Tell us the car and budget you have in mind — we&apos;ll source it for you.</p>
              <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-wa mt-7">
                <WhatsAppIcon size={18} /> Tell us on WhatsApp
              </a>
            </div>
          )}

          {/* Section 2: SUVs & MUVs Slider */}
          {sections.suvs.length > 0 && (
            <div className="pt-4 border-t border-slate-100">
              <CarSectionSlider
                eyebrow="Spacious & Powerful"
                title="Trending SUVs & Family Cars"
                subtitle="High ground clearance, commanding view, and family comfort for Nagpur roads."
                cars={sections.suvs}
                viewAllHref="/cars?body=SUV"
                viewAllText="Explore all SUVs"
                whatsapp={s.whatsapp}
              />
            </div>
          )}

          {/* Section 3: Value Deals Under ₹10 Lakhs Slider */}
          {sections.budget.length > 0 && (
            <div className="pt-4 border-t border-slate-100">
              <CarSectionSlider
                eyebrow="Smart Savings"
                title="Best Value Deals Under ₹10 Lakhs"
                subtitle="Low running cost, verified odometer, and quick financing available."
                cars={sections.budget}
                viewAllHref="/cars?budget=0-1000000"
                viewAllText="See all under ₹10L"
                whatsapp={s.whatsapp}
              />
            </div>
          )}

          {/* Section 4: Sedans & Luxury Slider */}
          {sections.sedans.length > 0 && (
            <div className="pt-4 border-t border-slate-100">
              <CarSectionSlider
                eyebrow="Comfort & Prestige"
                title="Executive Sedans & Luxury Marques"
                subtitle="Plush ride quality, premium interiors, and effortless highway cruising."
                cars={sections.sedans}
                viewAllHref="/cars?body=Sedan"
                viewAllText="View all sedans"
                whatsapp={s.whatsapp}
              />
            </div>
          )}
        </div>
      </section>

      {/* ───────────── EMI CALCULATOR ───────────── */}
      <section className="bg-[#f7f7fa] py-14 sm:py-20" aria-labelledby="emi-h">
        <div className="container-x max-w-5xl">
          <h2 id="emi-h" className="mb-6 text-center font-display text-2xl font-bold tracking-tight text-ink-900 sm:mb-10 sm:text-4xl">
            Used car loan <span className="text-brand-gradient">EMI Calculator</span>
          </h2>
          <EmiWidget />
        </div>
      </section>

      {/* ───────────── WHY US ───────────── */}
      <section className="relative overflow-hidden bg-ink-950 py-20 text-white sm:py-28" aria-labelledby="why-h">
        <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-brand-500/20 blur-[120px]" />
        <div aria-hidden className="pointer-events-none absolute -bottom-52 -left-40 h-[30rem] w-[30rem] rounded-full bg-brand-700/25 blur-[120px]" />
        <div className="container-x relative">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-end">
            <Reveal>
              <p className="eyebrow !text-brand-400 before:!bg-brand-400">Why Cars By Rajat</p>
              <h2 id="why-h" className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-5xl">
                Buying used should feel like buying <span className="text-brand-gradient">new.</span>
              </h2>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="max-w-lg text-lg text-ink-300 lg:ml-auto">
                No surprises, no pressure. Just honest cars, clear paperwork and people who pick up the phone.
              </p>
            </Reveal>
          </div>
          <Stagger className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {WHY.map((w) => (
              <StaggerItem key={w.title} className="h-full">
                <HoverLift className="h-full">
                  <div className="h-full rounded-3xl border border-white/10 bg-white/[0.04] p-7 transition hover:border-brand-500/60 hover:bg-white/[0.07]">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-gradient text-ink-900">
                      <w.icon size={24} />
                    </div>
                    <h3 className="mt-6 font-display text-lg font-semibold">{w.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-300">{w.text}</p>
                  </div>
                </HoverLift>
              </StaggerItem>
            ))}
          </Stagger>

          <Stagger className="mt-20 grid gap-8 border-t border-white/10 pt-14 md:grid-cols-3">
            {[
              { n: "01", t: "Choose your car", d: "Browse our stock or tell us your budget and preferences." },
              { n: "02", t: "Enquire in seconds", d: "Pick the car, share your number — we call you right back." },
              { n: "03", t: "Test drive & drive home", d: "Inspect, test drive and we handle finance & paperwork." },
            ].map((x) => (
              <StaggerItem key={x.n} className="flex gap-5">
                <span className="font-display text-5xl font-extrabold leading-none text-brand-gradient">{x.n}</span>
                <div>
                  <h3 className="font-display text-lg font-semibold">{x.t}</h3>
                  <p className="mt-1 text-sm text-ink-300">{x.d}</p>
                </div>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      {/* ───────────── SELL CTA + INSTAGRAM ───────────── */}
      <section className="py-20 sm:py-28">
        <div className="container-x grid gap-6 lg:grid-cols-5">
          <Reveal className="relative overflow-hidden rounded-[28px] bg-brand-gradient p-8 sm:p-12 lg:col-span-3">
            <div aria-hidden className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/25 blur-3xl" />
            <svg aria-hidden viewBox="0 0 400 120" className="absolute -bottom-2 right-0 w-[70%] text-ink-900/10" fill="currentColor">
              <path d="M0 120 L90 40 L140 80 L220 10 L300 70 L340 45 L400 90 L400 120 Z" />
            </svg>
            <p className="relative text-xs font-bold uppercase tracking-[0.22em] text-ink-900/80">Sell or exchange</p>
            <h2 className="relative mt-3 max-w-md font-display text-3xl font-extrabold tracking-tight text-ink-950 sm:text-5xl">
              Get the best price for your car — today.
            </h2>
            <ul className="relative mt-6 grid gap-2 text-ink-900">
              {["Free evaluation", "Instant payment", "All paperwork handled"].map((x) => (
                <li key={x} className="flex items-center gap-2 font-semibold"><CheckIcon size={18} /> {x}</li>
              ))}
            </ul>
            <Link href="/sell-your-car" className="btn-dark relative mt-8 !px-7 !py-4 text-base">
              Get a Free Quote <ArrowRight size={18} />
            </Link>
          </Reveal>
          <Reveal delay={0.12} className="lg:col-span-2">
            <a
              href={s.instagram || "#"}
              target="_blank"
              rel="noopener noreferrer"
              className="group relative flex h-full min-h-72 flex-col justify-between overflow-hidden rounded-[28px] bg-ink-950 p-8 text-white sm:p-10"
            >
              <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_85%_15%,rgba(214,41,118,.45),transparent_45%),radial-gradient(circle_at_15%_95%,rgba(255,148,7,.4),transparent_50%)] transition duration-700 group-hover:scale-110" />
              <div className="relative">
                <InstagramIcon size={36} />
                <p className="mt-6 font-display text-5xl font-extrabold">{s.instagramFollowers || "102K+"}</p>
                <p className="mt-1 text-ink-300">people follow our daily stock updates</p>
              </div>
              <span className="relative mt-8 inline-flex items-center gap-2 font-semibold">
                Follow @carsbyrajat <ArrowRight size={18} className="transition group-hover:translate-x-1" />
              </span>
            </a>
          </Reveal>
        </div>
      </section>

      {/* ───────────── ENQUIRY ───────────── */}
      <section id="enquire" className="scroll-mt-24 bg-[#f4f3f8] py-20 sm:py-28" aria-labelledby="enq-h">
        <div className="container-x grid gap-12 lg:grid-cols-2 lg:gap-16">
          <Reveal>
            <p className="eyebrow">Quick enquiry</p>
            <h2 id="enq-h" className="h-section mt-3">Liked a car? We&apos;ll call you back.</h2>
            <p className="mt-4 max-w-lg text-lg text-ink-600">
              Choose a car from our stock (or let us help you pick), leave your number, and our team will share price, photos and a test-drive slot.
            </p>
            <div className="mt-8 grid gap-3 sm:max-w-md">
              <a href={telHref(s.phone)} className="group flex items-center gap-4 rounded-2xl border border-white bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:shadow-lift">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-ink-900 text-brand-400"><PhoneIcon size={22} /></span>
                <span className="flex-1"><span className="block text-xs uppercase tracking-wider text-ink-500">Call us</span><span className="font-display text-lg font-bold text-ink-900">{s.phone}</span></span>
                <ArrowRight size={18} className="text-ink-300 transition group-hover:translate-x-1 group-hover:text-brand-500" />
              </a>
              <a href={wa} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-4 rounded-2xl border border-white bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:shadow-lift">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#1faa53] text-white"><WhatsAppIcon size={22} /></span>
                <span className="flex-1"><span className="block text-xs uppercase tracking-wider text-ink-500">WhatsApp</span><span className="font-display text-lg font-bold text-ink-900">Chat instantly</span></span>
                <ArrowRight size={18} className="text-ink-300 transition group-hover:translate-x-1 group-hover:text-brand-500" />
              </a>
            </div>
            <p className="mt-6 text-sm text-ink-500">No spam. Your number is only used to respond to your enquiry.</p>
          </Reveal>
          <Reveal delay={0.1}>
            <div className="rounded-[28px] border border-white bg-white p-6 shadow-lift sm:p-9">
              <EnquiryForm options={options} whatsapp={s.whatsapp} />
            </div>
          </Reveal>
        </div>
      </section>

      {/* ───────────── FAQ ───────────── */}
      <section className="py-20 sm:py-28" aria-labelledby="faq-h">
        <div className="container-x grid gap-10 lg:grid-cols-3">
          <Reveal>
            <p className="eyebrow">FAQ</p>
            <h2 id="faq-h" className="h-section mt-3">Questions, answered.</h2>
            <p className="mt-4 text-ink-600">Can&apos;t find what you need? Call or WhatsApp us anytime.</p>
            <Link href="/contact" className="btn-outline mt-6">Contact us</Link>
          </Reveal>
          <Reveal delay={0.1} className="lg:col-span-2">
            <Faq />
          </Reveal>
        </div>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd()).replace(/</g, "\\u003c") }} />
    </div>
  );
}
