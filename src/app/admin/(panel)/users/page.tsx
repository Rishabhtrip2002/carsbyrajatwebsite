import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { timeAgo } from "@/lib/format";
import { createUser } from "../../actions";
import { PageHeader, Panel } from "@/components/admin/ui";
import { ActionForm } from "@/components/admin/ActionForm";
import { UserControls } from "@/components/admin/UserControls";

export const metadata = { title: "Team & roles" };

export default async function UsersPage() {
  const me = await requireUser("ADMIN");
  const prisma = await db();
  const users = await prisma.user.findMany({ orderBy: { createdAt: "asc" } });
  return (
    <>
      <PageHeader title="Team & roles" subtitle="Admins can do everything. Editors can manage cars and enquiries, but not settings, users or deletions." />
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Panel title="Team members">
          <ul className="divide-y divide-ink-100">
            {users.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink-100 font-bold text-ink-700">{u.name.slice(0, 1).toUpperCase()}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink-900">{u.name} {u.id === me.id && <span className="text-xs font-normal text-ink-500">(you)</span>}</span>
                  <span className="block truncate text-sm text-ink-500">{u.email} · {u.lastLoginAt ? `last login ${timeAgo(u.lastLoginAt)}` : "never logged in"}</span>
                </span>
                <UserControls id={u.id} role={u.role} active={u.active} self={u.id === me.id} />
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Add team member">
          <ActionForm action={createUser} submitLabel="Create user" resetOnSuccess className="space-y-4 p-5">
            <div>
              <label htmlFor="u-name" className="field-label">Name</label>
              <input id="u-name" name="name" required maxLength={60} className="field" />
            </div>
            <div>
              <label htmlFor="u-email" className="field-label">Email</label>
              <input id="u-email" name="email" type="email" required maxLength={120} className="field" autoComplete="off" />
            </div>
            <div>
              <label htmlFor="u-role" className="field-label">Role</label>
              <select id="u-role" name="role" defaultValue="EDITOR" className="field">
                <option value="EDITOR">Editor — cars &amp; enquiries</option>
                <option value="ADMIN">Admin — full access</option>
              </select>
            </div>
            <div>
              <label htmlFor="u-pass" className="field-label">Temporary password</label>
              <input id="u-pass" name="password" type="password" required minLength={10} className="field" autoComplete="new-password" />
              <p className="mt-1 text-xs text-ink-500">Min 10 characters with letters and numbers. Ask them to change it after first login.</p>
            </div>
          </ActionForm>
        </Panel>
      </div>
    </>
  );
}
