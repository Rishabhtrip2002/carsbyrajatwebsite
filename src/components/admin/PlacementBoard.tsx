"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveFeaturedOrder, savePinnedOrder } from "@/app/admin/actions";
import { ArrowLeft, CarIcon, CheckIcon, CloseIcon } from "@/components/icons";

export type PlaceCar = { id: string; title: string; price: string; thumb: string | null; status: string };

export function OrderList({
  kind,
  initial,
  pool,
  empty,
}: {
  kind: "featured" | "pinned";
  initial: PlaceCar[];
  pool: PlaceCar[];
  empty: string;
}) {
  const router = useRouter();
  const [list, setList] = useState(initial);
  const [removed, setRemoved] = useState<string[]>([]);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [overAt, setOverAt] = useState<number | null>(null);

  const change = (next: PlaceCar[]) => {
    setList(next);
    setDirty(true);
    setMsg(null);
  };
  const move = (from: number, to: number) => {
    if (to < 0 || to >= list.length || from === to) return;
    const next = [...list];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    change(next);
  };
  const remove = (i: number) => {
    setRemoved((r) => [...r, list[i].id]);
    change(list.filter((_, k) => k !== i));
  };
  const add = (id: string) => {
    const car = pool.find((c) => c.id === id);
    if (!car || list.some((c) => c.id === id)) return;
    setRemoved((r) => r.filter((x) => x !== id));
    change([...list, car]);
  };
  const save = () =>
    start(async () => {
      try {
        const ids = list.map((c) => c.id);
        if (kind === "featured") await saveFeaturedOrder(ids, removed);
        else await savePinnedOrder(ids);
        setDirty(false);
        setRemoved([]);
        setMsg({ ok: true, text: "Saved — the website shows this order now." });
        router.refresh();
      } catch {
        setMsg({ ok: false, text: "Could not save. Please try again." });
      }
    });

  const available = pool.filter((c) => !list.some((l) => l.id === c.id));
  const btn = "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-500 transition hover:bg-ink-100 hover:text-ink-900 disabled:pointer-events-none disabled:opacity-30";

  return (
    <div>
      {list.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-ink-500">{empty}</p>
      ) : (
        <ol className="divide-y divide-ink-100">
          {list.map((c, i) => (
            <li
              key={c.id}
              draggable
              onDragStart={(e) => {
                setDragFrom(i);
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setOverAt(i);
              }}
              onDragLeave={() => setOverAt((v) => (v === i ? null : v))}
              onDrop={(e) => {
                e.preventDefault();
                if (dragFrom !== null) move(dragFrom, i);
                setDragFrom(null);
                setOverAt(null);
              }}
              onDragEnd={() => {
                setDragFrom(null);
                setOverAt(null);
              }}
              className={`flex items-center gap-2 px-3 py-2 sm:gap-3 sm:px-5 ${dragFrom === i ? "opacity-40" : ""} ${overAt === i && dragFrom !== i ? "bg-brand-50" : ""}`}
            >
              <span aria-hidden className="hidden cursor-grab select-none text-lg leading-none text-ink-300 sm:block" title="Drag to reorder">⋮⋮</span>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink-900 text-xs font-bold text-white">{i + 1}</span>
              <span className="flex h-10 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-ink-100 text-ink-300">
                {c.thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.thumb} alt="" className="h-full w-full object-cover" loading="lazy" />
                ) : (
                  <CarIcon size={18} />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink-900">{c.title}</span>
                <span className="block text-xs text-ink-500">
                  {c.price}
                  {c.status === "BOOKED" ? " · Booked" : ""}
                </span>
              </span>
              <span className="flex shrink-0 items-center">
                <button type="button" onClick={() => move(i, 0)} disabled={i === 0} className={`${btn} hidden w-auto px-2 text-xs font-bold sm:flex`} title="Move to first place">
                  Top
                </button>
                <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} className={btn} aria-label={`Move ${c.title} up`}>
                  <ArrowLeft size={18} className="rotate-90" />
                </button>
                <button type="button" onClick={() => move(i, i + 1)} disabled={i === list.length - 1} className={btn} aria-label={`Move ${c.title} down`}>
                  <ArrowLeft size={18} className="-rotate-90" />
                </button>
                <button type="button" onClick={() => remove(i)} className={`${btn} hover:!bg-red-50 hover:!text-red-600`} aria-label={`Remove ${c.title}`}>
                  <CloseIcon size={18} />
                </button>
              </span>
            </li>
          ))}
        </ol>
      )}

      <div className="flex flex-col gap-3 border-t border-ink-100 px-3 py-4 sm:flex-row sm:items-center sm:px-5">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Add a car</span>
          <select
            value=""
            onChange={(e) => add(e.target.value)}
            disabled={available.length === 0}
            className="field !py-2.5"
          >
            <option value="">{available.length ? "+ Add a car…" : "All live cars are already in this list"}</option>
            {available.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title} · {c.price}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={save} disabled={!dirty || pending} className="btn-dark shrink-0">
          {pending ? "Saving…" : dirty ? "Save order" : "Saved"}
        </button>
      </div>
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`mx-3 mb-4 flex items-center gap-2 rounded-xl px-4 py-3 text-sm sm:mx-5 ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>
          {msg.ok && <CheckIcon size={16} />} {msg.text}
        </p>
      )}
    </div>
  );
}
