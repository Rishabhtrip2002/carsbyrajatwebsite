import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { AdminShell } from "@/components/admin/AdminShell";
import { istDayBounds } from "@/lib/followups";

export const metadata: Metadata = {
  title: { default: "Dashboard", template: "%s · Admin · Cars By Rajat" },
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const prisma = await db();
  const [newLeads, openRequirements, dueFollowUps] = await Promise.all([
    prisma.enquiry.count({ where: { status: "NEW" } }),
    prisma.requirement.count({ where: { status: "OPEN" } }),
    prisma.followUp.count({ where: { status: "PENDING", dueAt: { lt: istDayBounds().end } } }),
  ]);
  return (
    <AdminShell user={user} newLeads={newLeads} openRequirements={openRequirements} dueFollowUps={dueFollowUps}>
      {children}
    </AdminShell>
  );
}
