import Link from "next/link";
import type { BudgetBracket } from "@/lib/cars";
import { imageUrl } from "@/lib/format";
import { ArrowRight, CarIcon } from "@/components/icons";

export function BudgetSection({ brackets, total }: { brackets: BudgetBracket[]; total: number }) {
  return (
    <section className="bg-white pt-12 pb-4 sm:pt-20" aria-labelledby="budget-h">
      <div className="container-x">
        <p className="eyebrow">Shop by budget</p>
        <h2 id="budget-h" className="mt-2 font-display text-2xl font-extrabold tracking-tight text-ink-900 sm:text-3xl">
          What&apos;s your budget?
        </h2>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {brackets.map((b) => (
            <Link
              key={b.value}
              href={`/cars?budget=${b.value}`}
              className="group relative flex min-h-[148px] flex-col overflow-hidden rounded-2xl border border-ink-100 bg-ink-50 p-3.5 transition active:scale-[0.98] hover:border-brand-300 hover:shadow-card sm:min-h-[176px] sm:p-5"
            >
              <span className="relative z-10 font-display text-[15px] font-bold leading-snug text-ink-900 sm:text-lg">
                {b.label}
              </span>
              <span className="relative z-10 mt-1 text-xs font-semibold text-brand-600 sm:text-sm">
                {b.count > 0 ? `${b.count} ${b.count === 1 ? "Car" : "Cars"}` : "Coming soon"}
              </span>
              <span className="absolute -bottom-1 -right-3 aspect-[16/10] w-[78%] overflow-hidden rounded-tl-2xl bg-ink-100 shadow-[0_-6px_18px_-10px_rgb(11_13_18/0.35)] transition duration-300 group-hover:-translate-x-1 group-hover:-translate-y-1">
                {b.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={imageUrl(b.image.file, 480)}
                    alt=""
                    width={b.image.width || 480}
                    height={b.image.height || 300}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="flex h-full items-center justify-center text-ink-300">
                    <CarIcon size={34} />
                  </span>
                )}
              </span>
            </Link>
          ))}
        </div>

        <Link
          href="/cars"
          className="btn-dark mt-4 flex w-full !py-3.5 text-base sm:mt-5"
        >
          Explore All {total > 0 ? `${total} ` : ""}Cars <ArrowRight size={18} />
        </Link>
      </div>
    </section>
  );
}
