import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getSessionUser, audit } from "@/lib/auth";
import { LEAD_STATUSES, LEAD_TYPES } from "@/lib/constants";

export const dynamic = "force-dynamic";

/** CSV-safe cell: quotes + neutralises spreadsheet formula injection. */
function cell(v: unknown) {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const sp = new URL(req.url).searchParams;
  const where: Prisma.EnquiryWhereInput = {};
  const status = sp.get("status");
  const type = sp.get("type");
  const car = sp.get("car");
  const q = (sp.get("q") || "").slice(0, 60);
  if (status && (LEAD_STATUSES as readonly string[]).includes(status)) where.status = status;
  if (type && (LEAD_TYPES as readonly string[]).includes(type)) where.type = type;
  if (car && /^[a-z0-9]{10,40}$/i.test(car)) where.carId = car;
  if (q) where.OR = [{ name: { contains: q } }, { phone: { contains: q } }, { carLabel: { contains: q } }];

  const prisma = await db();
  const rows = await prisma.enquiry.findMany({ where, orderBy: { createdAt: "desc" }, take: 20000 });
  const header = ["Date", "Type", "Status", "Name", "Phone", "Email", "City", "Car", "Sell brand", "Sell model", "Sell year", "Sell km", "Message", "Notes"];
  const lines = rows.map((r) =>
    [r.createdAt.toISOString(), r.type, r.status, r.name, r.phone, r.email, r.city, r.carLabel, r.sellBrand, r.sellModel, r.sellYear, r.sellKm, r.message, r.notes]
      .map(cell)
      .join(",")
  );
  await audit(user, "leads.export", `${rows.length} rows`);
  const csv = "﻿" + [header.map(cell).join(","), ...lines].join("\r\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="enquiries-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
