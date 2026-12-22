import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { timeAgo } from "@/lib/format";
import { clearErrors } from "../../actions";
import { PageHeader, Panel, EmptyState } from "@/components/admin/ui";

export const metadata = { title: "Errors & activity" };

export default async function ActivityPage() {
  await requireUser("ADMIN");
  const prisma = await db();
  const [errors, logs, errorCount] = await Promise.all([
    prisma.errorLog.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 80 }),
    prisma.errorLog.count(),
  ]);
  return (
    <>
      <PageHeader title="Errors & activity" subtitle="Website error monitoring and a log of every admin action (security audit trail)." />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel
          title={`Website errors (${errorCount})`}
          action={
            errorCount > 0 ? (
              <form action={clearErrors}>
                <button type="submit" className="text-sm font-semibold text-red-600 hover:underline">Clear all</button>
              </form>
            ) : null
          }
        >
          {errors.length ? (
            <ul className="divide-y divide-ink-100">
              {errors.map((e) => (
                <li key={e.id} className="px-5 py-3 text-sm">
                  <details>
                    <summary className="cursor-pointer">
                      <span className={`mr-2 rounded px-1.5 py-0.5 text-[11px] font-bold uppercase ${e.source === "server" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800"}`}>{e.source}</span>
                      <span className="font-medium text-ink-900">{e.message}</span>
                      <span className="block pl-0 text-xs text-ink-500">{e.path} · {timeAgo(e.createdAt)}</span>
                    </summary>
                    {e.stack && <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-ink-900 p-3 text-xs text-ink-200">{e.stack}</pre>}
                  </details>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No errors 🎉" text="Server and browser errors will be listed here automatically." />
          )}
        </Panel>
        <Panel title="Admin activity">
          {logs.length ? (
            <ul className="divide-y divide-ink-100">
              {logs.map((l) => (
                <li key={l.id} className="flex items-start justify-between gap-4 px-5 py-3 text-sm">
                  <span className="min-w-0">
                    <span className={`font-mono text-xs font-semibold ${l.action === "login.failed" ? "text-red-600" : "text-ink-900"}`}>{l.action}</span>
                    {l.target && <span className="block truncate text-ink-500">{l.target}</span>}
                  </span>
                  <span className="shrink-0 text-right text-xs text-ink-500">
                    {l.userEmail || "—"}
                    <span className="block">{timeAgo(l.createdAt)}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No activity yet" text="Logins and changes will appear here." />
          )}
        </Panel>
      </div>
    </>
  );
}
