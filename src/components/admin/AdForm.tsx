"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { saveAd, type ActionResult } from "@/app/admin/actions";
import { AD_PLACEMENTS } from "@/lib/adConfig";
import { AdCard, AdSlide } from "@/components/site/Ads";
import { AlertIcon, CheckIcon } from "@/components/icons";

const IMAGE_SIZES = [480, 800, 1200, 1600] as const;

async function generateAdVariants(file: File): Promise<Map<number, Blob>> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
  const variants = new Map<number, Blob>();
  const maxH = (w: number) => Math.round((w * 4) / 3);
  for (const size of IMAGE_SIZES) {
    const scale = Math.min(1, size / bmp.width, maxH(size) / bmp.height);
    const w = Math.max(1, Math.round(bmp.width * scale));
    const h = Math.max(1, Math.round(bmp.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bmp, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.82));
    variants.set(size, blob ?? await new Promise<Blob>((r) => canvas.toBlob((b) => r(b!), "image/jpeg", 0.85)));
  }
  bmp.close();
  return variants;
}

export type AdInitial = {
  id?: string;
  title?: string;
  subtitle?: string | null;
  cta?: string | null;
  href?: string | null;
  placement?: string;
  carId?: string | null;
  startsAt?: string;
  endsAt?: string;
  active?: boolean;
  imageSrc?: string | null;
};
type CarOpt = { id: string; label: string; thumb: string | null };

export function AdForm({ initial, cars }: { initial?: AdInitial; cars: CarOpt[] }) {
  const router = useRouter();
  const [state, run, pending] = useActionState<ActionResult, FormData>(saveAd, null);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [subtitle, setSubtitle] = useState(initial?.subtitle ?? "");
  const [cta, setCta] = useState(initial?.cta ?? "");
  const [placement, setPlacement] = useState(initial?.placement ?? "HOME_BANNER");
  const [carId, setCarId] = useState(initial?.carId ?? "");
  const [upload, setUpload] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [processing, setProcessing] = useState(false);
  const fileRef = useRef<File | null>(null);
  const err = state?.fieldErrors ?? {};

  useEffect(() => () => void (upload && URL.revokeObjectURL(upload)), [upload]);
  useEffect(() => {
    if (state?.ok && !initial?.id) router.push("/admin/ads");
    else if (state?.ok) router.refresh();
  }, [state, initial?.id, router]);

  const carThumb = cars.find((c) => c.id === carId)?.thumb ?? null;
  const preview = {
    title: title || "Your headline here",
    subtitle: subtitle || null,
    cta: cta || null,
    imageSrc: upload ?? (removeImage ? null : initial?.imageSrc) ?? carThumb,
    href: "#",
  };

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        fd.delete("image");
        const file = fileRef.current;
        if (file) {
          setProcessing(true);
          try {
            const variants = await generateAdVariants(file);
            for (const [size, blob] of variants) {
              fd.set(`ad_variant_${size}`, blob, `ad_${size}.webp`);
            }
          } finally {
            setProcessing(false);
          }
        }
        startTransition(() => run(fd));
      }}
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
    >
      {initial?.id && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="removeImage" value={removeImage ? "1" : "0"} />

      <div className="space-y-5 rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
        <fieldset>
          <legend className="field-label">Where should it show? <span className="text-red-600">*</span></legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {AD_PLACEMENTS.map((p) => (
              <label key={p.value} className={`cursor-pointer rounded-xl border p-3 text-sm transition ${placement === p.value ? "border-ink-900 bg-ink-50 ring-1 ring-ink-900" : "border-ink-200 hover:border-ink-400"}`}>
                <input type="radio" name="placement" value={p.value} checked={placement === p.value} onChange={() => setPlacement(p.value)} className="sr-only" />
                <span className="block font-semibold text-ink-900">{p.label}</span>
                <span className="mt-0.5 block text-xs text-ink-500">{p.hint}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <Field label="Headline" required error={err.title}>
          <input name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} required className="field" placeholder="e.g. Diwali offer: free insurance on every SUV" />
        </Field>
        <Field label="Short line (optional)" error={err.subtitle}>
          <input name="subtitle" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} maxLength={140} className="field" placeholder="e.g. Valid till 31 Oct · Limited stock" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Button text (optional)" error={err.cta}>
            <input name="cta" value={cta} onChange={(e) => setCta(e.target.value)} maxLength={30} className="field" placeholder="View offer" />
          </Field>
          <Field label="Promote a car (optional)" error={err.carId}>
            <select name="carId" value={carId} onChange={(e) => setCarId(e.target.value)} className="field">
              <option value="">— None —</option>
              {cars.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Link (optional)" error={err.href} hint="Leave empty to open the promoted car. Use /cars?body=SUV for this website, or a full https:// link.">
          <input name="href" defaultValue={initial?.href ?? ""} maxLength={500} className="field" placeholder="/cars?body=SUV" />
        </Field>

        <Field label="Banner image" error={err.image} hint="Wide photo works best: 1600 × 600 or larger, keep text and faces on the left/centre. JPG, PNG or WebP up to 12 MB. Not needed if you promote a car.">
          <input
            name="image"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              fileRef.current = f;
              setUpload(f ? URL.createObjectURL(f) : null);
              if (f) setRemoveImage(false);
            }}
            className="block w-full text-sm text-ink-600 file:mr-3 file:rounded-full file:border-0 file:bg-ink-900 file:px-4 file:py-2.5 file:text-sm file:font-semibold file:text-white"
          />
          {initial?.imageSrc && !upload && (
            <label className="mt-2 flex items-center gap-2 text-sm text-ink-600">
              <input type="checkbox" checked={removeImage} onChange={(e) => setRemoveImage(e.target.checked)} className="h-4 w-4" /> Remove current image
            </label>
          )}
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Start date (optional)" error={err.startsAt}>
            <input name="startsAt" type="date" defaultValue={initial?.startsAt} className="field" />
          </Field>
          <Field label="End date (optional)" error={err.endsAt}>
            <input name="endsAt" type="date" defaultValue={initial?.endsAt} className="field" />
          </Field>
        </div>
        <label className="flex items-center gap-3 rounded-xl border border-ink-100 p-4">
          <input type="checkbox" name="active" defaultChecked={initial?.active ?? true} className="h-5 w-5 accent-ink-900" />
          <span className="text-sm font-semibold text-ink-900">Show this ad on the website</span>
        </label>

        {state && (
          <p role={state.ok ? "status" : "alert"} className={`flex items-start gap-2 rounded-xl px-4 py-3 text-sm ${state.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>
            {state.ok ? <CheckIcon size={18} className="mt-0.5 shrink-0" /> : <AlertIcon size={18} className="mt-0.5 shrink-0" />}
            {state.ok ? state.message : state.error}
          </p>
        )}
        <button type="submit" disabled={pending || processing} className="btn-dark w-full sm:w-auto">
          {processing ? "Processing image…" : pending ? "Saving…" : initial?.id ? "Save changes" : "Create ad"}
        </button>
      </div>

      <div className="lg:sticky lg:top-6 lg:self-start">
        <p className="field-label">Preview</p>
        <div className="pointer-events-none rounded-2xl bg-ink-50 p-4">
          {placement === "CATALOGUE" ? (
            <div className="mx-auto max-w-[300px]"><AdCard ad={preview} /></div>
          ) : (
            <AdSlide ad={preview} />
          )}
        </div>
      </div>
    </form>
  );
}

function Field({ label, required, error, hint, children }: { label: string; required?: boolean; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="field-label">{label} {required && <span className="text-red-600">*</span>}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-ink-500">{hint}</span>}
      {error && <span className="field-error block">{error}</span>}
    </label>
  );
}
