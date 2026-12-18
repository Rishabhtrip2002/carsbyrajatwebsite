import { PUBLIC_STATUSES } from "@/lib/cars";
import { prisma } from "@/lib/db";
import { isSafeAdHref } from "@/lib/ads";

export const runtime = "nodejs";

/** Counts the click, then sends the visitor to the ad's link (or the promoted car). */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const fallback = new URL("/cars", req.url);
  if (!/^[a-z0-9]{10,40}$/i.test(id)) return Response.redirect(fallback, 302);
  const ad = await prisma.ad
    .update({ where: { id, OR: [{ carId: null }, { car: { status: { in: PUBLIC_STATUSES } } }] }, data: { clicks: { increment: 1 } }, select: { href: true, car: { select: { slug: true } } } })
    .catch(() => null);
  const target = ad?.href && isSafeAdHref(ad.href) ? ad.href : ad?.car ? `/cars/${ad.car.slug}` : "/cars";
  return Response.redirect(new URL(target, req.url), 302);
}
