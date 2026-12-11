"use client";

import { useRouter } from "next/navigation";
import { useRef, useTransition } from "react";
import { BODY_TYPES, FUELS, HOME_BUDGETS, TRANSMISSIONS } from "@/lib/constants";
import type { CarFilters } from "@/lib/cars";
import { SearchIcon } from "@/components/icons";
import { budgetLabel } from "@/lib/format";

function Select({ prefix, name, label, value, items, onChange }: { prefix: string; name: string; label: string; value?: string; items: { v: string; l: string }[]; onChange: () => void }) {
return (
  <div>
    <label htmlFor={`${prefix}-${name}`} className="field-label !text-xs !uppercase !tracking-wider !text-ink-500">{label}</label>
    <select id={`${prefix}-${name}`} name={name} defaultValue={value || ""} onChange={onChange} className="field !py-2.5">
      <option value="">All</option>
      {items.map((i) => (
        <option key={i.v} value={i.v}>{i.l}</option>
      ))}
    </select>
  </div>
);
}

export function Filters({
  f,
  brands,
  prefix = "f",
  onApplied,
}: {
  f: CarFilters;
  brands: { brand: string; count: number }[];
  prefix?: string;
  onApplied?: () => void;
}) {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  const [pending, start] = useTransition();
  const budgets: { v: string; l: string }[] = HOME_BUDGETS.map((b) => ({ v: b.value, l: b.label }));
  if (f.budget && !budgets.some((b) => b.v === f.budget)) budgets.unshift({ v: f.budget, l: budgetLabel(f.budget) });

  const apply = () => {
    const fd = new FormData(ref.current!);
    const p = new URLSearchParams();
    for (const [k, v] of fd) if (v) p.set(k, String(v));
    // A model only makes sense under the brand it was picked with.
    if (f.model && (p.get("brand") ?? undefined) === f.brand) p.set("model", f.model);
    start(() => router.push(`/cars${p.size ? `?${p}` : ""}`, { scroll: false }));
  };

  return (
    <form
      ref={ref}
      action="/cars"
      method="get"
      onSubmit={(e) => {
        e.preventDefault();
        apply();
        onApplied?.();
      }}
      className={`space-y-4 transition ${pending ? "opacity-70" : ""}`}
      aria-busy={pending}
    >
      <div>
        <label htmlFor={`${prefix}-q`} className="field-label !text-xs !uppercase !tracking-wider !text-ink-500">Search</label>
        <div className="relative">
          <input id={`${prefix}-q`} name="q" type="search" defaultValue={f.q} maxLength={60} placeholder="e.g. Creta, City, Fortuner" className="field !py-2.5 !pr-11" />
          <button type="submit" aria-label="Search" className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-ink-500 hover:bg-ink-50">
            <SearchIcon size={18} />
          </button>
        </div>
      </div>
      <Select prefix={prefix} name="brand" label="Brand" value={f.brand} items={brands.map((b) => ({ v: b.brand, l: `${b.brand} (${b.count})` }))} onChange={apply} />
      <Select prefix={prefix} name="budget" label="Budget" value={f.budget} items={budgets} onChange={apply} />
      <Select prefix={prefix} name="body" label="Body type" value={f.body} items={BODY_TYPES.map((b) => ({ v: b, l: b }))} onChange={apply} />
      <Select prefix={prefix} name="fuel" label="Fuel" value={f.fuel} items={FUELS.map((b) => ({ v: b, l: b }))} onChange={apply} />
      <Select prefix={prefix} name="transmission" label="Transmission" value={f.transmission} items={TRANSMISSIONS.map((b) => ({ v: b, l: b }))} onChange={apply} />
      <Select prefix={prefix}
        onChange={apply}
        name="sort"
        label="Sort by"
        value={f.sort}
        items={[
          { v: "price-asc", l: "Price: Low to High" },
          { v: "price-desc", l: "Price: High to Low" },
          { v: "year-desc", l: "Newest model year" },
          { v: "km-asc", l: "Lowest KM driven" },
        ]}
      />
      <div className="flex gap-2 pt-1">
        <button type="submit" className="btn-dark flex-1 !py-2.5">Apply</button>
        <button
          type="button"
          className="btn-outline !py-2.5"
          onClick={() => {
            ref.current?.reset();
            start(() => router.push("/cars", { scroll: false }));
            onApplied?.();
          }}
        >
          Reset
        </button>
      </div>
    </form>
  );
}
