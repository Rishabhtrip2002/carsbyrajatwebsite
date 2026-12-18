"use client";

import { useState, useRef, useEffect, useCallback, MouseEvent, TouchEvent, type PointerEvent } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { emi, formatKm, priceLakh, priceShort } from "@/lib/format";
import { imageUrl } from "@/lib/format";
import { CarIcon, CheckIcon, HeartIcon, ArrowLeft, ArrowRight, PinIcon } from "@/components/icons";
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
  oldPrice?: number | null;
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
  const [modalMode, setModalMode] = useState<"quote" | null>(null);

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

  const formattedTitle = `${car.year} ${car.brand} ${car.model}${car.variant ? " " + car.variant : ""}`;
  const headline = `${car.year} ${car.brand} ${car.model}`;
  const chips = [formatKm(car.kmDriven), car.fuel, car.transmission === "Automatic" ? "Auto" : car.transmission, car.regState].filter(Boolean) as string[];
  const struck = car.oldPrice && car.oldPrice > car.price ? car.oldPrice : null;
  const blockNav = (e: MouseEvent) => {
    if (selectionMode || longPressTriggered.current) e.preventDefault();
  };

  return (
    <>
      <article
        onPointerDown={startLongPress}
        onPointerMove={onPressMove}
        onPointerUp={cancelLongPress}
        onPointerLeave={cancelLongPress}
        onPointerCancel={cancelLongPress}
        onClick={handleCardClick}
        className={`group relative flex h-full flex-col overflow-hidden rounded-2xl bg-white transition-all duration-300 hover:-translate-y-1 ${
          selectionMode ? "cursor-pointer" : ""
        } ${
          selectedForPdf
            ? "ring-2 ring-brand-500 shadow-[0_14px_32px_-8px_rgba(249,138,12,0.25)]"
            : "ring-1 ring-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.06),0_8px_24px_-12px_rgba(15,23,42,0.14)] hover:shadow-[0_18px_40px_-14px_rgba(15,23,42,0.28)]"
        }`}
      >
        {/* ───────────── PHOTO ───────────── */}
        <div
          className="relative aspect-[16/10] w-full overflow-hidden bg-gradient-to-b from-slate-50 to-slate-200/70 select-none"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <Link href={`/cars/${car.slug}`} aria-label={`View ${formattedTitle}`} className="block h-full w-full" onClick={blockNav}>
            {currentImg ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageUrl(currentImg.file, 480)}
                alt={formattedTitle}
                width={currentImg.width || 480}
                height={currentImg.height || 300}
                loading={priority ? "eager" : "lazy"}
                decoding="async"
                className={`h-full w-full object-cover transition duration-500 ease-out group-hover:scale-[1.04] ${sold ? "grayscale" : ""}`}
              />
            ) : (
              <div className="flex h-full items-center justify-center text-slate-300">
                <CarIcon size={42} />
              </div>
            )}
          </Link>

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
                selectedForPdf ? "scale-110 border-brand-500 bg-brand-500 text-white" : "border-white bg-black/30 text-transparent backdrop-blur-sm"
              }`}
            >
              <CheckIcon size={14} />
            </span>
          </button>

          {(sold || booked) && (
            <span
              className={`absolute left-11 top-3 z-10 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm ${
                sold ? "bg-slate-900/90" : "bg-amber-500"
              }`}
            >
              {sold ? "Sold" : "Booked"}
            </span>
          )}

          <motion.button
            type="button"
            whileTap={{ scale: 0.8 }}
            animate={isFavorite ? { scale: [1, 1.3, 1] } : { scale: 1 }}
            transition={{ duration: 0.3 }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={toggleFavorite}
            aria-label={isFavorite ? "Remove from shortlist" : "Add to shortlist"}
            aria-pressed={isFavorite}
            className="absolute right-1 top-1 z-10 flex h-11 w-11 items-center justify-center"
          >
            <span className={`flex h-8 w-8 items-center justify-center rounded-full bg-white/95 shadow-sm ${isFavorite ? "text-rose-500" : "text-slate-800"}`}>
              <HeartIcon size={17} filled={isFavorite} />
            </span>
          </motion.button>

          {totalImages > 1 && (
            <div className="pointer-events-none absolute inset-y-0 inset-x-1.5 z-10 hidden items-center justify-between opacity-0 transition-opacity duration-200 group-hover:opacity-100 md:flex">
              <button type="button" onClick={prevImage} aria-label="Previous photo" className="pointer-events-auto flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow transition hover:scale-110">
                <ArrowLeft size={13} />
              </button>
              <button type="button" onClick={nextImage} aria-label="Next photo" className="pointer-events-auto flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow transition hover:scale-110">
                <ArrowRight size={13} />
              </button>
            </div>
          )}

          {totalImages > 1 && (
            <span className="absolute bottom-2 right-2 z-10 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
              {activeImageIndex + 1}/{totalImages}
            </span>
          )}

          {/* Assurance tab, tucked into the photo's bottom-left corner */}
          <span className="absolute bottom-0 left-0 z-10 flex items-center gap-1.5 rounded-tr-2xl bg-white py-1.5 pl-3 pr-4 text-[12px] font-semibold text-slate-900">
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-brand-gradient text-[9px] font-black text-ink-900">R</span>
            Cars By Rajat Assured
          </span>
        </div>

        {/* ───────────── DETAILS ───────────── */}
        <div className="flex flex-1 flex-col px-3.5 pb-3 pt-2">
          <h3 className="truncate text-[15.5px] font-semibold leading-snug text-slate-900">
            <Link href={`/cars/${car.slug}`} title={formattedTitle} onClick={blockNav} className="focus-visible:underline focus-visible:outline-none">
              {headline}
              {car.variant && <span className="ml-1.5 text-[13px] font-normal uppercase text-slate-500">{car.variant}</span>}
            </Link>
          </h3>

          <ul className="mt-2 flex h-[26px] flex-wrap gap-1.5 overflow-hidden" aria-label="Key specs">
            {chips.map((c) => (
              <li key={c} className="rounded-md bg-slate-100 px-2 py-[3px] text-[12px] font-medium text-slate-600">
                {c}
              </li>
            ))}
          </ul>

          <div className="mt-auto pt-3">
            <div className="flex flex-wrap items-end justify-between gap-x-2 gap-y-1">
              {!sold ? (
                <span className="whitespace-nowrap border-b border-dashed border-slate-500 text-[13px] font-semibold leading-tight text-slate-900">
                  EMI ₹{emi(car.price).toLocaleString("en-IN")}/m*
                </span>
              ) : (
                <span className="text-[13px] font-semibold text-slate-500">Sold</span>
              )}
              <span className="ml-auto whitespace-nowrap text-right leading-tight">
                {struck && <span className="mr-1.5 text-[13px] text-slate-400 line-through">{priceShort(struck)}</span>}
                <span className="font-display text-[17px] font-bold tracking-tight text-slate-900">{priceLakh(car.price)}</span>
              </span>
            </div>
            <p className="mt-1 text-right text-[12px] text-slate-500">Includes RC transfer &amp; more</p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-3.5 py-2 text-[12.5px] text-slate-600">
          <span className="flex min-w-0 items-center gap-1.5">
            <PinIcon size={14} className="shrink-0 text-slate-500" />
            <span className="truncate">Cars By Rajat, Nagpur</span>
          </span>
          {!sold && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                setModalMode("quote");
              }}
              className="-my-2 -mr-2 min-h-11 shrink-0 px-2 text-[12.5px] font-bold text-brand-600 hover:text-brand-700"
            >
              Get best price
            </button>
          )}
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
