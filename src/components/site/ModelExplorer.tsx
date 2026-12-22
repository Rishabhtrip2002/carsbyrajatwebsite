"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { ModelFolder } from "@/lib/cars";
import { MODEL_BODY_TABS } from "@/lib/constants";
import { formatPrice, imageSrcSet, imageUrl } from "@/lib/format";
import { ArrowLeft, ArrowRight, CarIcon } from "@/components/icons";

type Tab = (typeof MODEL_BODY_TABS)[number];

export function ModelExplorer({ folders }: { folders: ModelFolder[] }) {
  const [tab, setTab] = useState<Tab>("All");
  const scrollRef = useRef<HTMLDivElement>(null);

  const shown = useMemo(
    () => (tab === "All" ? folders : folders.filter((f) => f.bodyType === tab)),
    [folders, tab]
  );

  const pick = (t: Tab) => {
    setTab(t);
    scrollRef.current?.scrollTo({ left: 0 });
  };

  const nudge = (dir: 1 | -1) => {
    const el = scrollRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

  if (folders.length === 0) return null;

  return (
    <section className="bg-white pt-10 pb-4 sm:pt-16" aria-labelledby="models-h">
      <div className="container-x">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Browse by model</p>
            <h2 id="models-h" className="mt-2 font-display text-2xl font-extrabold tracking-tight text-ink-900 sm:text-3xl">
              Explore Models by Body Type
            </h2>
          </div>
          <div className="hidden items-center gap-1.5 sm:flex">
            <button type="button" onClick={() => nudge(-1)} aria-label="Previous models" className="flex h-10 w-10 items-center justify-center rounded-full border border-ink-200 bg-white text-ink-700 transition hover:border-ink-900">
              <ArrowLeft size={16} />
            </button>
            <button type="button" onClick={() => nudge(1)} aria-label="Next models" className="flex h-10 w-10 items-center justify-center rounded-full border border-ink-200 bg-white text-ink-700 transition hover:border-ink-900">
              <ArrowRight size={16} />
            </button>
          </div>
        </div>

        <div role="group" aria-label="Body type" className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:px-0">
          {MODEL_BODY_TABS.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={tab === t}
              onClick={() => pick(t)}
              className={`min-h-11 shrink-0 rounded-full border px-5 text-sm font-semibold transition active:scale-95 ${
                tab === t
                  ? "border-ink-900 bg-ink-900 text-white"
                  : "border-ink-200 bg-white text-ink-700 hover:border-ink-900"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {shown.length > 0 ? (
          <div
            ref={scrollRef}
            className="-mx-4 mt-4 grid snap-x snap-mandatory auto-cols-[44%] grid-flow-col grid-rows-2 gap-3 overflow-x-auto overscroll-x-contain px-4 pb-2 scroll-px-4 scrollbar-none [-webkit-overflow-scrolling:touch] sm:mx-0 sm:auto-cols-[30%] sm:px-0 sm:scroll-px-0 lg:auto-cols-[calc((100%-3*0.75rem)/4)] xl:auto-cols-[calc((100%-4*0.75rem)/5)]"
          >
            {shown.map((m) => (
              <Link
                key={`${m.brand}-${m.model}`}
                href={`/cars?brand=${encodeURIComponent(m.brand)}&model=${encodeURIComponent(m.model)}`}
                prefetch={false}
                className="group flex snap-start flex-col overflow-hidden rounded-2xl border border-ink-100 bg-white transition active:scale-[0.98] hover:border-brand-300 hover:shadow-card"
              >
                <span className="relative block aspect-[16/10] w-full overflow-hidden bg-ink-50">
                  {m.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imageUrl(m.image.file, 480)}
                      srcSet={imageSrcSet(m.image.file)}
                      sizes="auto, (min-width: 1024px) 290px, (min-resolution: 2.5dppx) 31vw, 46vw"
                      alt={`${m.brand} ${m.model}`}
                      width={m.image.width || 480}
                      height={m.image.height || 300}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                    />
                  ) : (
                    <span className="flex h-full items-center justify-center text-ink-300"><CarIcon size={32} /></span>
                  )}
                  <span className="absolute right-1.5 top-1.5 rounded-full bg-ink-900/80 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
                    {m.count} {m.count === 1 ? "car" : "cars"}
                  </span>
                </span>
                <span className="flex flex-1 flex-col px-3 py-2.5">
                  <span className="truncate font-display text-[15px] font-bold text-ink-900">{m.model}</span>
                  <span className="truncate text-[11px] text-ink-400">{m.brand}</span>
                  <span className="mt-1 text-xs font-semibold text-ink-600">
                    Starts at <span className="text-brand-600">{formatPrice(m.minPrice)}</span>
                  </span>
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="mt-6 rounded-2xl border border-dashed border-ink-200 p-8 text-center text-sm text-ink-500">
            No {tab} models in stock right now.{" "}
            <Link href="/cars" className="font-semibold text-brand-600 underline">See all cars</Link>
          </p>
        )}
      </div>
    </section>
  );
}
