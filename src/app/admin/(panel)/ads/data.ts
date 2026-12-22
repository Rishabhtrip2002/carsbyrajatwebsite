import { db } from "@/lib/db";
import { carTitle, formatPrice, imageUrl } from "@/lib/format";

/** Cars that can be promoted in an ad. */
export async function adCarOptions() {
  const prisma = await db();
  const cars = await prisma.car.findMany({
    where: { status: { in: ["AVAILABLE", "BOOKED"] } },
    orderBy: [{ brand: "asc" }, { model: "asc" }],
    select: { id: true, year: true, brand: true, model: true, variant: true, price: true, images: { orderBy: { position: "asc" }, take: 1, select: { file: true } } },
  });
  return cars.map((c) => ({ id: c.id, label: `${carTitle(c)} · ${formatPrice(c.price)}`, thumb: c.images[0] ? imageUrl(c.images[0].file, 1200) : null }));
}

/** Date → "YYYY-MM-DD" in IST, for <input type="date">. */
export const istDay = (d: Date | null) => (d ? new Date(d.getTime() + 5.5 * 3600e3).toISOString().slice(0, 10) : undefined);
