import { Fragment } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { getBrands, getMakeModels, parseFilters, searchCars } from "@/lib/cars";
import { getSettings, waHref } from "@/lib/site";
import { adClickHref, getAds } from "@/lib/ads";
import { imageUrl } from "@/lib/format";
import { AdCard } from "@/components/site/Ads";
import { CarCard } from "@/components/site/CarCard";
import { CatalogueToolbar } from "@/components/site/CatalogueToolbar";
import { Filters } from "@/components/site/Filters";
import { WhatsAppIcon, CarIcon } from "@/components/icons";

type SP = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const f = parseFilters(await searchParams);
  const bits = [f.brand, f.model, f.body, f.fuel, f.transmission].filter(Boolean).join(" ");
  const title = bits ? `Used ${bits} Cars for Sale in Nagpur` : "Buy Used Cars in Nagpur";
  const filtered = Object.entries(f).some(([k, v]) => k !== "page" && v) || (f.page ?? 1) > 1;
  return {
    title,
    description: `Browse ${bits ? bits + " " : ""}second-hand cars for sale at Cars By Rajat, Nagpur. Inspected cars, transparent prices, easy finance and RC transfer.`,
    alternates: { canonical: "/cars" },
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

export default async function CarsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const f = parseFilters(sp);
  const page = f.page || 1;
  const [{ cars, available, pages }, brands, makeModels, s, ads] = await Promise.all([
    searchCars(f),
    getBrands(),
    getMakeModels(),
    getSettings(),
    getAds("CATALOGUE"),
  ]);
  // One ad after every AD_EVERY cars, cycling through the live ads (offset by page so each page shows a different one first).
  const AD_EVERY = 6;
  const adAfter = (idx: number) => {
    if (!ads.length || (idx + 1) % AD_EVERY !== 0 || idx === cars.length - 1) return null;
    const a = ads[((idx + 1) / AD_EVERY - 1 + (page - 1)) % ads.length];
    return { ...a, imageSrc: a.image ? imageUrl(a.image, 1200) : null, href: adClickHref(a.id) };
  };

  const pageHref = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(f)) if (v && k !== "page") q.set(k, String(v));
    if (p > 1) q.set("page", String(p));
    return `/cars${q.size ? `?${q}` : ""}`;
  };

  return (
    <>
      <section className="border-b border-ink-100 bg-gradient-to-b from-ink-50 to-white">
        <div className="container-x py-4 sm:py-8">
          <nav aria-label="Breadcrumb" className="text-sm text-ink-500">
            <Link href="/" className="hover:text-ink-900">Home</Link> <span aria-hidden>/</span> <span className="text-ink-900">Buy Cars</span>
          </nav>
          <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-ink-900 sm:text-4xl">
            {f.model ? `Used ${f.brand ? `${f.brand} ` : ""}${f.model} cars` : "Pre-owned cars for sale"}
          </h1>
        </div>
      </section>

      <div className="container-x grid gap-8 pb-28 pt-0 lg:grid-cols-[280px_1fr] lg:pb-10 lg:pt-10">
        <aside aria-label="Filters" className="hidden lg:block">
          <div className="card sticky top-24 p-5">
            <Filters key={JSON.stringify(f)} f={f} brands={brands} />
          </div>
        </aside>

        <div className="min-w-0">
          <CatalogueToolbar f={f} available={available} brands={brands} makeModels={makeModels} />
          {cars.length > 0 ? (
            <>
              <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
                {cars.map((car, idx) => {
                  const ad = adAfter(idx);
                  return (
                    <Fragment key={car.id}>
                      <li>
                        <CarCard car={car} priority={idx < 2} whatsapp={s.whatsapp} />
                      </li>
                      {ad && (
                        <li>
                          <AdCard ad={ad} />
                        </li>
                      )}
                    </Fragment>
                  );
                })}
              </ul>
              {pages > 1 && (
                <nav aria-label="Pagination" className="mt-10 flex flex-wrap items-center justify-center gap-2">
                  {page > 1 && <Link href={pageHref(page - 1)} className="btn-outline !py-2" rel="prev">← Prev</Link>}
                  {Array.from({ length: pages }, (_, i) => i + 1)
                    .filter((p) => p === 1 || p === pages || Math.abs(p - page) <= 1)
                    .map((p, i, arr) => (
                      <span key={p} className="flex items-center gap-2">
                        {i > 0 && arr[i - 1] !== p - 1 && <span className="text-ink-400">…</span>}
                        <Link
                          href={pageHref(p)}
                          aria-current={p === page ? "page" : undefined}
                          className={`flex h-10 min-w-10 items-center justify-center rounded-full px-3 text-sm font-semibold ${p === page ? "bg-ink-900 text-white" : "border border-ink-200 hover:border-ink-900"}`}
                        >
                          {p}
                        </Link>
                      </span>
                    ))}
                  {page < pages && <Link href={pageHref(page + 1)} className="btn-outline !py-2" rel="next">Next →</Link>}
                </nav>
              )}
            </>
          ) : (
            <div className="mt-4 rounded-2xl border border-dashed border-ink-200 p-10 text-center">
              <CarIcon size={44} className="mx-auto text-ink-300" />
              <h2 className="mt-4 font-display text-xl font-bold text-ink-900">No cars match these filters</h2>
              <p className="mt-2 text-ink-500">Try removing a filter — or tell us what you want and we&apos;ll source it.</p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link href="/cars" className="btn-outline">Clear filters</Link>
                <a href={waHref(s.whatsapp, "Hi, I'm looking for a specific car. Can you help?")} target="_blank" rel="noopener noreferrer" className="btn-wa">
                  <WhatsAppIcon size={18} /> Request a car
                </a>
              </div>
            </div>
          )}
          <p className="mt-10 text-xs text-ink-400">*EMI is indicative (9.5% p.a., 60 months, 80% funding). Final terms depend on the lender.</p>
        </div>
      </div>
    </>
  );
}
