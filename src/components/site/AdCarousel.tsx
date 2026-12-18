"use client";

import { useEffect, useRef, useState } from "react";
import { AdSlide } from "./Ads";

type Slide = { id: string; title: string; subtitle: string | null; cta: string | null; imageSrc: string | null; href: string };

/** Swipeable home banner; advances every 5 s unless the visitor is touching or hovering it. */
export function AdCarousel({ ads }: { ads: Slide[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const paused = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => setIndex(Math.round(el.scrollLeft / el.clientWidth));
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (ads.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => {
      const el = ref.current;
      if (!el || paused.current || document.hidden) return;
      const next = (Math.round(el.scrollLeft / el.clientWidth) + 1) % ads.length;
      el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
    }, 5000);
    return () => clearInterval(t);
  }, [ads.length]);

  const go = (i: number) => ref.current?.scrollTo({ left: i * ref.current.clientWidth, behavior: "smooth" });

  return (
    <div
      className="relative"
      onPointerEnter={() => (paused.current = true)}
      onPointerLeave={() => (paused.current = false)}
      onTouchStart={() => (paused.current = true)}
      onTouchEnd={() => setTimeout(() => (paused.current = false), 4000)}
    >
      <div ref={ref} className="flex snap-x snap-mandatory overflow-x-auto scrollbar-none" aria-roledescription="carousel" aria-label="Offers">
        {ads.map((ad, i) => (
          <div key={ad.id} className="w-full shrink-0 snap-center" aria-roledescription="slide" aria-label={`${i + 1} of ${ads.length}`}>
            <AdSlide ad={ad} priority={i === 0} />
          </div>
        ))}
      </div>
      {ads.length > 1 && (
        <div className="mt-3 flex justify-center gap-1">
          {ads.map((ad, i) => (
            <button
              key={ad.id}
              type="button"
              onClick={() => go(i)}
              aria-label={`Show offer ${i + 1}`}
              aria-current={i === index}
              className="flex h-6 items-center px-1"
            >
              <span className={`block h-1.5 rounded-full transition-all ${i === index ? "w-6 bg-ink-900" : "w-1.5 bg-ink-300"}`} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
