import { PUBLIC_STATUSES } from "@/lib/cars";
import { db } from "@/lib/db";
import { isSafeAdHref } from "@/lib/ads";
import { redirectLocal } from "@/lib/redirect";


/** Counts the click, then sends the visitor to the ad's link (or the promoted car). */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-z0-9]{10,40}$/i.test(id)) return redirectLocal("/cars", 302);
  const prisma = await db();
  const ad = await prisma.ad
    .update({ where: { id, OR: [{ carId: null }, { car: { status: { in: PUBLIC_STATUSES } } }] }, data: { clicks: { increment: 1 } }, select: { href: true, car: { select: { slug: true } } } })
    .catch(() => null);
  const target = ad?.href && isSafeAdHref(ad.href) ? ad.href : ad?.car ? `/cars/${ad.car.slug}` : "/cars";
  // Links on this site stay relative (see redirectLocal); outside links go out as they are.
  return target.startsWith("/") ? redirectLocal(target, 302) : Response.redirect(new URL(target, req.url), 302);
}
