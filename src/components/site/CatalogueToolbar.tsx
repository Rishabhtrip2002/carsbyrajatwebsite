"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import type { CarFilters } from "@/lib/cars";
import { FUELS, HOME_BUDGETS, TRANSMISSIONS } from "@/lib/constants";
import { budgetLabel } from "@/lib/format";
import { CheckIcon, CloseIcon } from "@/components/icons";
import { Filters } from "./Filters";
import { usePdfSelection } from "./PdfSelectionProvider";

type Key = Exclude<keyof CarFilters, "page">;
type MakeModels = { brand: string; models: { model: string; count: number }[] }[];

const SORTS = [
  { v: "", l: "Recommended" },
  { v: "price-asc", l: "Price: Low to High" },
  { v: "price-desc", l: "Price: High to Low" },
  { v: "year-desc", l: "Newest model year" },
  { v: "km-asc", l: "Lowest KM driven" },
];

const Chevron = () => (
  <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

function buildHref(f: CarFilters, patch: Partial<Record<Key, string | undefined>>) {
  const next: Record<string, string | number | undefined> = { ...f, ...patch };
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(next)) if (v && k !== "page") p.set(k, String(v));
  return `/cars${p.size ? `?${p}` : ""}`;
}

/** A pill that shows its current choice; an invisible native select on top opens the phone's own picker. */
function QuickSelect({
  label,
  display,
  active,
  value,
  onChange,
  children,
}: {
  label: string;
  display: string;
  active: boolean;
  value: string;
  onChange: (v: string) => void;
  children: ReactNode;
}) {
  return (
    <span
      className={`relative inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition ${
        active ? "border-ink-900 bg-ink-900 text-white" : "border-ink-200 bg-white text-ink-800"
      }`}
    >
      <span className="max-w-[11rem] truncate">{display}</span>
      <Chevron />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 cursor-pointer appearance-none opacity-0"
      >
        {children}
      </select>
    </span>
  );
}

function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end bg-ink-950/55 backdrop-blur-sm lg:hidden"
          onClick={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
            className="max-h-[85vh] w-full overflow-y-auto rounded-t-3xl bg-white px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3"
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-ink-200" />
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-ink-900">{title}</h2>
              <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full text-ink-500 hover:bg-ink-50">
                <CloseIcon size={20} />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function CatalogueToolbar({
  f,
  available,
  brands,
  makeModels,
}: {
  f: CarFilters;
  available: number;
  brands: { brand: string; count: number }[];
  makeModels: MakeModels;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [sheet, setSheet] = useState<"sort" | "filter" | null>(null);
  const { selectionMode } = usePdfSelection();

  const go = (patch: Partial<Record<Key, string | undefined>>) =>
    start(() => router.push(buildHref(f, patch), { scroll: false }));

  const budgets: { v: string; l: string }[] = HOME_BUDGETS.map((b) => ({ v: b.value, l: b.label }));
  if (f.budget && !budgets.some((b) => b.v === f.budget)) budgets.unshift({ v: f.budget, l: budgetLabel(f.budget) });

  const makeValue = f.brand ? `${f.brand}::${f.model ?? ""}` : "";
  const makeDisplay = f.model ? f.model : f.brand || "Make & Model";

  const chips: { key: string; label: string; href: string }[] = [];
  if (f.q) chips.push({ key: "q", label: `“${f.q}”`, href: buildHref(f, { q: undefined }) });
  if (f.brand) chips.push({ key: "brand", label: f.brand, href: buildHref(f, { brand: undefined, model: undefined }) });
  if (f.model) chips.push({ key: "model", label: f.model, href: buildHref(f, { model: undefined }) });
  if (f.budget) chips.push({ key: "budget", label: budgetLabel(f.budget), href: buildHref(f, { budget: undefined }) });
  if (f.body) chips.push({ key: "body", label: f.body, href: buildHref(f, { body: undefined }) });
  if (f.fuel) chips.push({ key: "fuel", label: f.fuel, href: buildHref(f, { fuel: undefined }) });
  if (f.transmission) chips.push({ key: "transmission", label: f.transmission, href: buildHref(f, { transmission: undefined }) });

  // Make & Model is one choice, so a model chip doesn't add to the badge when its brand is set.
  const filterCount = chips.filter((c) => !(c.key === "model" && f.brand)).length;
  const sortLabel = SORTS.find((s) => s.v === (f.sort ?? ""))?.l ?? "Recommended";

  return (
    <>
      <div
        className={`sticky top-16 z-20 -mx-4 border-b border-ink-100 bg-white/95 px-4 py-2.5 backdrop-blur-md transition sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:px-0 lg:py-0 lg:backdrop-blur-none ${
          pending ? "opacity-70" : ""
        }`}
        aria-busy={pending}
      >
        <div className="flex items-center justify-between gap-3">
          <p className="font-display text-base font-extrabold text-ink-900 sm:text-lg" aria-live="polite">
            {available} {available === 1 ? "Car" : "Cars"} Available
          </p>
          <p className="hidden text-sm text-ink-500 lg:block">Sorted by: <span className="font-semibold text-ink-800">{sortLabel}</span></p>
        </div>

        <div className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-0.5 scrollbar-none sm:-mx-6 sm:px-6 lg:hidden">
          <QuickSelect label="Price range" display={f.budget ? budgetLabel(f.budget) : "Price Range"} active={!!f.budget} value={f.budget ?? ""} onChange={(v) => go({ budget: v || undefined })}>
            <option value="">Any price</option>
            {budgets.map((b) => <option key={b.v} value={b.v}>{b.l}</option>)}
          </QuickSelect>
          <QuickSelect
            label="Make and model"
            display={makeDisplay}
            active={!!f.brand}
            value={makeValue}
            onChange={(v) => {
              const [brand, model] = v.split("::");
              go({ brand: brand || undefined, model: model || undefined });
            }}
          >
            <option value="">All makes</option>
            {makeModels.map((m) => (
              <optgroup key={m.brand} label={m.brand}>
                <option value={`${m.brand}::`}>All {m.brand}</option>
                {m.models.map((x) => (
                  <option key={x.model} value={`${m.brand}::${x.model}`}>{x.model} ({x.count})</option>
                ))}
              </optgroup>
            ))}
          </QuickSelect>
          <QuickSelect label="Fuel type" display={f.fuel || "Fuel Type"} active={!!f.fuel} value={f.fuel ?? ""} onChange={(v) => go({ fuel: v || undefined })}>
            <option value="">Any fuel</option>
            {FUELS.map((x) => <option key={x} value={x}>{x}</option>)}
          </QuickSelect>
          <QuickSelect label="Transmission" display={f.transmission || "Transmission"} active={!!f.transmission} value={f.transmission ?? ""} onChange={(v) => go({ transmission: v || undefined })}>
            <option value="">Any transmission</option>
            {TRANSMISSIONS.map((x) => <option key={x} value={x}>{x}</option>)}
          </QuickSelect>
        </div>

        {chips.length > 0 && (
          <div className="-mx-4 mt-2 flex items-center gap-2 overflow-x-auto px-4 scrollbar-none sm:-mx-6 sm:px-6 lg:mx-0 lg:mt-3 lg:flex-wrap lg:px-0">
            {chips.map((c) => (
              <Link
                key={c.key}
                href={c.href}
                scroll={false}
                aria-label={`Remove filter ${c.label}`}
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-brand-300 bg-brand-50 pl-3 pr-2 text-xs font-bold text-ink-900 transition active:scale-95 hover:border-brand-500"
              >
                {c.label}
                <CloseIcon size={13} />
              </Link>
            ))}
            {chips.length > 1 && (
              <Link href="/cars" scroll={false} className="inline-flex min-h-9 shrink-0 items-center px-2 text-xs font-bold text-brand-600 underline underline-offset-2">
                Clear all
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Mobile Sort / Filter bar; lifts above the PDF share dock while cars are selected */}
      <div
        className={`fixed left-1/2 z-30 -translate-x-1/2 transition-[bottom] duration-300 lg:hidden ${
          selectionMode ? "bottom-[140px]" : "bottom-[76px]"
        }`}
      >
        <div className="flex overflow-hidden rounded-full border border-ink-800 bg-ink-900 text-white shadow-lift">
          <button type="button" onClick={() => setSheet("sort")} className="flex min-h-11 items-center gap-2 px-5 text-sm font-bold">
            <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4" /></svg>
            Sort
          </button>
          <span aria-hidden className="my-2.5 w-px bg-white/20" />
          <button type="button" onClick={() => setSheet("filter")} className="flex min-h-11 items-center gap-2 px-5 text-sm font-bold">
            <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
            Filter
            {filterCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-500 px-1 text-[11px] font-extrabold text-ink-950">{filterCount}</span>
            )}
          </button>
        </div>
      </div>

      <Sheet open={sheet === "sort"} onClose={() => setSheet(null)} title="Sort by">
        <ul className="divide-y divide-ink-100">
          {SORTS.map((s) => {
            const on = (f.sort ?? "") === s.v;
            return (
              <li key={s.v}>
                <button
                  type="button"
                  onClick={() => {
                    setSheet(null);
                    go({ sort: s.v || undefined });
                  }}
                  className={`flex min-h-12 w-full items-center justify-between text-left text-[15px] ${on ? "font-bold text-ink-900" : "text-ink-700"}`}
                >
                  {s.l}
                  {on && <CheckIcon size={18} className="text-brand-600" />}
                </button>
              </li>
            );
          })}
        </ul>
      </Sheet>

      <Sheet open={sheet === "filter"} onClose={() => setSheet(null)} title="Filters">
        <Filters f={f} brands={brands} prefix="m" onApplied={() => setSheet(null)} />
      </Sheet>
    </>
  );
}
