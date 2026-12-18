"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { animate, motion, useMotionValue, useSpring } from "framer-motion";
import { ArrowRight, CheckIcon } from "@/components/icons";

const EASE = [0.16, 1, 0.3, 1] as const;

// Must match the studio backdrop of /images/hero-rolls.webp so the photo melts into the section.
const STUDIO = "#f6f6f6";

// Positions are % of the car image box.
const HOTSPOTS = [
  { x: 19, y: 31, label: "Engine & electricals checked" },
  { x: 49, y: 46, label: "Body inspected" },
  { x: 84, y: 40, label: "Accident history verified" },
];

/** Ink wordmark with a gold glow that sweeps continuously and follows the cursor while it moves. */
function HeroWordmark() {
  const svgRef = useRef<SVGSVGElement>(null);
  const x = useMotionValue(-400);
  const y = useMotionValue(140);
  const sx = useSpring(x, { stiffness: 140, damping: 22 });
  const sy = useSpring(y, { stiffness: 140, damping: 22 });

  useEffect(() => {
    // The gold glow sweeps across the letters non-stop; a mouse takes over while it moves, then the sweep resumes.
    let sweep: ReturnType<typeof animate> | null = null;
    let resume: ReturnType<typeof setTimeout> | undefined;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const startSweep = () => {
      sweep?.stop();
      if (still) return;
      y.set(150);
      sweep = animate(x, [-300, 1900], { duration: 3.4, ease: "easeInOut", repeat: Infinity, repeatType: "reverse", repeatDelay: 0.3 });
    };
    const intro = setTimeout(startSweep, 1200);
    const section = svgRef.current?.closest("section");
    const onMove = (e: PointerEvent) => {
      const svg = svgRef.current;
      if (e.pointerType !== "mouse" || !svg) return;
      sweep?.stop();
      clearTimeout(resume);
      const r = svg.getBoundingClientRect();
      x.set(((e.clientX - r.left) / r.width) * 1600);
      y.set(((e.clientY - r.top) / r.height) * 260);
      resume = setTimeout(startSweep, 1800);
    };
    const onLeave = () => {
      clearTimeout(resume);
      startSweep();
    };
    section?.addEventListener("pointermove", onMove);
    section?.addEventListener("pointerleave", onLeave);
    return () => {
      clearTimeout(intro);
      clearTimeout(resume);
      sweep?.stop();
      section?.removeEventListener("pointermove", onMove);
      section?.removeEventListener("pointerleave", onLeave);
    };
  }, [x, y]);

  const text = {
    x: 800,
    y: 222,
    textAnchor: "middle" as const,
    textLength: 1560,
    lengthAdjust: "spacingAndGlyphs" as const,
    fontWeight: 800,
    fontSize: 250,
    style: { fontFamily: "var(--font-display), sans-serif" },
  };

  return (
    <motion.div
      aria-hidden
      initial={{ opacity: 0, y: "60%" }}
      animate={{ opacity: 1, y: "0%" }}
      transition={{ duration: 1.1, delay: 0.25, ease: EASE }}
      className="pointer-events-none select-none"
    >
      <svg ref={svgRef} viewBox="0 0 1600 260" className="block h-auto w-full overflow-visible">
        <defs>
          {/* See-through fill that thins out toward the car, so the letters read as rising from behind it */}
          <linearGradient id="hw-ink" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0b0d12" stopOpacity="0.5" />
            <stop offset="65%" stopColor="#0b0d12" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#0b0d12" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="hw-gold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffb347" stopOpacity="0.95" />
            <stop offset="60%" stopColor="#f98a0c" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#f98a0c" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="hw-sweep" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#fff" stopOpacity="0" />
            <stop offset="50%" stopColor="#fff" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="hw-spot-grad">
            <stop offset="0%" stopColor="#fff" />
            <stop offset="100%" stopColor="#000" />
          </radialGradient>
          <mask id="hw-spot" maskUnits="userSpaceOnUse" x="-200" y="-200" width="2000" height="660">
            <motion.circle cx={sx} cy={sy} r="280" fill="url(#hw-spot-grad)" />
          </mask>
          <mask id="hw-text">
            <text {...text} fill="#fff">CARS BY RAJAT</text>
          </mask>
        </defs>

        <text {...text} fill="url(#hw-ink)">CARS BY RAJAT</text>
        <g mask="url(#hw-spot)">
          <text {...text} fill="url(#hw-gold)">CARS BY RAJAT</text>
        </g>
        <g mask="url(#hw-text)">
          <rect x="-400" y="0" width="400" height="260" fill="url(#hw-sweep)" className="wm-sweep" />
        </g>
      </svg>
    </motion.div>
  );
}

/** Studio car parked in front of the wordmark; its backdrop matches STUDIO so the lower letters sink behind it. */
function HeroCar() {
  return (
    <div
      className="hero-car-plane relative z-10 -mt-[5.75%] sm:-mt-[5.25%]"
      style={{ backgroundColor: STUDIO }}
    >
      <motion.div
        initial={{ opacity: 0, x: 80 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.9, delay: 0.1, ease: EASE }}
        className="relative mx-auto aspect-[1050/360] w-full sm:w-[74%]"
      >
        <Image
          src="/images/hero-rolls.webp"
          alt="White luxury coupe, side profile"
          fill
          priority
          sizes="(min-width: 1280px) 920px, (min-width: 640px) 74vw, 96vw"
          className="hero-car-edges object-contain"
        />

        {HOTSPOTS.map((h, i) => (
          <motion.div
            key={h.label}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, delay: 0.9 + i * 0.1, ease: EASE }}
            className="group absolute hidden -translate-x-1/2 -translate-y-1/2 sm:block"
            style={{ left: `${h.x}%`, top: `${h.y}%` }}
          >
            <span className="relative flex h-5 w-5 items-center justify-center">
              <span className="absolute inset-0 animate-ping rounded-full bg-brand-500/40" />
              <span className="relative h-2.5 w-2.5 rounded-full bg-brand-500 ring-4 ring-white shadow" />
            </span>
            <span className="pointer-events-none absolute bottom-full left-1/2 mb-2 hidden -translate-x-1/2 whitespace-nowrap rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-bold text-ink-900 shadow-[0_10px_24px_-12px_rgba(11,13,18,0.5)] ring-1 ring-ink-900/5 backdrop-blur lg:block">
              {h.label}
            </span>
          </motion.div>
        ))}
      </motion.div>
    </div>
  );
}

export function HomeHero() {
  return (
    <section
      className="relative isolate flex flex-col overflow-hidden text-ink-900 sm:min-h-[100svh]"
      style={{ backgroundColor: STUDIO }}
      aria-labelledby="hero-h"
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_30%_at_50%_0%,rgba(255,179,71,0.18),transparent_70%)]" />
      </div>

      <div className="container-x relative z-10 flex flex-1 flex-col justify-center pb-8 pt-24 sm:pt-28 lg:pb-10">
        <h1 id="hero-h" className="sr-only">Cars By Rajat — Trusted pre-owned cars in Nagpur</h1>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE }}
          className="mb-4 flex items-center justify-between gap-4 text-[10px] font-bold uppercase tracking-[0.32em] text-ink-500 sm:mb-6 sm:text-[11px]"
        >
          <span className="inline-flex items-center gap-2.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 pulse-dot" />
            Nagpur · Maharashtra
          </span>
          <span className="hidden sm:inline">Handpicked · Inspected · Delivered</span>
        </motion.div>

        <HeroWordmark />
        <HeroCar />

        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4, ease: EASE }}
          className="mt-5 text-center text-[15px] leading-relaxed text-ink-600 sm:hidden"
        >
          Handpicked, inspected pre-owned cars in Nagpur with <span className="font-semibold text-ink-900">transparent prices</span>.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.5, ease: EASE }}
          className="relative z-10 mt-4 flex flex-col items-stretch justify-center gap-3 sm:mt-6 sm:flex-row sm:items-center sm:gap-4"
        >
          <Link
            href="/cars"
            className="btn-dark btn-shimmer group !px-10 !py-4 text-base shadow-[0_18px_36px_-14px_rgba(11,13,18,0.6)] sm:min-w-[220px]"
          >
            Buy Car <ArrowRight size={18} className="transition group-hover:translate-x-1" />
          </Link>
          <Link
            href="/sell-your-car"
            className="btn-brand btn-shimmer group !px-10 !py-4 text-base sm:min-w-[220px]"
          >
            Sell Car <ArrowRight size={18} className="transition group-hover:translate-x-1" />
          </Link>
        </motion.div>

        <motion.ul
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.7, ease: EASE }}
          className="mt-5 flex justify-center gap-4 text-xs font-semibold text-ink-600 sm:hidden"
        >
          {["Inspected", "Easy finance", "RC transfer"].map((t) => (
            <li key={t} className="inline-flex items-center gap-1">
              <CheckIcon size={13} className="text-emerald-600" /> {t}
            </li>
          ))}
        </motion.ul>
      </div>
    </section>
  );
}
