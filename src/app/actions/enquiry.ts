"use server";

import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp, hashIp } from "@/lib/request";
import { enquirySchema, firstError } from "@/lib/validation";
import { carTitle } from "@/lib/format";

export type EnquiryState = {
  ok: boolean;
  message: string;
  fieldErrors?: Record<string, string>;
  carLabel?: string;
};

const MIN_FILL_MS = 2500;

export async function submitEnquiry(_prev: EnquiryState | null, form: FormData): Promise<EnquiryState> {
  // Spam protection 1: honeypot field must stay empty
  if (form.get("website")) return { ok: true, message: "Thank you! We'll call you shortly." };
  // Spam protection 2: bots submit instantly
  const startedAt = Number(form.get("_t") || 0);
  if (!startedAt || Date.now() - startedAt < MIN_FILL_MS) {
    return { ok: false, message: "Please take a moment to review the form and submit again." };
  }

  // Spam protection 3: rate limit per IP
  const ip = await clientIp();
  const ipHash = await hashIp(ip);
  const rl = rateLimit(`enquiry:${ipHash}`, 5, 10 * 60 * 1000);
  if (!rl.ok) return { ok: false, message: `Too many requests. Please try again in ${Math.ceil(rl.retryAfter / 60)} min or call us directly.` };

  const parsed = enquirySchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const e = firstError(parsed.error);
    return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: e.fieldErrors };
  }
  const d = parsed.data;

  try {
    const prisma = await db();
    let carLabel: string | undefined;
    let carId: string | undefined;
    if (d.carId) {
      const car = await prisma.car.findUnique({ where: { id: d.carId }, select: { id: true, year: true, brand: true, model: true, variant: true } });
      if (car) {
        carId = car.id;
        carLabel = carTitle(car);
      }
    }

    // De-duplicate double submits (same phone + same car within 5 minutes)
    const dup = await prisma.enquiry.findFirst({
      where: { phone: d.phone, carId: carId ?? null, type: d.type, createdAt: { gte: new Date(Date.now() - 5 * 60 * 1000) } },
      select: { id: true },
    });
    if (!dup) {
      await prisma.enquiry.create({
        data: {
          type: d.type,
          name: d.name,
          phone: d.phone,
          email: d.email,
          city: d.city,
          message: d.message,
          carId,
          carLabel,
          sellBrand: d.sellBrand,
          sellModel: d.sellModel,
          sellYear: d.sellYear,
          sellKm: d.sellKm,
          source: d.source,
          ipHash,
        },
      });
    }
    const msg =
      d.type === "SELL"
        ? "Thank you! Our team will call you shortly with the best price for your car."
        : "Thank you! Your enquiry has been received. Our team will call you shortly.";
    return { ok: true, message: msg, carLabel };
  } catch (err) {
    console.error("enquiry failed", err);
    return { ok: false, message: "Something went wrong on our side. Please call or WhatsApp us directly." };
  }
}
