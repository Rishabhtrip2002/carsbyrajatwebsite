import { db } from "./db";

/** Weekly "give older stock a turn" rotation, set from Admin → Placement. */
export type Rotation = { enabled: boolean; days: number; slots: number };
export const DEFAULT_ROTATION: Rotation = { enabled: true, days: 30, slots: 4 };
export const ROTATION_KEYS = { enabled: "rotation.enabled", days: "rotation.days", slots: "rotation.slots" } as const;

export async function readRotation(): Promise<Rotation> {
  try {
    const prisma = await db();
    const rows = await prisma.setting.findMany({ where: { key: { in: Object.values(ROTATION_KEYS) } } });
    const get = (k: string) => rows.find((r) => r.key === k)?.value;
    const days = Number(get(ROTATION_KEYS.days));
    const slots = Number(get(ROTATION_KEYS.slots));
    return {
      enabled: (get(ROTATION_KEYS.enabled) ?? "1") === "1",
      days: Number.isInteger(days) && days > 0 ? days : DEFAULT_ROTATION.days,
      slots: Number.isInteger(slots) && slots >= 0 ? slots : DEFAULT_ROTATION.slots,
    };
  } catch {
    return DEFAULT_ROTATION;
  }
}

const DAY = 864e5;
/** Week number that rolls over every Monday 00:00 IST. */
export function weekIndex(now = Date.now()) {
  return Math.floor((now + 5.5 * 3600e3 + 3 * DAY) / (7 * DAY));
}

export function seededShuffle<T>(arr: T[], seed: number): T[] {
  const a = [...arr];
  let s = seed;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

type Rankable = { id: string; status: string; createdAt: Date };

/** This week's older AVAILABLE cars that get lifted to the top (same picks all week). */
export function boostedThisWeek<T extends Rankable>(items: T[], rot: Rotation, now = Date.now()): T[] {
  if (!rot.enabled || rot.slots <= 0) return [];
  const cutoff = now - rot.days * DAY;
  const old = items.filter((c) => c.status === "AVAILABLE" && c.createdAt.getTime() < cutoff);
  return seededShuffle(old, weekIndex(now)).slice(0, rot.slots);
}

/** Puts this week's boosted older cars first, keeping everything else in its given order. */
export function withRotation<T extends Rankable>(items: T[], rot: Rotation, now = Date.now()): T[] {
  const boosted = boostedThisWeek(items, rot, now);
  if (!boosted.length) return items;
  const ids = new Set(boosted.map((c) => c.id));
  return [...boosted, ...items.filter((c) => !ids.has(c.id))];
}

const STATUS_ORDER: Record<string, number> = { AVAILABLE: 0, BOOKED: 1, SOLD: 2 };

/** Catalogue "Recommended": admin-pinned cars, then this week's boosted older stock, then available-first newest. */
export function recommendedOrder<T extends Rankable & { pinRank: number | null }>(items: T[], rot: Rotation, now = Date.now()): T[] {
  const live = (c: T) => c.status === "AVAILABLE" || c.status === "BOOKED";
  const pinned = items.filter((c) => c.pinRank !== null && live(c)).sort((a, b) => a.pinRank! - b.pinRank!);
  const pinnedIds = new Set(pinned.map((c) => c.id));
  const rest = items
    .filter((c) => !pinnedIds.has(c.id))
    .sort((a, b) => (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9) || b.createdAt.getTime() - a.createdAt.getTime());
  return [...pinned, ...withRotation(rest, rot, now)];
}
