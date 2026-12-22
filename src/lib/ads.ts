import { PUBLIC_STATUSES } from "./cars";
import { unstable_cache } from "next/cache";
import { db } from "./db";

export { AD_PLACEMENTS, isSafeAdHref, type AdPlacement } from "./adConfig";
import type { AdPlacement } from "./adConfig";

export type PublicAd = { id: string; title: string; subtitle: string | null; cta: string | null; image: string | null };

/** "Live" = switched on and inside its optional start/end dates. */
export function adState(a: { active: boolean; startsAt: Date | null; endsAt: Date | null }, now = new Date()) {
  if (!a.active) return "PAUSED" as const;
  if (a.startsAt && a.startsAt > now) return "SCHEDULED" as const;
  if (a.endsAt && a.endsAt < now) return "ENDED" as const;
  return "LIVE" as const;
}

export const getAds = unstable_cache(
  async (placement: AdPlacement): Promise<PublicAd[]> => {
    try {
      const prisma = await db();
      const now = new Date();
      const ads = await prisma.ad.findMany({
        where: {
          placement,
          active: true,
          OR: [{ carId: null }, { car: { status: { in: PUBLIC_STATUSES } } }],
          AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gte: now } }] }],
        },
        orderBy: [{ position: "asc" }, { createdAt: "desc" }],
        take: 10,
        include: { car: { select: { images: { orderBy: { position: "asc" }, take: 1, select: { file: true } } } } },
      });
      return ads.map((a) => ({
        id: a.id,
        title: a.title,
        subtitle: a.subtitle,
        cta: a.cta,
        image: a.image ?? a.car?.images[0]?.file ?? null,
      }));
    } catch {
      return []; // an ads problem must never take a page down
    }
  },
  ["ads"],
  // Short revalidate so scheduled start/end dates take effect without a save.
  { tags: ["ads", "cars"], revalidate: 300 }
);

export const adClickHref = (id: string) => `/api/ads/${id}/click`;
