"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState, startTransition } from "react";
import { saveCar, type ActionResult } from "@/app/admin/actions";
import { BODY_TYPES, BRANDS, CAR_STATUSES, FUELS, TRANSMISSIONS } from "@/lib/constants";
import { AlertIcon, ArrowLeft, ArrowRight, CheckIcon, CloseIcon, PlusIcon, StarIcon } from "@/components/icons";
import { formatPrice } from "@/lib/format";


const IMAGE_SIZES = [480, 800, 1200, 1600] as const;

type ExistingImg = { id: string; file: string };
type NewImg = { key: string; file: File; preview: string; variants: Map<number, Blob> };
type Item = { kind: "old"; img: ExistingImg } | { kind: "new"; img: NewImg };

export type CarFormValues = {
  id?: string;
  slug?: string;
  brand?: string; model?: string; variant?: string | null; year?: number; price?: number; oldPrice?: number | null; kmDriven?: number;
  fuel?: string; transmission?: string; bodyType?: string | null; owners?: number; color?: string | null;
  regState?: string | null; insurance?: string | null; description?: string | null; features?: string | null;
  status?: string; featured?: boolean; images?: ExistingImg[];
};

/** Generate WebP variants (480, 800, 1200, 1600) in the browser. */
async function generateVariants(file: File): Promise<Map<number, Blob>> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
  const variants = new Map<number, Blob>();
  const maxH = (w: number) => Math.round((w * 4) / 3);

  for (const size of IMAGE_SIZES) {
    const wScale = Math.min(1, size / bmp.width);
    const hScale = Math.min(1, maxH(size) / bmp.height);
    const scale = Math.min(wScale, hScale);
    const w = Math.max(1, Math.round(bmp.width * scale));
    const h = Math.max(1, Math.round(bmp.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bmp, 0, 0, w, h);

    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.82));
    if (!blob) {
      const jpeg = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
      if (jpeg) variants.set(size, jpeg);
    } else {
      variants.set(size, blob);
    }
  }
  bmp.close();
  return variants;
}

function F({ name, label, required, children, hint, error }: { name: string; label: string; required?: boolean; children: React.ReactNode; hint?: string; error?: string }) {
  return (
    <div>
      <label htmlFor={name} className="field-label">
        {label} {required && <span className="text-red-600">*</span>}
      </label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-ink-500">{hint}</p>}
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

export function CarForm({ initial }: { initial?: CarFormValues }) {
  const router = useRouter();
  const [state, action, pending] = useActionState<ActionResult, FormData>(saveCar, null);
  const [items, setItems] = useState<Item[]>(() => (initial?.images ?? []).map((img) => ({ kind: "old", img })));
  const [removed, setRemoved] = useState<string[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [price, setPrice] = useState<number>(initial?.price ?? 0);
  const formRef = useRef<HTMLFormElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const err = state?.fieldErrors || {};
  const isEdit = !!initial?.id;

  useEffect(() => {
    if (state?.ok && state.id) {
      if (!isEdit) router.replace(`/admin/cars/${state.id}?created=1`);
      else {
        // new uploads are now saved images → reload server data
        items.forEach((i) => i.kind === "new" && URL.revokeObjectURL(i.img.preview));
        if (window.location.search) router.replace(window.location.pathname, { scroll: false });
        else router.refresh();
      }
    }
    if (state && !state.ok) window.scrollTo({ top: 0, behavior: "smooth" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  // When server data refreshes after save, sync saved images
  useEffect(() => {
    setItems((initial?.images ?? []).map((img) => ({ kind: "old", img })));
    setRemoved([]);
  }, [initial?.images]);

  const addFiles = async (list: FileList | File[]) => {
    const arr = Array.from(list).filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
    if (!arr.length) return;
    setPreparing(true);
    const newItems: Item[] = [];
    for (const file of arr) {
      try {
        const variants = await generateVariants(file);
        newItems.push({
          kind: "new",
          img: { key: crypto.randomUUID(), file, preview: URL.createObjectURL(file), variants },
        });
      } catch {
        newItems.push({
          kind: "new",
          img: { key: crypto.randomUUID(), file, preview: URL.createObjectURL(file), variants: new Map() },
        });
      }
    }
    setPreparing(false);
    setItems((cur) => [...cur, ...newItems]);
  };

  const move = (idx: number, dir: -1 | 1) =>
    setItems((cur) => {
      const next = [...cur];
      const j = idx + dir;
      if (j < 0 || j >= next.length) return cur;
      [next[idx], next[j]] = [next[j], next[idx]];
      return next;
    });
  const makeCover = (idx: number) => setItems((cur) => [cur[idx], ...cur.filter((_, i) => i !== idx)]);
  const remove = (idx: number) =>
    setItems((cur) => {
      const it = cur[idx];
      if (it.kind === "old") setRemoved((r) => [...r, it.img.id]);
      else URL.revokeObjectURL(it.img.preview);
      return cur.filter((_, i) => i !== idx);
    });

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.delete("photos-picker");
    let n = 0;
    const order = items.map((i) => (i.kind === "old" ? `old:${i.img.id}` : `new:${n++}`));
    fd.set("imageOrder", order.join(","));
    fd.set("removeImages", removed.join(","));
    // Attach pre-processed WebP variants for each new photo
    let photoIdx = 0;
    for (const it of items) {
      if (it.kind === "new") {
        for (const size of IMAGE_SIZES) {
          const blob = it.img.variants.get(size);
          if (blob) fd.append(`variant_${photoIdx}_${size}`, blob, `v_${photoIdx}_${size}.webp`);
        }
        photoIdx++;
      }
    }
    fd.set("photoCount", String(photoIdx));
    startTransition(() => action(fd));
  };

  const busy = pending || preparing;

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="grid gap-6 xl:grid-cols-[1fr_340px]">
      {initial?.id && <input type="hidden" name="id" value={initial.id} />}

      <div className="space-y-6">
        {state && (
          <div role={state.ok ? "status" : "alert"} className={`flex items-start gap-3 rounded-xl px-4 py-3 text-sm ${state.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>
            {state.ok ? <CheckIcon size={18} className="mt-0.5 shrink-0" /> : <AlertIcon size={18} className="mt-0.5 shrink-0" />}
            <span>{state.ok ? state.message : state.error}</span>
          </div>
        )}

        {/* PHOTOS */}
        <section className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-ink-900">Photos</h2>
            <p className="text-xs text-ink-500">First photo is the cover · up to 30 · JPG/PNG/WebP/HEIC</p>
          </div>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); addFiles(e.dataTransfer.files); }}
            className={`mt-4 grid grid-cols-2 gap-3 rounded-xl sm:grid-cols-3 lg:grid-cols-4 ${dragOver ? "ring-2 ring-brand-400 ring-offset-4" : ""}`}
          >
            {items.map((it, idx) => {
              const src = it.kind === "old" ? `/media/${it.img.file}-480.webp` : it.img.preview;
              const key = it.kind === "old" ? it.img.id : it.img.key;
              return (
                <div key={key} className="group relative aspect-[4/3] overflow-hidden rounded-xl bg-ink-100 ring-1 ring-ink-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={`Photo ${idx + 1}`} className="h-full w-full object-cover" />
                  {idx === 0 && <span className="absolute left-2 top-2 rounded-full bg-brand-300 px-2 py-0.5 text-[11px] font-bold text-ink-900">Cover</span>}
                  {it.kind === "new" && <span className="absolute right-2 top-2 rounded-full bg-blue-600 px-2 py-0.5 text-[11px] font-bold text-white">New</span>}
                  <div className="absolute inset-x-0 bottom-0 flex justify-between gap-1 bg-gradient-to-t from-ink-950/80 to-transparent p-1.5 pt-6">
                    <span className="flex gap-1">
                      <button type="button" onClick={() => move(idx, -1)} disabled={idx === 0} aria-label="Move left" className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/90 text-ink-900 disabled:opacity-30"><ArrowLeft size={14} /></button>
                      <button type="button" onClick={() => move(idx, 1)} disabled={idx === items.length - 1} aria-label="Move right" className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/90 text-ink-900 disabled:opacity-30"><ArrowRight size={14} /></button>
                    </span>
                    <span className="flex gap-1">
                      {idx !== 0 && <button type="button" onClick={() => makeCover(idx)} aria-label="Make cover photo" title="Make cover" className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/90 text-ink-900"><StarIcon size={14} /></button>}
                      <button type="button" onClick={() => remove(idx)} aria-label="Remove photo" className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-600 text-white"><CloseIcon size={14} /></button>
                    </span>
                  </div>
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-ink-200 text-sm font-semibold text-ink-500 transition hover:border-brand-400 hover:text-ink-900"
            >
              <PlusIcon size={24} />
              {preparing ? "Preparing…" : "Add photos"}
              <span className="hidden text-xs font-normal sm:block">or drag &amp; drop</span>
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            name="photos-picker"
            accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif"
            multiple
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => {
              if (e.target.files) addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </section>

        {/* DETAILS */}
        <section className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
          <h2 className="font-display text-base font-semibold text-ink-900">Car details</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <F error={err.brand} name="brand" label="Brand" required>
              <input id="brand" name="brand" list="brand-list" defaultValue={initial?.brand} required maxLength={40} className="field" placeholder="e.g. Hyundai" aria-invalid={!!err.brand} />
              <datalist id="brand-list">{BRANDS.map((b) => <option key={b} value={b} />)}</datalist>
            </F>
            <F error={err.model} name="model" label="Model" required>
              <input id="model" name="model" defaultValue={initial?.model} required maxLength={60} className="field" placeholder="e.g. Creta" aria-invalid={!!err.model} />
            </F>
            <F error={err.variant} name="variant" label="Variant">
              <input id="variant" name="variant" defaultValue={initial?.variant ?? ""} maxLength={80} className="field" placeholder="e.g. SX(O) 1.5 AT" />
            </F>
            <F error={err.year} name="year" label="Model year" required>
              <input id="year" name="year" type="number" inputMode="numeric" min={1990} max={new Date().getFullYear() + 1} defaultValue={initial?.year ?? ""} required className="field" aria-invalid={!!err.year} />
            </F>
            <F error={err.price} name="price" label="Price (₹)" required hint={price ? formatPrice(price) : "Full amount, e.g. 1475000"}>
              <input id="price" name="price" type="number" inputMode="numeric" min={10000} step={1000} defaultValue={initial?.price ?? ""} required onChange={(e) => setPrice(Number(e.target.value) || 0)} className="field" aria-invalid={!!err.price} />
            </F>
            <F error={err.oldPrice} name="oldPrice" label="Old price (₹, optional)" hint="Shown struck through next to the price, e.g. ₹7.90L → ₹7.14 lakh">
              <input id="oldPrice" name="oldPrice" type="number" inputMode="numeric" min={10000} step={1000} defaultValue={initial?.oldPrice ?? ""} className="field" aria-invalid={!!err.oldPrice} />
            </F>
            <F error={err.kmDriven} name="kmDriven" label="KM driven" required>
              <input id="kmDriven" name="kmDriven" type="number" inputMode="numeric" min={0} defaultValue={initial?.kmDriven ?? ""} required className="field" aria-invalid={!!err.kmDriven} />
            </F>
            <F error={err.fuel} name="fuel" label="Fuel" required>
              <select id="fuel" name="fuel" defaultValue={initial?.fuel ?? "Petrol"} className="field">{FUELS.map((f) => <option key={f}>{f}</option>)}</select>
            </F>
            <F error={err.transmission} name="transmission" label="Transmission" required>
              <select id="transmission" name="transmission" defaultValue={initial?.transmission ?? "Manual"} className="field">{TRANSMISSIONS.map((f) => <option key={f}>{f}</option>)}</select>
            </F>
            <F error={err.bodyType} name="bodyType" label="Body type">
              <select id="bodyType" name="bodyType" defaultValue={initial?.bodyType ?? ""} className="field">
                <option value="">—</option>
                {BODY_TYPES.map((f) => <option key={f}>{f}</option>)}
              </select>
            </F>
            <F error={err.owners} name="owners" label="Ownership" required>
              <select id="owners" name="owners" defaultValue={String(initial?.owners ?? 1)} className="field">
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n === 1 ? "1st owner" : n === 2 ? "2nd owner" : n === 3 ? "3rd owner" : `${n}th owner`}</option>)}
              </select>
            </F>
            <F error={err.regState} name="regState" label="Registration">
              <input id="regState" name="regState" defaultValue={initial?.regState ?? ""} maxLength={20} className="field" placeholder="e.g. MH-31" />
            </F>
            <F error={err.color} name="color" label="Colour">
              <input id="color" name="color" defaultValue={initial?.color ?? ""} maxLength={40} className="field" placeholder="e.g. Pearl White" />
            </F>
            <F error={err.insurance} name="insurance" label="Insurance">
              <input id="insurance" name="insurance" defaultValue={initial?.insurance ?? ""} maxLength={80} className="field" placeholder="e.g. Comprehensive till Mar 2027" />
            </F>
          </div>
          <div className="mt-4 grid gap-4">
            <F error={err.description} name="description" label="Description">
              <textarea id="description" name="description" rows={5} maxLength={5000} defaultValue={initial?.description ?? ""} className="field" placeholder="Condition, service history, highlights…" />
            </F>
            <F error={err.features} name="features" label="Features" hint="One per line or comma-separated, e.g. Sunroof, Reverse camera, Cruise control">
              <textarea id="features" name="features" rows={3} maxLength={3000} defaultValue={initial?.features ?? ""} className="field" />
            </F>
          </div>
        </section>
      </div>

      {/* SIDEBAR */}
      <aside className="space-y-6 xl:sticky xl:top-6 xl:self-start">
        <section className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
          <h2 className="font-display text-base font-semibold text-ink-900">Publishing</h2>
          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor="status" className="field-label">Status</label>
              <select id="status" name="status" defaultValue={initial?.status ?? "AVAILABLE"} className="field">
                {CAR_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s === "HIDDEN" ? "Hidden (not on website)" : s.charAt(0) + s.slice(1).toLowerCase()}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-start gap-3 rounded-xl bg-ink-50 p-3 text-sm">
              <input type="checkbox" name="featured" defaultChecked={initial?.featured ?? true} className="mt-0.5 h-4 w-4 accent-ink-900" />
              <span><span className="font-semibold text-ink-900">Feature on home page</span><span className="block text-xs text-ink-500">Shows in &quot;Featured cars&quot;</span></span>
            </label>
          </div>
          <button type="submit" disabled={busy} className="btn-brand mt-5 w-full !py-3.5">
            {pending ? "Saving…" : preparing ? "Preparing photos…" : isEdit ? "Save changes" : "Publish car"}
          </button>
          <Link href="/admin/cars" className="btn-outline mt-2 w-full !py-3">Cancel</Link>
          {isEdit && initial?.slug && initial.status !== "HIDDEN" && (
            <a href={`/cars/${initial.slug}`} target="_blank" rel="noopener noreferrer" className="mt-3 block text-center text-sm font-semibold text-ink-600 underline hover:text-ink-900">
              View on website ↗
            </a>
          )}
        </section>
      </aside>
    </form>
  );
}
