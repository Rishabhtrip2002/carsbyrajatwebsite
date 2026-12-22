import Link from "next/link";
import type { BudgetBracket } from "@/lib/cars";
import { imageSrcSet, imageUrl } from "@/lib/format";
import { ArrowRight, CarIcon } from "@/components/icons";

export function BudgetSection({ brackets, total }: { brackets: BudgetBracket[]; total: number }) {
  return (
    <section className="bg-white pb-4 pt-10 sm:pt-14" aria-labelledby="budget-h">
      <div className="container-x grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end sm:gap-6">
        <div>
          <p className="eyebrow">Shop by budget</p>
          <h2 id="budget-h" className="mt-2 font-display text-2xl font-extrabold tracking-tight text-ink-900 sm:text-3xl">
            What&apos;s your budget?
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:col-span-2 sm:gap-4 lg:grid-cols-4">
          {brackets.map((b) => (
            <Link
              key={b.value}
              href={`/cars?budget=${b.value}`}
              className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-ink-100 bg-white transition-[border-color,box-shadow] hover:border-brand-300 hover:shadow-card focus-visible:border-brand-500 active:bg-ink-50"
            >
              <span className="block aspect-[3/2] w-full overflow-hidden bg-ink-50">
                {b.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={imageUrl(b.image.file, 480)}
                    srcSet={imageSrcSet(b.image.file)}
                    sizes="(min-width: 1024px) 290px, (min-resolution: 2.5dppx) 31vw, 46vw"
                    alt=""
                    width={b.image.width || 480}
                    height={b.image.height || 320}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.025]"
                  />
                ) : (
                  <span className="flex h-full items-center justify-center text-ink-300">
                    <CarIcon size={34} />
                  </span>
                )}
              </span>
              <span className="flex flex-1 flex-col gap-1 p-3 sm:p-4">
                <span className="font-display text-sm font-bold leading-snug text-ink-900 min-[375px]:text-[15px] sm:text-lg">
                  {b.label}
                </span>
                <span className="mt-auto flex items-center justify-between gap-1 text-xs font-semibold text-brand-700 sm:text-sm">
                  {b.count > 0 ? `${b.count} ${b.count === 1 ? "Car" : "Cars"}` : "Coming soon"}
                  <ArrowRight size={16} className="shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
                </span>
              </span>
            </Link>
          ))}
        </div>

        <Link href="/cars" className="btn-dark min-h-12 sm:col-start-2 sm:row-start-1">
          Explore All {total > 0 ? `${total} ` : ""}Cars <ArrowRight size={18} />
        </Link>
      </div>
    </section>
  );
}
