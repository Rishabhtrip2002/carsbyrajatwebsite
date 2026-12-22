"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CarIcon, CloseIcon } from "@/components/icons";
import { imageSrcSet, imageUrl as url } from "@/lib/format";

type Img = { file: string; width: number; height: number };

export function Gallery({ images, title, overlay }: { images: Img[]; title: string; overlay?: React.ReactNode }) {
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const n = images.length;

  const go = useCallback(
    (to: number) => {
      const next = (to + n) % n;
      setI(next);
      const el = track.current;
      if (el) el.scrollTo({ left: el.clientWidth * next, behavior: "smooth" });
    },
    [n]
  );

  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoom(false);
      if (e.key === "ArrowRight") setI((x) => (x + 1) % n);
      if (e.key === "ArrowLeft") setI((x) => (x - 1 + n) % n);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [zoom, n]);

  if (!n)
    return (
      <div className="relative flex aspect-[16/10] items-center justify-center overflow-hidden rounded-2xl bg-ink-50 text-ink-300">
        <CarIcon size={72} />
        {overlay}
      </div>
    );

  return (
    <div>
      <div className="relative overflow-hidden rounded-2xl bg-ink-50">
        <div
          ref={track}
          className="flex aspect-[16/10] snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          onScroll={(e) => {
            const el = e.currentTarget;
            const idx = Math.round(el.scrollLeft / el.clientWidth);
            if (idx !== i) setI(idx);
          }}
        >
          {images.map((img, k) => (
            <button
              key={img.file}
              type="button"
              onClick={() => setZoom(true)}
              className="relative h-full w-full shrink-0 snap-center cursor-zoom-in"
              aria-label={`Open photo ${k + 1} of ${n} full screen`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url(img.file, 1200)}
                srcSet={imageSrcSet(img.file)}
                sizes="(min-width:1280px) 700px, (min-width:1024px) 55vw, 100vw"
                alt={`${title} — photo ${k + 1}`}
                width={img.width}
                height={img.height}
                loading={k === 0 ? "eager" : "lazy"}
                decoding={k === 0 ? "sync" : "async"}
                fetchPriority={k === 0 ? "high" : undefined}
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
        {n > 1 && (
          <>
            <button type="button" onClick={() => go(i - 1)} aria-label="Previous photo" className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink-900 shadow-card transition hover:scale-105 hover:bg-white">
              <ArrowLeft size={18} />
            </button>
            <button type="button" onClick={() => go(i + 1)} aria-label="Next photo" className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink-900 shadow-card transition hover:scale-105 hover:bg-white">
              <ArrowRight size={18} />
            </button>
            <span className={`absolute right-2.5 rounded-full bg-ink-900/75 px-2.5 py-0.5 text-[11px] font-semibold text-white ${overlay ? "top-2.5" : "bottom-2.5"}`}>
              {i + 1} / {n}
            </span>
          </>
        )}
        {overlay}
      </div>
      {n > 1 && (
        <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {images.map((img, k) => (
            <button
              key={img.file}
              type="button"
              onClick={() => go(k)}
              aria-label={`Show photo ${k + 1}`}
              aria-current={k === i}
              className={`h-12 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition sm:h-14 sm:w-20 ${k === i ? "border-brand-400" : "border-transparent opacity-70 hover:opacity-100"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url(img.file, 480)} alt="" loading="lazy" decoding="async" width={112} height={84} className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {zoom && (
        <div role="dialog" aria-modal="true" aria-label={`${title} photos`} className="fixed inset-0 z-[60] flex items-center justify-center bg-ink-950/95 p-4" onClick={() => setZoom(false)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url(images[i].file, 1600)} srcSet={imageSrcSet(images[i].file)} sizes="100vw" alt={`${title} — photo ${i + 1}`} className="max-h-full max-w-full rounded-xl object-contain" onClick={(e) => e.stopPropagation()} />
          <button type="button" autoFocus onClick={() => setZoom(false)} aria-label="Close" className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20">
            <CloseIcon size={22} />
          </button>
          {n > 1 && (
            <>
              <button type="button" onClick={(e) => { e.stopPropagation(); setI((i - 1 + n) % n); }} aria-label="Previous photo" className="absolute left-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20">
                <ArrowLeft size={20} />
              </button>
              <button type="button" onClick={(e) => { e.stopPropagation(); setI((i + 1) % n); }} aria-label="Next photo" className="absolute right-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20">
                <ArrowRight size={20} />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
