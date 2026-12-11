"use client";

import { useState, useRef, useEffect, useCallback, MouseEvent, TouchEvent, type PointerEvent } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  carTitle,
  emi,
  formatKm,
  formatPrice,
  ownerLabel,
} from "@/lib/format";
import { imageUrl } from "@/lib/format";
import {
  CarIcon,
  CheckIcon,
  ClockIcon,
  HeartIcon,
  SpeakerIcon,
  ArrowLeft,
  ArrowRight,
  ShieldIcon,
} from "@/components/icons";
import { QuoteModal } from "./QuoteModal";
import { usePdfSelection } from "./PdfSelectionProvider";

export type CardCar = {
  id?: string;
  slug: string;
  brand: string;
  model: string;
  variant: string | null;
  year: number;
  price: number;
  kmDriven: number;
  fuel: string;
  transmission: string;
  bodyType?: string | null;
  owners: number;
  status: string;
  regState: string | null;
  images: { file: string; width?: number; height?: number }[];
};

export function CarCard({
  car,
  priority = false,
  whatsapp = "918378070386",
}: {
  car: CardCar;
  priority?: boolean;
  whatsapp?: string;
}) {
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [isFavorite, setIsFavorite] = useState(false);
  const [modalMode, setModalMode] = useState<"quote" | "buy" | null>(null);

  const { isSelected, toggleCar, selectionMode } = usePdfSelection();
  const selectedForPdf = isSelected(car.slug);

  // Long-press to enter selection mode
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggered = useRef(false);
  const pressStart = useRef<{ x: number; y: number } | null>(null);

  const startLongPress = useCallback((e: PointerEvent) => {
    pressStart.current = { x: e.clientX, y: e.clientY };
    longPressTriggered.current = false;
    longPressTimer.current = setTimeout(() => {
      longPressTriggered.current = true;
      if (!selectedForPdf) toggleCar(car);
      if (navigator.vibrate) navigator.vibrate(30);
    }, 500);
  }, [car, selectedForPdf, toggleCar]);

  const cancelLongPress = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }, []);

  // A drag/swipe is not a long-press.
  const onPressMove = useCallback(
    (e: PointerEvent) => {
      const s = pressStart.current;
      if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 8) cancelLongPress();
    },
    [cancelLongPress],
  );

  const handleCardClick = useCallback(
    (e: MouseEvent) => {
      if (longPressTriggered.current) {
        e.preventDefault();
        longPressTriggered.current = false;
        return;
      }
      if (selectionMode) {
        e.preventDefault();
        toggleCar(car);
      }
    },
    [selectionMode, toggleCar, car],
  );

  // Touch swipe handling
  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);

  const images = car.images && car.images.length > 0 ? car.images : [];
  const totalImages = images.length;
  const currentImg = images[activeImageIndex];
  const sold = car.status === "SOLD";
  const booked = car.status === "BOOKED";

  // Check saved favorite
  useEffect(() => {
    try {
      const saved = localStorage.getItem("cbr_favorites");
      if (saved) {
        const list = JSON.parse(saved);
        if (Array.isArray(list) && list.includes(car.slug)) {
          setIsFavorite(true);
        }
      }
    } catch {
      // ignore
    }
  }, [car.slug]);


  const toggleFavorite = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const saved = localStorage.getItem("cbr_favorites");
      let list: string[] = saved ? JSON.parse(saved) : [];
      if (!Array.isArray(list)) list = [];
      let nextFav = !isFavorite;
      if (nextFav) {
        list.push(car.slug);
      } else {
        list = list.filter((s) => s !== car.slug);
      }
      localStorage.setItem("cbr_favorites", JSON.stringify(list));
      setIsFavorite(nextFav);
    } catch {
      setIsFavorite(!isFavorite);
    }
  };

  const nextImage = (e?: MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (totalImages > 1) {
      setActiveImageIndex((prev) => (prev + 1) % totalImages);
    }
  };

  const prevImage = (e?: MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (totalImages > 1) {
      setActiveImageIndex((prev) => (prev - 1 + totalImages) % totalImages);
    }
  };

  const handleTouchStart = (e: TouchEvent) => {
    touchStartX.current = e.targetTouches[0].clientX;
  };

  const handleTouchMove = (e: TouchEvent) => {
    touchEndX.current = e.targetTouches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (!touchStartX.current || !touchEndX.current) return;
    const distance = touchStartX.current - touchEndX.current;
    if (distance > 40) {
      nextImage();
    } else if (distance < -40) {
      prevImage();
    }
    touchStartX.current = null;
    touchEndX.current = null;
  };

  const formattedTitle = carTitle(car);
  const regPlate = car.regState ? car.regState.replace(/[^A-Za-z0-9]/g, "").toUpperCase() : "MH31";
  const locationTag = `NAGPUR ${regPlate}`;

  return (
    <>
      <article
        onPointerDown={startLongPress}
        onPointerMove={onPressMove}
        onPointerUp={cancelLongPress}
        onPointerLeave={cancelLongPress}
        onPointerCancel={cancelLongPress}
        onClick={handleCardClick}
        className={`group relative flex h-full flex-col overflow-hidden rounded-[18px] border bg-white transition-all duration-300 hover:-translate-y-1.5 ${
          selectionMode ? "cursor-pointer" : ""
        } ${
          selectedForPdf
            ? "border-brand-500 ring-2 ring-brand-400/70 shadow-[0_14px_32px_-8px_rgba(249,138,12,0.22)]"
            : "border-slate-200/90 shadow-[0_2px_12px_rgba(15,23,42,0.05)] hover:border-blue-300 hover:shadow-[0_16px_36px_-10px_rgba(26,86,219,0.18)]"
        }`}
      >
        {/* ───────────── IMAGE & SLIDER AREA ───────────── */}
        <div
          className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 select-none"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <Link
            href={`/cars/${car.slug}`}
            aria-label={`View full profile of ${formattedTitle}`}
            className="block h-full w-full"
            onClick={(e) => {
              if (selectionMode || longPressTriggered.current) e.preventDefault();
            }}
          >
            {currentImg ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageUrl(currentImg.file, 480)}
                alt={formattedTitle}
                width={currentImg.width || 480}
                height={currentImg.height || 300}
                loading={priority ? "eager" : "lazy"}
                decoding="async"
                className={`h-full w-full object-cover transition duration-500 ease-out group-hover:scale-[1.05] ${
                  sold ? "grayscale" : ""
                }`}
              />
            ) : (
              <div className="flex h-full items-center justify-center text-slate-300">
                <CarIcon size={42} />
              </div>
            )}
          </Link>

          {/* Gradient overlay for text contrast */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/50 via-black/15 to-transparent"
          />

          {/* Select-for-PDF checkbox: 44px hit area around a 24px box */}
          <button
            type="button"
            role="checkbox"
            aria-checked={selectedForPdf}
            aria-label={`Select ${formattedTitle} to share as PDF`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              toggleCar(car);
            }}
            className="absolute left-0 top-0 z-20 flex h-11 w-11 items-center justify-center"
          >
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-md border-2 shadow-sm transition-all duration-200 ${
                selectedForPdf
                  ? "scale-110 border-brand-500 bg-brand-500 text-white"
                  : "border-white bg-black/35 text-transparent backdrop-blur-sm"
              }`}
            >
              <CheckIcon size={14} />
            </span>
          </button>

          {/* Top Left: Status / Prime badge */}
          <div className="absolute left-11 top-2.5 flex items-center gap-1 z-10">
            {sold ? (
              <span className="rounded-md bg-slate-900/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm backdrop-blur-sm">
                Sold
              </span>
            ) : booked ? (
              <span className="rounded-md bg-amber-500/95 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm backdrop-blur-sm">
                Booked
              </span>
            ) : (
              <span className="flex items-center gap-1 rounded-md bg-white/95 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-blue-700 shadow-sm backdrop-blur-sm border border-blue-100">
                <ShieldIcon size={11} className="text-blue-600" /> Prime
              </span>
            )}
          </div>

          {/* Top Right: Wishlist / Heart button with spring bounce animation */}
          <motion.button
            type="button"
            whileHover={{ scale: 1.15 }}
            whileTap={{ scale: 0.8 }}
            animate={isFavorite ? { scale: [1, 1.35, 1] } : { scale: 1 }}
            transition={{ duration: 0.3 }}
            onClick={toggleFavorite}
            aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
            className="absolute right-2.5 top-2.5 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-md transition-colors hover:bg-black/65"
          >
            <HeartIcon size={14} filled={isFavorite} />
          </motion.button>

          {/* Desktop image navigation arrows (appear on hover when multiple images exist) */}
          {totalImages > 1 && (
            <div className="pointer-events-none absolute inset-y-0 inset-x-1.5 hidden items-center justify-between opacity-0 transition-opacity duration-200 group-hover:opacity-100 md:flex z-10">
              <button
                type="button"
                onClick={prevImage}
                aria-label="Previous photo"
                className="pointer-events-auto flex h-6 w-6 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md transition hover:bg-black/80 hover:scale-110 active:scale-90"
              >
                <ArrowLeft size={12} />
              </button>
              <button
                type="button"
                onClick={nextImage}
                aria-label="Next photo"
                className="pointer-events-auto flex h-6 w-6 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md transition hover:bg-black/80 hover:scale-110 active:scale-90"
              >
                <ArrowRight size={12} />
              </button>
            </div>
          )}

          {/* Bottom Left: Location & RTO Badge tag (NAGPUR MH49) */}
          <div className="absolute bottom-2 left-2.5 z-10">
            <span className="rounded-md bg-white/95 px-2 py-0.5 text-[9.5px] font-bold tracking-wider text-slate-800 shadow-sm backdrop-blur-sm">
              {locationTag}
            </span>
          </div>

          {/* Bottom Right: Image pagination pill / slider indicator */}
          {totalImages > 1 && (
            <div className="absolute bottom-2 right-2.5 z-10 flex items-center gap-1 rounded-full bg-black/60 px-1.5 py-0.5 text-[9px] font-semibold text-white backdrop-blur-sm">
              <span>
                {activeImageIndex + 1}/{totalImages}
              </span>
              <div className="flex items-center gap-0.5 ml-0.5">
                {Array.from({ length: Math.min(totalImages, 4) }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-0.5 rounded-full transition-all duration-300 ${
                      idx === activeImageIndex % 4 ? "w-2.5 bg-white" : "w-1 bg-white/40"
                    }`}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ───────────── CARD CONTENT / DETAILS (COMPACT) ───────────── */}
        <div className="flex flex-1 flex-col p-3 sm:p-3.5">
          {/* Title */}
          <h3 className="font-display text-[14px] sm:text-[15px] font-bold leading-snug text-slate-900 group-hover:text-blue-700 transition">
            <Link
              href={`/cars/${car.slug}`}
              title={formattedTitle}
              className="line-clamp-1 focus-visible:outline-none focus-visible:underline"
              onClick={(e) => {
                if (selectionMode || longPressTriggered.current) e.preventDefault();
              }}
            >
              {formattedTitle}
            </Link>
          </h3>

          {/* Specs Subtitle: Diesel • Manual • 116.3K km • 1st owner */}
          <p className="mt-0.5 text-[11px] sm:text-[11.5px] font-medium text-slate-500 truncate">
            {car.fuel} · {car.transmission} · {formatKm(car.kmDriven)} · {ownerLabel(car.owners)}
          </p>

          {/* Condition & Inspection Badges: Ext 4.5  Eng 4.5 🔊 Inspected */}
          <div className="mt-2 flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10.5px] font-bold text-emerald-700 border border-emerald-100/80">
              <span>Ext 4.5</span>
              <span>Eng 4.5</span>
              <SpeakerIcon size={11} className="text-emerald-600" />
            </span>
            <span className="text-[10px] font-semibold text-slate-400">
              Inspected
            </span>
          </div>

          {/* Price & Timer Row */}
          <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2">
            {/* Live countdown timer with pulsing red indicator dot */}
            <div className="flex items-center gap-1.5 text-slate-700">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-500 pulse-dot shrink-0" />
              <ClockIcon size={12} className="text-slate-500" />
              <Countdown seed={car.price} />
            </div>

            {/* Price */}
            <div className="text-right">
              <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 leading-tight">
                Starting Quote
              </span>
              <span className="font-display text-[14px] sm:text-[15px] font-extrabold tracking-tight text-slate-900 leading-tight">
                {formatPrice(car.price)}
              </span>
              {!sold && (
                <span className="block text-[10px] font-semibold text-slate-500 leading-tight">
                  EMI {formatPrice(emi(car.price))}/mo*
                </span>
              )}
            </div>
          </div>

          {/* ───────────── ACTION BUTTONS WITH TACTILE SPRING ANIMATION ───────────── */}
          <div className="mt-2.5 grid grid-cols-2 gap-1.5 pt-0.5">
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => setModalMode("quote")}
              className="flex items-center justify-center rounded-lg bg-indigo-50/90 px-2 py-1.5 sm:py-2 text-[11.5px] font-bold text-indigo-700 border border-indigo-100 hover:bg-indigo-100 hover:border-indigo-200 transition-colors shadow-2xs"
            >
              Quote price
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => setModalMode("buy")}
              className="btn-shimmer flex items-center justify-center rounded-lg bg-blue-600 px-2 py-1.5 sm:py-2 text-[11.5px] font-bold text-white shadow-xs hover:bg-blue-700 transition-colors"
            >
              Buy
            </motion.button>
          </div>

        </div>
      </article>

      {/* Quote / Buy Modal */}
      {modalMode && (
        <QuoteModal
          car={{
            id: car.id || car.slug,
            slug: car.slug,
            brand: car.brand,
            model: car.model,
            variant: car.variant,
            year: car.year,
            price: car.price,
            kmDriven: car.kmDriven,
            fuel: car.fuel,
            transmission: car.transmission,
            images: car.images,
          }}
          mode={modalMode}
          whatsapp={whatsapp}
          onClose={() => setModalMode(null)}
        />
      )}
    </>
  );
}

const fmt = (n: number) => String(n).padStart(2, "0");

/** Own component so only this text re-renders every second, not the whole card. */
function Countdown({ seed }: { seed: number }) {
  const [seconds, setSeconds] = useState(() => 17 * 3600 + 12 * 60 + 4 + Math.abs(seed % 3600));
  useEffect(() => {
    const t = setInterval(() => setSeconds((v) => (v > 0 ? v - 1 : 12 * 3600)), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="font-mono text-[11px] font-semibold tracking-tight text-slate-800" suppressHydrationWarning>
      {fmt(Math.floor(seconds / 3600))}:{fmt(Math.floor((seconds % 3600) / 60))}:{fmt(seconds % 60)}
    </span>
  );
}
