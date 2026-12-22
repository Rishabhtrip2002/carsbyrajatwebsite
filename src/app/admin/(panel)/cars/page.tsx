import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { carTitle, formatKm, formatPrice, timeAgo } from "@/lib/format";
import { imageUrl } from "@/lib/cars";
import { CAR_STATUSES } from "@/lib/constants";
import { PageHeader, Panel, EmptyState } from "@/components/admin/ui";
import { CarRowActions } from "@/components/admin/CarRowActions";
import { PlusIcon, SearchIcon, CarIcon } from "@/components/icons";

export const metadata = { title: "Cars" };
const PER = 20;

export default async function AdminCars({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const q = (sp.q || "").slice(0, 60).trim();
  const status = (CAR_STATUSES as readonly string[]).includes(sp.status || "") ? sp.status : undefined;
  const page = Math.max(1, parseInt(sp.page || "1", 10) || 1);

  const where: Prisma.CarWhereInput = {};
  if (status) where.status = status;
  if (q) where.OR = [{ brand: { contains: q } }, { model: { contains: q } }, { variant: { contains: q } }, { regState: { contains: q } }];

  const prisma = await db();
  const [cars, total, counts] = await Promise.all([
    prisma.car.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * PER,
      take: PER,
      include: { images: { orderBy: { position: "asc" }, take: 1 }, _count: { select: { enquiries: true, images: true } } },
    }),
    prisma.car.count({ where }),
    prisma.car.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const countOf = (s?: string) => (s ? counts.find((c) => c.status === s)?._count._all ?? 0 : counts.reduce((a, c) => a + c._count._all, 0));
  const pages = Math.max(1, Math.ceil(total / PER));
  const href = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { q, status, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, String(v));
    return `/admin/cars${p.size ? `?${p}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title="Cars"
        subtitle="Add, edit and manage every car on your website."
        action={<Link href="/admin/cars/new" className="btn-dark"><PlusIcon size={18} /> Add car</Link>}
      />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {[undefined, ...CAR_STATUSES].map((s) => (
            <Link
              key={s ?? "all"}
              href={href({ status: s, page: undefined })}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${status === s ? "bg-ink-900 text-white" : "bg-white text-ink-600 ring-1 ring-ink-200 hover:ring-ink-400"}`}
            >
              {s ? s.charAt(0) + s.slice(1).toLowerCase() : "All"} <span className="opacity-60">{countOf(s)}</span>
            </Link>
          ))}
        </div>
        <form className="relative w-full lg:w-72" action="/admin/cars">
          {status && <input type="hidden" name="status" value={status} />}
          <label htmlFor="car-q" className="sr-only">Search cars</label>
          <input id="car-q" name="q" defaultValue={q} placeholder="Search brand, model, reg…" className="field !py-2.5 !pl-10" />
          <SearchIcon size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
        </form>
      </div>

      <Panel>
        {cars.length === 0 ? (
          <EmptyState title={q || status ? "No cars match" : "No cars yet"} text={q || status ? "Try a different search or filter." : "Add your first car — it goes live on the website instantly."} href="/admin/cars/new" cta="Add a car" />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="table-admin w-full">
                <thead className="border-b border-ink-100">
                  <tr><th>Car</th><th>Price</th><th>Status</th><th className="text-right">Views</th><th className="text-right">Enquiries</th><th>Updated</th><th className="sr-only">Actions</th></tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {cars.map((c) => (
                    <tr key={c.id} className="hover:bg-ink-50/60">
                      <td>
                        <Link href={`/admin/cars/${c.id}`} className="flex items-center gap-3">
                          <span className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-ink-100 text-ink-300">
                            {c.images[0] ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={imageUrl(c.images[0].file, 480)} alt="" className="h-full w-full object-cover" loading="lazy" />
                            ) : (
                              <CarIcon size={20} />
                            )}
                          </span>
                          <span className="min-w-0">
                            <span className="block max-w-xs truncate font-semibold text-ink-900">{carTitle(c)}</span>
                            <span className="block text-xs text-ink-500">
                              {formatKm(c.kmDriven)} · {c.fuel} · {c.transmission} · {c._count.images} photos{c.featured ? " · ★ Featured" : ""}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="whitespace-nowrap font-semibold">{formatPrice(c.price)}</td>
                      <td><CarRowActions id={c.id} slug={c.slug} status={c.status} featured={c.featured} canDelete={user.role === "ADMIN"} mode="status" /></td>
                      <td className="text-right">{c.views.toLocaleString("en-IN")}</td>
                      <td className="text-right">
                        {c._count.enquiries > 0 ? (
                          <Link href={`/admin/leads?car=${c.id}`} className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700 ring-1 ring-brand-200 transition hover:bg-brand-100 hover:ring-brand-400">
                            {c._count.enquiries}
                          </Link>
                        ) : (
                          <span className="text-ink-300">0</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap text-ink-500">{timeAgo(c.updatedAt)}</td>
                      <td className="text-right"><CarRowActions id={c.id} slug={c.slug} status={c.status} featured={c.featured} canDelete={user.role === "ADMIN"} mode="menu" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Mobile cards */}
            <ul className="divide-y divide-ink-100 md:hidden">
              {cars.map((c) => (
                <li key={c.id} className="p-4">
                  <Link href={`/admin/cars/${c.id}`} className="flex gap-3">
                    <span className="flex h-16 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-ink-100 text-ink-300">
                      {c.images[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={imageUrl(c.images[0].file, 480)} alt="" className="h-full w-full object-cover" loading="lazy" />
                      ) : (
                        <CarIcon size={20} />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold leading-snug text-ink-900">{carTitle(c)}</span>
                      <span className="mt-0.5 block text-sm font-semibold">{formatPrice(c.price)}</span>
                      <span className="mt-0.5 block text-xs text-ink-500">{c.views} views</span>
                    </span>
                  </Link>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <CarRowActions id={c.id} slug={c.slug} status={c.status} featured={c.featured} canDelete={user.role === "ADMIN"} mode="status" />
                      {c._count.enquiries > 0 ? (
                        <Link href={`/admin/leads?car=${c.id}`} className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700 ring-1 ring-brand-200">
                          {c._count.enquiries} enquiries
                        </Link>
                      ) : (
                        <span className="text-xs text-ink-400">0 enquiries</span>
                      )}
                    </span>
                    <CarRowActions id={c.id} slug={c.slug} status={c.status} featured={c.featured} canDelete={user.role === "ADMIN"} mode="menu" />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Panel>

      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-6 flex items-center justify-between text-sm">
          <span className="text-ink-500">Page {page} of {pages} · {total} cars</span>
          <span className="flex gap-2">
            {page > 1 && <Link href={href({ page: String(page - 1) })} className="btn-outline !py-2">← Prev</Link>}
            {page < pages && <Link href={href({ page: String(page + 1) })} className="btn-outline !py-2">Next →</Link>}
          </span>
        </nav>
      )}
    </>
  );
}
