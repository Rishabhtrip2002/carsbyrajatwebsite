import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { imageUrl } from "@/lib/format";
import { AD_PLACEMENTS, adState } from "@/lib/ads";
import { PageHeader, Panel } from "@/components/admin/ui";
import { AdRowActions } from "@/components/admin/AdRowActions";
import { MegaphoneIcon, PlusIcon } from "@/components/icons";

export const metadata = { title: "Ads" };

const STATE = {
  LIVE: { label: "Live", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  SCHEDULED: { label: "Scheduled", cls: "bg-blue-50 text-blue-700 ring-blue-200" },
  ENDED: { label: "Ended", cls: "bg-ink-100 text-ink-600 ring-ink-200" },
  PAUSED: { label: "Paused", cls: "bg-amber-50 text-amber-800 ring-amber-200" },
};
const fmtDay = (d: Date) => d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

export default async function AdsPage() {
  await requireUser();
  const prisma = await db();
  const ads = await prisma.ad.findMany({
    orderBy: [{ position: "asc" }, { createdAt: "desc" }],
    include: { car: { select: { images: { orderBy: { position: "asc" }, take: 1, select: { file: true } } } } },
  });

  return (
    <>
      <PageHeader
        title="Ads"
        subtitle="Banners and promoted cars shown on the website. Turn them on/off, schedule dates and track clicks."
        action={<Link href="/admin/ads/new" className="btn-dark"><PlusIcon size={18} /> New ad</Link>}
      />
      <div className="space-y-6">
        {AD_PLACEMENTS.map((p) => {
          const list = ads.filter((a) => a.placement === p.value);
          return (
            <Panel key={p.value} title={`${p.label} · ${list.length}`} action={<span className="hidden text-xs text-ink-500 sm:block">{p.hint}</span>}>
              {list.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-6 py-10 text-center text-sm text-ink-500">
                  <MegaphoneIcon size={28} className="text-ink-300" />
                  No ads here yet.
                  <Link href="/admin/ads/new" className="font-semibold text-brand-600 hover:underline">Create one</Link>
                </div>
              ) : (
                <ul className="divide-y divide-ink-100">
                  {list.map((a, i) => {
                    const st = STATE[adState(a)];
                    const img = a.image ?? a.car?.images[0]?.file;
                    return (
                      <li key={a.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:px-5">
                        <Link href={`/admin/ads/${a.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                          <span className="flex h-14 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-ink-100 text-ink-300">
                            {img ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={imageUrl(img, 480)} alt="" className="h-full w-full object-cover" loading="lazy" />
                            ) : (
                              <MegaphoneIcon size={20} />
                            )}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-ink-900">{a.title}</span>
                            <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-500">
                              <span className={`rounded-full px-2 py-0.5 font-semibold ring-1 ring-inset ${st.cls}`}>{st.label}</span>
                              <span>{a.clicks.toLocaleString("en-IN")} clicks</span>
                              {(a.startsAt || a.endsAt) && (
                                <span>
                                  {a.startsAt ? fmtDay(a.startsAt) : "Now"} → {a.endsAt ? fmtDay(a.endsAt) : "No end"}
                                </span>
                              )}
                            </span>
                          </span>
                        </Link>
                        <AdRowActions id={a.id} active={a.active} first={i === 0} last={i === list.length - 1} />
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
          );
        })}
      </div>
    </>
  );
}
