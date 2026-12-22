"use client";

import { useRef, useState, useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight } from "@/components/icons";
import { CarCard, type CardCar } from "./CarCard";

interface CarSectionSliderProps {
  title: string;
  eyebrow?: string;
  subtitle?: string;
  cars: CardCar[];
  viewAllHref?: string;
  viewAllText?: string;
  whatsapp?: string;
  priorityFirst?: boolean;
  itemClassName?: string;
  /** `sizes` for the card photos; keep it in line with itemClassName's widths. */
  imageSizes?: string;
}

export function CarSectionSlider({
  title,
  eyebrow,
  subtitle,
  cars,
  viewAllHref,
  viewAllText = "View all",
  whatsapp,
  priorityFirst = false,
  itemClassName = "w-[84vw] max-w-[330px] sm:w-[310px]",
  // min-resolution: cap 3× phones at ~2× pixels (see CARD_IMAGE_SIZES)
  imageSizes = "(min-width: 640px) 310px, (min-resolution: 2.5dppx) 56vw, 84vw",
}: CarSectionSliderProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  // Mouse drag-to-scroll (touch already scrolls natively)
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || e.button !== 0 || !scrollRef.current) return;
    drag.current = { x: e.clientX, left: scrollRef.current.scrollLeft, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !scrollRef.current) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) < 6) return;
    if (!d.moved) {
      d.moved = true;
      setDragging(true);
    }
    scrollRef.current.scrollLeft = d.left - dx;
  };
  const endDrag = () => {
    if (!drag.current) return;
    const moved = drag.current.moved;
    setDragging(false);
    // Keep `moved` until the click that follows this pointerup has been swallowed.
    if (moved) setTimeout(() => (drag.current = null), 0);
    else drag.current = null;
  };
  const onClickCapture = (e: React.MouseEvent) => {
    if (drag.current?.moved) {
      e.preventDefault();
      e.stopPropagation();
      drag.current = null;
    }
  };

  const checkScroll = () => {
    if (!scrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
    setCanScrollLeft(scrollLeft > 10);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 10);
  };

  useEffect(() => {
    checkScroll();
    const el = scrollRef.current;
    if (el) {
      el.addEventListener("scroll", checkScroll, { passive: true });
      window.addEventListener("resize", checkScroll);
    }
    return () => {
      if (el) el.removeEventListener("scroll", checkScroll);
      window.removeEventListener("resize", checkScroll);
    };
  }, [cars]);

  const scroll = (direction: "left" | "right") => {
    if (!scrollRef.current) return;
    // Calculate scroll amount: roughly one or two card widths + gap (~265px)
    const cardWidth = 320;
    const current = scrollRef.current.scrollLeft;
    const target = direction === "left" ? current - cardWidth * 1.5 : current + cardWidth * 1.5;
    scrollRef.current.scrollTo({
      left: target,
      behavior: "smooth",
    });
  };

  if (!cars || cars.length === 0) return null;

  return (
    <div className="w-full">
      {/* ───────────── SECTION HEADER ───────────── */}
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 mt-0.5">
            {title}
          </h2>
          {subtitle && <p className="mt-0.5 text-xs sm:text-sm text-slate-500">{subtitle}</p>}
        </div>

        <div className="flex items-center gap-2.5">
          {viewAllHref && (
            <Link
              href={viewAllHref}
              className="group inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-blue-600 hover:text-blue-700 transition mr-1"
            >
              <span>{viewAllText}</span>
              <ArrowRight size={14} className="transition group-hover:translate-x-1" />
            </Link>
          )}

          {/* Navigation Arrows with Tactile Hover & Tap Animations */}
          <div className="flex items-center gap-1.5">
            <motion.button
              type="button"
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => scroll("left")}
              disabled={!canScrollLeft}
              aria-label="Previous cars"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-xs transition-colors hover:bg-slate-50 hover:border-slate-300 disabled:opacity-30 disabled:pointer-events-none"
            >
              <ArrowLeft size={14} />
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => scroll("right")}
              disabled={!canScrollRight}
              aria-label="Next cars"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-xs transition-colors hover:bg-slate-50 hover:border-slate-300 disabled:opacity-30 disabled:pointer-events-none"
            >
              <ArrowRight size={14} />
            </motion.button>
          </div>
        </div>
      </div>

      {/* ───────────── HORIZONTAL SLIDER CAROUSEL (COMPACT) ───────────── */}
      <div
        ref={scrollRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onClickCapture={onClickCapture}
        onDragStart={(e) => e.preventDefault()}
        className={`flex gap-3.5 sm:gap-4 overflow-x-auto scrollbar-none pb-3 pt-1 -mx-4 px-4 scroll-px-4 sm:mx-0 sm:px-0 sm:scroll-px-0 ${
          dragging ? "cursor-grabbing select-none" : "snap-x snap-mandatory scroll-smooth sm:cursor-grab"
        }`}
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {cars.map((car, idx) => (
          <div
            key={car.id || car.slug}
            className={`${itemClassName} flex-shrink-0 snap-start`}
          >
            <CarCard
              car={car}
              priority={priorityFirst && idx < 2}
              whatsapp={whatsapp}
              imageSizes={imageSizes}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
