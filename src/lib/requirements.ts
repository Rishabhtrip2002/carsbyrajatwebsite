import "server-only";
import { db } from "./db";
import { carTitle } from "./format";

const LIVE = ["AVAILABLE", "BOOKED"];

export const norm = (s: string | null | undefined) => (s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

// Brand matches loosely ("Maruti" ~ "Maruti Suzuki"); model must be the same spelling.
function isMatch(req: { brand: string; model: string }, car: { brand: string; model: string }) {
  const rb = norm(req.brand);
  const cb = norm(car.brand);
  const brandOk = !!rb && !!cb && (rb === cb || rb.includes(cb) || cb.includes(rb));
  return brandOk && !!norm(req.model) && norm(req.model) === norm(car.model);
}

async function fulfil(
  req: { id: string; customerName: string; phone: string | null },
  car: { id: string; year: number; brand: string; model: string; variant: string | null },
) {
  const prisma = await db();
  const { count } = await prisma.requirement.updateMany({
    where: { id: req.id, status: "OPEN" },
    data: { status: "FULFILLED", autoMatched: true, matchedCarId: car.id, fulfilledAt: new Date() },
  });
  if (count && req.phone) {
    const p = await db();
    await p.followUp.create({
      data: {
        name: req.customerName,
        phone: req.phone,
        topic: `Required car arrived: ${carTitle(car)}`,
        dueAt: new Date(),
      },
    });
  }
  return count;
}

/** After a car is saved: close every open requirement it satisfies. */
export async function matchRequirementsForCar(carId: string) {
  const prisma = await db();
  const car = await prisma.car.findUnique({ where: { id: carId } });
  if (!car || !LIVE.includes(car.status)) return 0;
  const open = await prisma.requirement.findMany({ where: { status: "OPEN" } });
  let n = 0;
  for (const r of open) if (isMatch(r, car)) n += await fulfil(r, car);
  return n;
}

/** After a requirement is added: check whether a matching car is already in stock. */
export async function matchCarForRequirement(reqId: string) {
  const prisma = await db();
  const req = await prisma.requirement.findUnique({ where: { id: reqId } });
  if (!req || req.status !== "OPEN") return null;
  const cars = await (await db()).car.findMany({ where: { status: { in: LIVE } }, orderBy: { createdAt: "desc" } });
  const car = cars.find((c) => isMatch(req, c));
  if (!car) return null;
  await fulfil(req, car);
  return car;
}
