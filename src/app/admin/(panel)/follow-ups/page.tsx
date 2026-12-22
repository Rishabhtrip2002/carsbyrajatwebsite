import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { PageHeader, Panel, EmptyState } from "@/components/admin/ui";
import { FollowUpForm } from "@/components/admin/FollowUpForm";
import { FollowUpRow, type FollowUpItem } from "@/components/admin/FollowUpRow";
import { SearchIcon } from "@/components/icons";
import { istDayBounds } from "@/lib/followups";

export const metadata = { title: "Follow-ups" };

const TABS = [
  { value: "DUE", label: "Due now" },
  { value: "UPCOMING", label: "Upcoming" },
  { value: "DONE", label: "Done" },
  { value: "ALL", label: "All" },
] as const;

export default async function FollowUpsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser();
  const sp = await searchParams;
  const tab = TABS.find((t) => t.value === sp.tab)?.value ?? "DUE";
  const q = (sp.q || "").slice(0, 60).trim();
  const { start, end } = istDayBounds();

  const byTab: Record<string, Prisma.FollowUpWhereInput> = {
    DUE: { status: "PENDING", dueAt: { lt: end } },
    UPCOMING: { status: "PENDING", dueAt: { gte: end } },
    DONE: { status: "DONE" },
    ALL: {},
  };
  const where: Prisma.FollowUpWhereInput = { ...byTab[tab] };
  if (q) where.OR = [{ name: { contains: q } }, { phone: { contains: q.replace(/\D/g, "") || q } }, { topic: { contains: q } }];

  const prisma = await db();
  const [items, overdue, today, upcoming, done] = await Promise.all([
    prisma.followUp.findMany({ where, orderBy: tab === "DONE" ? { doneAt: "desc" } : { dueAt: "asc" }, take: 300 }),
    prisma.followUp.count({ where: { status: "PENDING", dueAt: { lt: start } } }),
    prisma.followUp.count({ where: { status: "PENDING", dueAt: { gte: start, lt: end } } }),
    prisma.followUp.count({ where: byTab.UPCOMING }),
    prisma.followUp.count({ where: byTab.DONE }),
  ]);
  const tabCount: Record<string, number> = { DUE: overdue + today, UPCOMING: upcoming, DONE: done, ALL: overdue + today + upcoming + done };

  const toItem = (f: (typeof items)[number]): FollowUpItem => ({
    id: f.id, name: f.name, phone: f.phone, topic: f.topic, notes: f.notes, enquiryId: f.enquiryId, status: f.status,
    dueAt: f.dueAt.toISOString(), doneAt: f.doneAt?.toISOString() ?? null,
    bucket: f.status === "DONE" ? "done" : f.dueAt < start ? "overdue" : f.dueAt < end ? "today" : "upcoming",
  });
  const rows = items.map(toItem);
  const groups =
    tab === "DUE"
      ? [
          { title: "Overdue", rows: rows.filter((r) => r.bucket === "overdue") },
          { title: "Today", rows: rows.filter((r) => r.bucket === "today") },
        ].filter((g) => g.rows.length)
      : [{ title: "", rows }];

  const href = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ tab: tab === "DUE" ? undefined : tab, q, ...patch })) if (v) p.set(k, v);
    return `/admin/follow-ups${p.size ? `?${p}` : ""}`;
  };

  return (
    <>
      <PageHeader title="Follow-ups" subtitle="Who to call and when. Mark a call done, note what happened and set the next follow-up." />

      <div className="mb-6 grid grid-cols-3 gap-3 sm:max-w-xl">
        {[
          { label: "Overdue", n: overdue, tone: "text-red-600" },
          { label: "Today", n: today, tone: "text-amber-700" },
          { label: "Upcoming", n: upcoming, tone: "text-blue-700" },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border border-ink-100 bg-white px-4 py-3 shadow-card">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-400">{s.label}</p>
            <p className={`font-display text-2xl font-bold ${s.tone}`}>{s.n}</p>
          </div>
        ))}
      </div>

      <FollowUpForm
        prefill={
          sp.name
            ? { name: sp.name.slice(0, 80), phone: (sp.phone || "").slice(0, 14), topic: (sp.topic || "").slice(0, 120), enquiryId: sp.enquiry?.slice(0, 40) }
            : undefined
        }
      />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {TABS.map((t) => (
            <Link
              key={t.value}
              href={href({ tab: t.value === "DUE" ? undefined : t.value })}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${tab === t.value ? "bg-ink-900 text-white" : "bg-white text-ink-600 ring-1 ring-ink-200 hover:ring-ink-400"}`}
            >
              {t.label} <span className="opacity-60">{tabCount[t.value]}</span>
            </Link>
          ))}
        </div>
        <form className="relative w-full lg:w-72" action="/admin/follow-ups">
          {tab !== "DUE" && <input type="hidden" name="tab" value={tab} />}
          <label htmlFor="fu-q" className="sr-only">Search follow-ups</label>
          <input id="fu-q" name="q" defaultValue={q} placeholder="Search name, phone…" className="field !py-2.5 !pl-10" />
          <SearchIcon size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
        </form>
      </div>

      {rows.length === 0 ? (
        <Panel>
          <EmptyState
            title={q ? "No follow-ups match" : tab === "DUE" ? "All caught up" : "Nothing here yet"}
            text={q ? "Try a different search." : tab === "DUE" ? "No calls due today. Nice work!" : "Schedule a follow-up with the button above."}
          />
        </Panel>
      ) : (
        <div className="space-y-6">
          {groups.map((g) => (
            <Panel key={g.title || "all"} title={g.title ? `${g.title} · ${g.rows.length}` : undefined}>
              <ul className="divide-y divide-ink-100">
                {g.rows.map((f) => <FollowUpRow key={f.id} f={f} />)}
              </ul>
            </Panel>
          ))}
        </div>
      )}
    </>
  );
}
