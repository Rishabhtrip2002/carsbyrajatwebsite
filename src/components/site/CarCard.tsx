"use client";

import { useState, useRef, useEffect, useCallback, MouseEvent, TouchEvent, type PointerEvent } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { emi, formatKm, imageSrcSet, imageUrl, priceLakh, priceShort } from "@/lib/format";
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

/** Default `sizes`: catalogue grid (1 column on phones, 2 on tablets, ~300px cards on desktop).
 *  The min-resolution entry caps 3× phones at ~2× pixels: no visible difference on a card,
 *  ~40% fewer bytes. (Full resolution is kept for the car page gallery and zoom.) */
export const CARD_IMAGE_SIZES = "(min-width: 1280px) 300px, (min-width: 640px) 45vw, (min-resolution: 2.5dppx) 62vw, 92vw";

export function CarCard({
  car,
  priority = false,
  whatsapp = "918378070386",
  imageSizes = CARD_IMAGE_SIZES,
}: {
  car: CardCar;
  priority?: boolean;
  whatsapp?: string;
  /** How wide the card's photo renders, so the browser fetches the right width from the srcset. */
  imageSizes?: string;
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
        className={`@container group relative flex h-full flex-col overflow-hidden rounded-2xl bg-white transition-all duration-300 hover:-translate-y-1 ${
          selectionMode ? "cursor-pointer" : ""
        } ${
          selectedForPdf
            ? "ring-2 ring-brand-500 shadow-[0_14px_32px_-8px_rgba(249,138,12,0.25)]"
            : "ring-1 ring-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.06),0_8px_24px_-12px_rgba(15,23,42,0.14)] hover:shadow-[0_18px_40px_-14px_rgba(15,23,42,0.28)]"
        }`}
      >
        {/* ───────────── PHOTO ───────────── */}
        <div
          className="relative aspect-[4/3] w-full overflow-hidden @min-[15rem]:aspect-[16/10] bg-gradient-to-b from-slate-50 to-slate-200/70 select-none"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <Link href={`/cars/${car.slug}`} aria-label={`View ${formattedTitle}`} className="block h-full w-full" onClick={blockNav}>
            {currentImg ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageUrl(currentImg.file, 800)}
                srcSet={imageSrcSet(currentImg.file)}
                // "auto" lets supporting browsers size lazy images from the real rendered width.
                sizes={priority ? imageSizes : `auto, ${imageSizes}`}
                alt={formattedTitle}
                width={currentImg.width || 480}
                height={currentImg.height || 300}
                loading={priority ? "eager" : "lazy"}
                fetchPriority={priority && activeImageIndex === 0 ? "high" : undefined}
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
              className={`flex h-5 w-5 items-center justify-center rounded-md border-2 shadow-sm @min-[15rem]:h-6 @min-[15rem]:w-6 transition-all duration-200 ${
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
            <span className={`flex h-7 w-7 items-center justify-center rounded-full bg-white/95 shadow-sm @min-[15rem]:h-8 @min-[15rem]:w-8 ${isFavorite ? "text-rose-500" : "text-slate-800"}`}>
              <HeartIcon size={17} filled={isFavorite} />
            </span>
          </motion.button>

          {totalImages > 1 && (
            <div className="pointer-events-none absolute inset-y-0 inset-x-1 z-10 flex items-center justify-between opacity-100 transition-opacity duration-200 @min-[15rem]:inset-x-1.5 md:opacity-0 md:group-hover:opacity-100">
              <button type="button" onClick={prevImage} onPointerDown={(e) => e.stopPropagation()} aria-label="Previous photo" className="pointer-events-auto flex h-6 w-6 items-center justify-center rounded-full bg-white/85 text-slate-800 shadow transition hover:scale-110 active:scale-95 @min-[15rem]:h-7 @min-[15rem]:w-7">
                <ArrowLeft size={13} />
              </button>
              <button type="button" onClick={nextImage} onPointerDown={(e) => e.stopPropagation()} aria-label="Next photo" className="pointer-events-auto flex h-6 w-6 items-center justify-center rounded-full bg-white/85 text-slate-800 shadow transition hover:scale-110 active:scale-95 @min-[15rem]:h-7 @min-[15rem]:w-7">
                <ArrowRight size={13} />
              </button>
            </div>
          )}

          {totalImages > 1 && (
            <span className="absolute bottom-1.5 right-1.5 z-10 rounded-full bg-black/55 px-1.5 py-0.5 text-[9.5px] font-semibold text-white backdrop-blur-sm @min-[15rem]:bottom-2 @min-[15rem]:right-2 @min-[15rem]:px-2 @min-[15rem]:text-[10px]">
              {activeImageIndex + 1}/{totalImages}
            </span>
          )}

          {/* Assurance tab, tucked into the photo's bottom-left corner (just the badge on narrow cards) */}
          <span
            title="Cars By Rajat Assured"
            className="absolute bottom-0 left-0 z-10 flex items-center gap-1 rounded-tr-xl bg-white py-1 pl-1.5 pr-2 text-[10.5px] font-semibold text-slate-900 @min-[15rem]:gap-1.5 @min-[15rem]:rounded-tr-2xl @min-[15rem]:py-1.5 @min-[15rem]:pl-3 @min-[15rem]:pr-4 @min-[15rem]:text-[12px]"
          >
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-brand-gradient text-[9px] font-black text-ink-900">R</span>
            <span className="hidden @min-[15rem]:inline">Cars By Rajat Assured</span>
            <span className="@min-[15rem]:hidden">Assured</span>
          </span>
        </div>

        {/* ───────────── DETAILS ───────────── */}
        <div className="flex flex-1 flex-col px-2.5 pb-2.5 pt-2 @min-[15rem]:px-3.5 @min-[15rem]:pb-3">
          <h3 className="truncate text-[13.5px] font-semibold leading-snug text-slate-900 @min-[15rem]:text-[15.5px]">
            <Link href={`/cars/${car.slug}`} title={formattedTitle} onClick={blockNav} className="focus-visible:underline focus-visible:outline-none">
              {headline}
              {car.variant && <span className="ml-1.5 hidden text-[13px] font-normal uppercase text-slate-500 @min-[15rem]:inline">{car.variant}</span>}
            </Link>
          </h3>
          {car.variant && <p className="truncate text-[11px] uppercase text-slate-500 @min-[15rem]:hidden">{car.variant}</p>}

          <ul className="mt-1.5 flex h-[21px] flex-wrap gap-1 overflow-hidden @min-[15rem]:mt-2 @min-[15rem]:h-[26px] @min-[15rem]:gap-1.5" aria-label="Key specs">
            {chips.map((c) => (
              <li key={c} className="rounded-md bg-slate-100 px-1.5 py-[2px] text-[10.5px] font-medium text-slate-600 @min-[15rem]:px-2 @min-[15rem]:py-[3px] @min-[15rem]:text-[12px]">
                {c}
              </li>
            ))}
          </ul>

          <div className="mt-auto pt-2.5 @min-[15rem]:pt-3">
            <div className="flex flex-col-reverse items-start gap-y-1 @min-[15rem]:flex-row @min-[15rem]:flex-wrap @min-[15rem]:items-end @min-[15rem]:justify-between @min-[15rem]:gap-x-2">
              {!sold ? (
                <span className="whitespace-nowrap border-b border-dashed border-slate-500 text-[11.5px] font-semibold leading-tight text-slate-900 @min-[15rem]:text-[13px]">
                  EMI ₹{emi(car.price).toLocaleString("en-IN")}/m*
                </span>
              ) : (
                <span className="text-[13px] font-semibold text-slate-500">Sold</span>
              )}
              <span className="whitespace-nowrap leading-tight @min-[15rem]:ml-auto @min-[15rem]:text-right">
                {struck && <span className="mr-1.5 text-[11.5px] text-slate-400 line-through @min-[15rem]:text-[13px]">{priceShort(struck)}</span>}
                <span className="font-display text-[15.5px] font-bold tracking-tight text-slate-900 @min-[15rem]:text-[17px]">{priceLakh(car.price)}</span>
              </span>
            </div>
            <p className="mt-1 hidden text-right text-[12px] text-slate-500 @min-[15rem]:block">Includes RC transfer &amp; more</p>
          </div>
        </div>

        <div className="flex items-center justify-center gap-2 border-t border-slate-100 bg-slate-50 px-2.5 py-1.5 text-[12.5px] text-slate-600 @min-[15rem]:justify-between @min-[15rem]:px-3.5 @min-[15rem]:py-2">
          <span className="hidden min-w-0 items-center gap-1.5 @min-[15rem]:flex">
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
              className="-my-1.5 min-h-10 shrink-0 px-2 text-[12px] font-bold text-brand-600 hover:text-brand-700 @min-[15rem]:-my-2 @min-[15rem]:-mr-2 @min-[15rem]:min-h-11 @min-[15rem]:text-[12.5px]"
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
