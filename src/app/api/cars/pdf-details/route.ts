import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { PUBLIC_STATUSES } from "@/lib/cars";

const Schema = z.object({
  slugs: z.array(z.string().min(1).max(120)).min(1).max(15),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = Schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid car selection" }, { status: 400 });
    }

    const uniqueSlugs = Array.from(new Set(parsed.data.slugs));

    const prisma = await db();
    const rows = await prisma.car.findMany({
      where: {
        slug: { in: uniqueSlugs },
        status: { in: PUBLIC_STATUSES },
      },
      include: {
        images: { orderBy: { position: "asc" } },
      },
    });

    const bySlug = new Map(rows.map((r) => [r.slug, r]));
    const ordered = uniqueSlugs
      .map((s) => bySlug.get(s))
      .filter((c): c is NonNullable<typeof c> => Boolean(c))
      .map((car) => ({
        id: car.id,
        slug: car.slug,
        brand: car.brand,
        model: car.model,
        variant: car.variant,
        year: car.year,
        price: car.price,
        kmDriven: car.kmDriven,
        fuel: car.fuel,
        transmission: car.transmission,
        bodyType: car.bodyType,
        owners: car.owners,
        color: car.color,
        regState: car.regState,
        insurance: car.insurance,
        description: car.description,
        features: car.features,
        status: car.status,
        images: car.images.map((i) => ({ file: i.file, width: i.width, height: i.height })),
      }));

    return NextResponse.json({ cars: ordered });
  } catch {
    return NextResponse.json({ error: "Failed to load car details" }, { status: 500 });
  }
}
