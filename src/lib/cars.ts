import { unstable_cache } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma, tuneDb } from "./db";
import { HOME_BUDGETS, PAGE_SIZE } from "./constants";
import { carTitle } from "./format";
import { readRotation, recommendedOrder, withRotation } from "./placement";

export const PUBLIC_STATUSES = ["AVAILABLE", "BOOKED"];
/** Cars a buyer can still get: what every "N Cars" count means. */
const LIVE = { status: { in: PUBLIC_STATUSES } };

const withImages = { images: { orderBy: { position: "asc" as const } } };
export type CarWithImages = Prisma.CarGetPayload<{ include: typeof withImages }>;

export { imageUrl } from "./format";

export type CarFilters = {
  q?: string;
  brand?: string;
  model?: string;
  fuel?: string;
  transmission?: string;
  body?: string;
  budget?: string; // "min-max", max 0 = no upper bound
  sort?: string;
  page?: number;
};

export function parseFilters(sp: Record<string, string | string[] | undefined>): CarFilters {
  const one = (k: string) => {
    const v = sp[k];
    const s = Array.isArray(v) ? v[0] : v;
    return s ? String(s).slice(0, 60) : undefined;
  };
  const page = Math.max(1, Math.min(500, parseInt(one("page") || "1", 10) || 1));
  return {
    q: one("q"),
    brand: one("brand"),
    model: one("model"),
    fuel: one("fuel"),
    transmission: one("transmission"),
    body: one("body"),
    budget: one("budget"),
    sort: one("sort"),
    page,
  };
}

function buildWhere(f: CarFilters): Prisma.CarWhereInput {
  const where: Prisma.CarWhereInput = { status: { in: PUBLIC_STATUSES } };
  if (f.brand) where.brand = f.brand;
  if (f.model) where.model = f.model;
  if (f.fuel) where.fuel = f.fuel;
  if (f.transmission) where.transmission = f.transmission;
  if (f.body) where.bodyType = f.body;
  if (f.budget && /^\d+-\d+$/.test(f.budget)) {
    const [min, max] = f.budget.split("-").map(Number);
    where.price = max > 0 ? { gte: min, lt: max } : { gte: min };
  }
  if (f.q) {
    const terms = f.q.trim().split(/\s+/).slice(0, 5);
    where.AND = terms.map((t) => ({
      OR: [{ brand: { contains: t } }, { model: { contains: t } }, { variant: { contains: t } }],
    }));
  }
  return where;
}

function buildOrder(sort?: string): Prisma.CarOrderByWithRelationInput[] {
  switch (sort) {
    case "price-asc":
      return [{ price: "asc" }];
    case "price-desc":
      return [{ price: "desc" }];
    case "km-asc":
      return [{ kmDriven: "asc" }];
    case "year-desc":
      return [{ year: "desc" }];
    default:
      // Available first, then newest
      return [{ status: "asc" }, { createdAt: "desc" }];
  }
}

const cardImages = { images: { orderBy: { position: "asc" as const }, take: 6 } };

export const searchCars = unstable_cache(
  async (f: CarFilters) => {
    await tuneDb();
    const where = buildWhere(f);
    const page = f.page || 1;
    const total = await prisma.car.count({ where });
    let cars;
    if (!f.sort) {
      // Recommended order (pins + weekly rotation) is computed over every match, then paged.
      const [rows, rot] = await Promise.all([
        prisma.car.findMany({ where, select: { id: true, status: true, createdAt: true, pinRank: true } }),
        readRotation(),
      ]);
      const ids = recommendedOrder(rows, rot)
        .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
        .map((r) => r.id);
      const found = await prisma.car.findMany({ where: { ...LIVE, id: { in: ids } }, include: cardImages });
      cars = ids.map((id) => found.find((c) => c.id === id)).filter((c) => !!c);
    } else {
      cars = await prisma.car.findMany({
        where,
        orderBy: buildOrder(f.sort),
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        include: cardImages,
      });
    }
    return { total, available: total, cars, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
  },
  ["search-cars"],
  { tags: ["cars"], revalidate: 600 }
);

/** Every live car in one budget bracket ("min-max", max 0 = no upper bound), newest first — for the budget slider view. */
export const getCarsInBudget = unstable_cache(
  async (budget: string) => {
    await tuneDb();
    if (!/^\d+-\d+$/.test(budget)) return [];
    const [min, max] = budget.split("-").map(Number);
    return prisma.car.findMany({
      where: { ...LIVE, price: max > 0 ? { gte: min, lt: max } : { gte: min } },
      orderBy: [{ status: "asc" }, { featured: "desc" }, { createdAt: "desc" }],
      take: 60,
      include: cardImages,
    });
  },
  ["cars-in-budget"],
  { tags: ["cars"], revalidate: 600 }
);

/** A pool of live cars to draw a random selection from (shuffle at render time). */
export const getRandomCarPool = unstable_cache(
  async () => {
    await tuneDb();
    return prisma.car.findMany({
      where: LIVE,
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 200,
      include: cardImages,
    });
  },
  ["random-car-pool"],
  { tags: ["cars"], revalidate: 600 }
);

/** Featured slider order set on Admin → Placement; unranked featured cars follow, newest first. */
const featuredOrder: Prisma.CarOrderByWithRelationInput[] = [
  { featuredRank: { sort: "asc", nulls: "last" } },
  { createdAt: "desc" },
];

export const getFeaturedCars = unstable_cache(
  async (limit = 10) => {
    await tuneDb();
    return prisma.car.findMany({
      where: { ...LIVE, featured: true },
      orderBy: featuredOrder,
      take: limit,
      include: cardImages,
    });
  },
  ["featured-cars"],
  { tags: ["cars"], revalidate: 600 }
);

const SLIDER_SIZE = 8;

export const getHomepageSections = unstable_cache(
  async () => {
    await tuneDb();
    const pool = (where: Prisma.CarWhereInput, orderBy: Prisma.CarOrderByWithRelationInput[]) =>
      prisma.car.findMany({ where: { ...LIVE, ...where }, orderBy, take: 200, include: cardImages });
    const [rot, featured, others, suvs, budget, sedans] = await Promise.all([
      readRotation(),
      prisma.car.findMany({ where: { ...LIVE, featured: true }, orderBy: featuredOrder, take: 24, include: cardImages }),
      pool({ featured: false }, [{ createdAt: "desc" }]),
      pool({ bodyType: { in: ["SUV", "MUV"] } }, [{ createdAt: "desc" }]),
      pool({ price: { lte: 1000000 } }, [{ price: "asc" }]),
      pool({ bodyType: { in: ["Sedan", "Luxury"] } }, [{ createdAt: "desc" }]),
    ]);
    // Featured keeps the admin's order exactly; short lists are topped up with rotated stock.
    const featuredList =
      featured.length >= SLIDER_SIZE ? featured : [...featured, ...withRotation(others, rot).slice(0, SLIDER_SIZE - featured.length)];
    const top = <T extends { id: string; status: string; createdAt: Date }>(cars: T[]) => withRotation(cars, rot).slice(0, SLIDER_SIZE);
    return {
      featured: featuredList,
      suvs: top(suvs),
      budget: top(budget),
      sedans: top(sedans),
    };
  },
  ["homepage-sections"],
  { tags: ["cars", "settings"], revalidate: 600 }
);

const firstImage = { images: { orderBy: { position: "asc" as const }, take: 1, select: { file: true, width: true, height: true } } };

export type BudgetBracket = {
  value: string;
  label: string;
  count: number;
  image: { file: string; width: number; height: number } | null;
};

/** Live car count per homepage budget bracket, with one representative photo each. */
export const getBudgetBrackets = unstable_cache(
  async (): Promise<BudgetBracket[]> => {
    await tuneDb();
    return Promise.all(
      HOME_BUDGETS.map(async (b) => {
        const [min, max] = b.value.split("-").map(Number);
        const where = { ...LIVE, price: max > 0 ? { gte: min, lt: max } : { gte: min } };
        const [count, pick] = await Promise.all([
          prisma.car.count({ where }),
          prisma.car.findFirst({
            where: { ...where, images: { some: {} } },
            orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
            select: firstImage,
          }),
        ]);
        return { value: b.value, label: b.label, count, image: pick?.images[0] ?? null };
      })
    );
  },
  ["budget-brackets", ...HOME_BUDGETS.map((b) => b.value + ":" + b.label)],
  { tags: ["cars"], revalidate: 600 }
);

export type ModelFolder = {
  brand: string;
  model: string;
  bodyType: string | null;
  minPrice: number;
  count: number;
  image: { file: string; width: number; height: number } | null;
};

/** In-stock cars grouped into one folder per brand + model. */
export const getModelFolders = unstable_cache(
  async (): Promise<ModelFolder[]> => {
    await tuneDb();
    const cars = await prisma.car.findMany({
      where: LIVE,
      orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
      select: { brand: true, model: true, bodyType: true, price: true, ...firstImage },
    });
    const folders = new Map<string, ModelFolder>();
    for (const c of cars) {
      const key = `${c.brand}\u0000${c.model}`;
      const f = folders.get(key);
      if (!f) {
        folders.set(key, {
          brand: c.brand,
          model: c.model,
          bodyType: c.bodyType,
          minPrice: c.price,
          count: 1,
          image: c.images[0] ?? null,
        });
        continue;
      }
      f.count++;
      f.minPrice = Math.min(f.minPrice, c.price);
      f.bodyType ??= c.bodyType;
      f.image ??= c.images[0] ?? null;
    }
    return [...folders.values()].sort((a, b) => b.count - a.count || a.model.localeCompare(b.model));
  },
  ["model-folders"],
  { tags: ["cars"], revalidate: 600 }
);

/** Brand → models listed in the catalogue, for the Make & Model picker. */
export const getMakeModels = unstable_cache(
  async () => {
    const rows = await prisma.car.groupBy({
      by: ["brand", "model"],
      where: { status: { in: PUBLIC_STATUSES } },
      _count: { _all: true },
      orderBy: [{ brand: "asc" }, { model: "asc" }],
    });
    const out: { brand: string; models: { model: string; count: number }[] }[] = [];
    for (const r of rows) {
      const last = out[out.length - 1];
      const m = { model: r.model, count: r._count._all };
      if (last?.brand === r.brand) last.models.push(m);
      else out.push({ brand: r.brand, models: [m] });
    }
    return out;
  },
  ["make-models"],
  { tags: ["cars"], revalidate: 600 }
);

export const getCarBySlug = unstable_cache(
  async (slug: string) => {
    await tuneDb();
    return prisma.car.findFirst({ where: { slug, status: { in: PUBLIC_STATUSES } }, include: withImages });
  },
  ["car-by-slug"],
  { tags: ["cars"], revalidate: 600 }
);

export const getSimilarCars = unstable_cache(
  async (carId: string, brand: string, price: number) => {
    const LIMIT = 8;
    const include = { images: { orderBy: { position: "asc" as const }, take: 6 } };
    const close = await prisma.car.findMany({
      where: {
        id: { not: carId },
        status: "AVAILABLE",
        OR: [{ brand }, { price: { gte: Math.round(price * 0.7), lte: Math.round(price * 1.3) } }],
      },
      take: 20,
      include,
    });
    // Same brand first, then nearest price.
    close.sort((a, b) => Number(b.brand === brand) - Number(a.brand === brand) || Math.abs(a.price - price) - Math.abs(b.price - price));
    const picked = close.slice(0, LIMIT);
    if (picked.length >= LIMIT) return picked;
    const more = await prisma.car.findMany({
      where: { id: { notIn: [carId, ...picked.map((c) => c.id)] }, status: "AVAILABLE" },
      orderBy: { createdAt: "desc" },
      take: LIMIT - picked.length,
      include,
    });
    return [...picked, ...more];
  },
  ["similar-cars"],
  { tags: ["cars"], revalidate: 600 }
);

export const getBrands = unstable_cache(
  async () => {
    const rows = await prisma.car.groupBy({
      by: ["brand"],
      where: { status: { in: PUBLIC_STATUSES } },
      _count: { _all: true },
      orderBy: { brand: "asc" },
    });
    return rows.map((r) => ({ brand: r.brand, count: r._count._all }));
  },
  ["brands"],
  { tags: ["cars"], revalidate: 600 }
);

/** Lightweight list for the enquiry "which car?" picker. */
export const getEnquiryOptions = unstable_cache(
  async () => {
    const cars = await prisma.car.findMany({
      where: LIVE,
      orderBy: [{ brand: "asc" }, { model: "asc" }],
      select: { id: true, year: true, brand: true, model: true, variant: true, price: true },
      take: 500,
    });
    return cars.map((c) => ({ id: c.id, label: carTitle(c), price: c.price, brand: c.brand }));
  },
  ["enquiry-options"],
  { tags: ["cars"], revalidate: 600 }
);

export const getStats = unstable_cache(
  async () => {
    const [available, live, sold] = await Promise.all([
      prisma.car.count({ where: { status: "AVAILABLE" } }),
      prisma.car.count({ where: LIVE }),
      prisma.car.count({ where: { status: "SOLD" } }),
    ]);
    return { available, live, sold };
  },
  ["public-stats"],
  { tags: ["cars"], revalidate: 600 }
);
