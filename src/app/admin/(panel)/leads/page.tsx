import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { LEAD_STATUSES, LEAD_TYPES } from "@/lib/constants";
import { PageHeader, Panel, EmptyState } from "@/components/admin/ui";
import { LeadRow } from "@/components/admin/LeadRow";
import { DownloadIcon, SearchIcon } from "@/components/icons";

export const metadata = { title: "Enquiries" };
const PER = 25;

export default async function LeadsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const status = (LEAD_STATUSES as readonly string[]).includes(sp.status || "") ? sp.status : undefined;
  const type = (LEAD_TYPES as readonly string[]).includes(sp.type || "") ? sp.type : undefined;
  const q = (sp.q || "").slice(0, 60).trim();
  const car = sp.car && /^[a-z0-9]{10,40}$/i.test(sp.car) ? sp.car : undefined;
  const page = Math.max(1, parseInt(sp.page || "1", 10) || 1);

  const where: Prisma.EnquiryWhereInput = {};
  if (status) where.status = status;
  if (type) where.type = type;
  if (car) where.carId = car;
  if (q) where.OR = [{ name: { contains: q } }, { phone: { contains: q.replace(/\D/g, "") || q } }, { carLabel: { contains: q } }, { sellModel: { contains: q } }];

  const prisma = await db();
  const [leads, total, counts, carInfo] = await Promise.all([
    prisma.enquiry.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER, take: PER, include: { car: { select: { slug: true } } } }),
    prisma.enquiry.count({ where }),
    prisma.enquiry.groupBy({ by: ["status"], _count: { _all: true } }),
    car ? prisma.car.findUnique({ where: { id: car }, select: { brand: true, model: true, variant: true, year: true } }) : null,
  ]);
  const carLabel = carInfo ? `${carInfo.year} ${carInfo.brand} ${carInfo.model}${carInfo.variant ? ` ${carInfo.variant}` : ""}` : null;
  const countOf = (s?: string) => (s ? counts.find((c) => c.status === s)?._count._all ?? 0 : counts.reduce((a, c) => a + c._count._all, 0));
  const pages = Math.max(1, Math.ceil(total / PER));
  const href = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ status, type, q, car, ...patch })) if (v) p.set(k, String(v));
    return `/admin/leads${p.size ? `?${p}` : ""}`;
  };
  const exportHref = `/api/admin/leads-export?${new URLSearchParams(Object.entries({ status, type, q, car }).filter(([, v]) => v) as [string, string][])}`;

  return (
    <>
      <PageHeader
        title={carLabel ? `Enquiries for ${carLabel}` : "Enquiries"}
        subtitle={carLabel ? `${total} enquiries received for this car.` : "Every enquiry from the website. Call back, update the status and keep notes."}
        action={
          <span className="flex items-center gap-2">
            {carLabel && <Link href="/admin/leads" className="btn-outline">← All enquiries</Link>}
            <a href={exportHref} className="btn-outline"><DownloadIcon size={18} /> Export CSV</a>
          </span>
        }
      />

      <div className="mb-4 flex flex-col gap-3">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {[undefined, ...LEAD_STATUSES].map((s) => (
            <Link
              key={s ?? "all"}
              href={href({ status: s, page: undefined })}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${status === s ? "bg-ink-900 text-white" : "bg-white text-ink-600 ring-1 ring-ink-200 hover:ring-ink-400"}`}
            >
              {s ? (s === "VISIT" ? "Visit booked" : s === "CLOSED" ? "Won" : s.charAt(0) + s.slice(1).toLowerCase()) : "All"} <span className="opacity-60">{countOf(s)}</span>
            </Link>
          ))}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="flex gap-2">
            {[undefined, ...LEAD_TYPES].map((t) => (
              <Link key={t ?? "all"} href={href({ type: t, page: undefined })} className={`rounded-lg px-3 py-2 text-xs font-semibold ${type === t ? "bg-brand-200 text-ink-900" : "bg-white text-ink-600 ring-1 ring-ink-200"}`}>
                {t ? (t === "BUY" ? "Buying" : t === "SELL" ? "Selling" : "Messages") : "All types"}
              </Link>
            ))}
          </div>
          <form action="/admin/leads" className="relative sm:ml-auto sm:w-72">
            {status && <input type="hidden" name="status" value={status} />}
            {type && <input type="hidden" name="type" value={type} />}
            <label htmlFor="lead-q" className="sr-only">Search enquiries</label>
            <input id="lead-q" name="q" defaultValue={q} placeholder="Search name, phone, car…" className="field !py-2.5 !pl-10" />
            <SearchIcon size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
          </form>
        </div>
        {car && (
          <p className="text-sm text-ink-600">
            Showing enquiries for one car · <Link href={href({ car: undefined })} className="font-semibold underline">Clear</Link>
          </p>
        )}
      </div>

      <Panel>
        {leads.length ? (
          <ul className="divide-y divide-ink-100">
            {leads.map((l) => (
              <LeadRow
                key={l.id}
                defaultOpen={sp.open === l.id}
                canDelete={user.role === "ADMIN"}
                lead={{
                  id: l.id, type: l.type, name: l.name, phone: l.phone, email: l.email, city: l.city, message: l.message,
                  carLabel: l.carLabel, carSlug: l.car?.slug ?? null, sellBrand: l.sellBrand, sellModel: l.sellModel, sellYear: l.sellYear,
                  sellKm: l.sellKm, status: l.status, notes: l.notes, source: l.source, createdAt: l.createdAt.toISOString(),
                }}
              />
            ))}
          </ul>
        ) : (
          <EmptyState title="No enquiries here" text={q || status || type ? "Try a different filter." : "Enquiries from the website will appear here."} />
        )}
      </Panel>

      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-6 flex items-center justify-between text-sm">
          <span className="text-ink-500">Page {page} of {pages} · {total} enquiries</span>
          <span className="flex gap-2">
            {page > 1 && <Link href={href({ page: String(page - 1) })} className="btn-outline !py-2">← Prev</Link>}
            {page < pages && <Link href={href({ page: String(page + 1) })} className="btn-outline !py-2">Next →</Link>}
          </span>
        </nav>
      )}
    </>
  );
}
