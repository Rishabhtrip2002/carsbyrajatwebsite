import { unstable_cache } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma, tuneDb } from "./db";
import { HOME_BUDGETS, PAGE_SIZE } from "./constants";
import { carTitle } from "./format";

export const PUBLIC_STATUSES = ["AVAILABLE", "BOOKED", "SOLD"];
/** Cars a buyer can still get: what every "N Cars" count means. */
const LIVE = { status: { in: ["AVAILABLE", "BOOKED"] } };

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

export const searchCars = unstable_cache(
  async (f: CarFilters) => {
    await tuneDb();
    const where = buildWhere(f);
    const page = f.page || 1;
    const [total, available, cars] = await Promise.all([
      prisma.car.count({ where }),
      // Same status set as the homepage budget/model counts, so the numbers match after a click.
      prisma.car.count({ where: { ...where, ...LIVE } }),
      prisma.car.findMany({
        where,
        orderBy: buildOrder(f.sort),
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        include: { images: { orderBy: { position: "asc" }, take: 6 } },
      }),
    ]);
    return { total, available, cars, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
  },
  ["search-cars"],
  { tags: ["cars"], revalidate: 600 }
);

export const getFeaturedCars = unstable_cache(
  async (limit = 10) => {
    await tuneDb();
    const featured = await prisma.car.findMany({
      where: { status: { in: ["AVAILABLE", "BOOKED"] } },
      orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
      take: limit,
      include: { images: { orderBy: { position: "asc" }, take: 6 } },
    });
    return featured;
  },
  ["featured-cars"],
  { tags: ["cars"], revalidate: 600 }
);

export const getHomepageSections = unstable_cache(
  async () => {
    await tuneDb();
    const [featured, suvs, budget, sedans] = await Promise.all([
      prisma.car.findMany({
        where: { status: { in: ["AVAILABLE", "BOOKED"] } },
        orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
        take: 8,
        include: { images: { orderBy: { position: "asc" }, take: 6 } },
      }),
      prisma.car.findMany({
        where: {
          status: { in: ["AVAILABLE", "BOOKED"] },
          bodyType: { in: ["SUV", "MUV"] },
        },
        orderBy: [{ createdAt: "desc" }],
        take: 8,
        include: { images: { orderBy: { position: "asc" }, take: 6 } },
      }),
      prisma.car.findMany({
        where: {
          status: { in: ["AVAILABLE", "BOOKED"] },
          price: { lte: 1000000 },
        },
        orderBy: [{ price: "asc" }],
        take: 8,
        include: { images: { orderBy: { position: "asc" }, take: 6 } },
      }),
      prisma.car.findMany({
        where: {
          status: { in: ["AVAILABLE", "BOOKED"] },
          bodyType: { in: ["Sedan", "Luxury"] },
        },
        orderBy: [{ createdAt: "desc" }],
        take: 8,
        include: { images: { orderBy: { position: "asc" }, take: 6 } },
      }),
    ]);
    const week = Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000));
    const shuffle = <T>(arr: T[], seed: number): T[] => {
      const a = [...arr];
      let s = seed;
      for (let i = a.length - 1; i > 0; i--) {
        s = (s * 1103515245 + 12345) & 0x7fffffff;
        const j = s % (i + 1);
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    return {
      featured: shuffle(featured, week),
      suvs: shuffle(suvs, week + 1),
      budget: shuffle(budget, week + 2),
      sedans: shuffle(sedans, week + 3),
    };
  },
  ["homepage-sections"],
  { tags: ["cars"], revalidate: 600 }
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
  ["budget-brackets"],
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
      where: { status: { in: ["AVAILABLE", "BOOKED"] } },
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
