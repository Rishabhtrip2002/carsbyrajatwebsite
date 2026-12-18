"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { deleteAd, moveAd, toggleAd } from "@/app/admin/actions";
import { ArrowLeft, EditIcon, TrashIcon } from "@/components/icons";

export function AdRowActions({ id, active, first, last }: { id: string; active: boolean; first: boolean; last: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      try {
        await fn();
        router.refresh();
      } catch {
        alert("Action failed. Please try again.");
      }
    });
  const btn = "flex h-10 w-10 items-center justify-center rounded-lg text-ink-500 hover:bg-ink-100 hover:text-ink-900 disabled:opacity-30 disabled:pointer-events-none";
  return (
    <div className={`flex items-center gap-1 ${pending ? "opacity-50" : ""}`}>
      <button
        type="button"
        role="switch"
        aria-checked={active}
        aria-label={active ? "Pause ad" : "Turn ad on"}
        onClick={() => run(() => toggleAd(id))}
        className={`relative mr-1 h-6 w-11 shrink-0 rounded-full transition ${active ? "bg-emerald-500" : "bg-ink-200"}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${active ? "left-[22px]" : "left-0.5"}`} />
      </button>
      <button type="button" disabled={first} onClick={() => run(() => moveAd(id, -1))} className={btn} aria-label="Move up"><ArrowLeft size={16} className="rotate-90" /></button>
      <button type="button" disabled={last} onClick={() => run(() => moveAd(id, 1))} className={btn} aria-label="Move down"><ArrowLeft size={16} className="-rotate-90" /></button>
      <Link href={`/admin/ads/${id}`} className={btn} aria-label="Edit ad"><EditIcon size={16} /></Link>
      <button
        type="button"
        onClick={() => confirm("Delete this ad? This cannot be undone.") && run(() => deleteAd(id))}
        className={`${btn} hover:!bg-red-50 hover:!text-red-600`}
        aria-label="Delete ad"
      >
        <TrashIcon size={16} />
      </button>
    </div>
  );
}
