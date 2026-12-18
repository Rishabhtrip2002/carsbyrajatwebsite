import { CarIcon } from "@/components/icons";

type AdView = { title: string; subtitle: string | null; cta: string | null; imageSrc: string | null; href: string };

/** Wide promo slide: photo with headline on a dark fade. Used by the home banner and the car page. */
export function AdSlide({ ad, priority = false }: { ad: AdView; priority?: boolean }) {
  return (
    <a
      href={ad.href}
      rel="sponsored noopener"
      className="group relative block aspect-[16/8] w-full overflow-hidden rounded-2xl bg-ink-900 sm:aspect-[3/1] sm:rounded-3xl"
    >
      {ad.imageSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={ad.imageSrc}
          alt=""
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.03]"
        />
      ) : (
        <span className="absolute inset-0 flex items-center justify-end pr-10 text-white/20"><CarIcon size={96} /></span>
      )}
      <span aria-hidden className="absolute inset-0 bg-gradient-to-r from-ink-950/85 via-ink-950/45 to-transparent" />
      <span className="relative flex h-full max-w-[78%] flex-col justify-center gap-1.5 p-5 text-white sm:max-w-[55%] sm:gap-2 sm:p-10">
        <span className="w-fit rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em] backdrop-blur">Featured</span>
        <span className="font-display text-lg font-extrabold leading-tight sm:text-3xl lg:text-4xl">{ad.title}</span>
        {ad.subtitle && <span className="line-clamp-2 text-xs text-white/80 sm:text-base">{ad.subtitle}</span>}
        <span className="btn-brand mt-1.5 w-fit !px-4 !py-2 text-xs sm:mt-3 sm:!px-6 sm:!py-3 sm:text-sm">{ad.cta || "View offer"} →</span>
      </span>
    </a>
  );
}

/** Ad sized like a car card, for the Buy Cars grid. */
export function AdCard({ ad }: { ad: AdView }) {
  return (
    <a
      href={ad.href}
      rel="sponsored noopener"
      className="group relative flex h-full flex-col overflow-hidden rounded-[18px] border border-brand-200 bg-gradient-to-b from-brand-50 to-white shadow-[0_2px_12px_rgba(15,23,42,0.05)] transition hover:-translate-y-1 hover:shadow-lift"
    >
      <span className="relative block aspect-[16/10] overflow-hidden bg-ink-100">
        {ad.imageSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={ad.imageSrc} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
        ) : (
          <span className="flex h-full items-center justify-center text-ink-300"><CarIcon size={42} /></span>
        )}
        <span className="absolute left-2.5 top-2.5 rounded-md bg-ink-900/85 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">Featured</span>
      </span>
      <span className="flex flex-1 flex-col p-4">
        <span className="font-display text-base font-bold leading-snug text-ink-900">{ad.title}</span>
        {ad.subtitle && <span className="mt-1 line-clamp-2 text-sm text-ink-600">{ad.subtitle}</span>}
        <span className="mt-auto pt-3 text-sm font-bold text-brand-600">{ad.cta || "View offer"} →</span>
      </span>
    </a>
  );
}
