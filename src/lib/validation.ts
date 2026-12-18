import { z } from "zod";
import { BODY_TYPES, CAR_STATUSES, FUELS, TRANSMISSIONS } from "./constants";

const clean = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((s) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ""));

const optional = (max: number) =>
  clean(max)
    .optional()
    .transform((s) => (s ? s : undefined));

export const indianPhone = z
  .string()
  .trim()
  .transform((s) => s.replace(/[\s\-()]/g, "").replace(/^(\+91|0091|91(?=\d{10}$)|0)/, ""))
  .refine((s) => /^[6-9]\d{9}$/.test(s), "Enter a valid 10-digit mobile number");

export const enquirySchema = z.object({
  type: z.enum(["BUY", "SELL", "CONTACT"]).default("BUY"),
  name: clean(80).pipe(z.string().min(2, "Please enter your name")),
  phone: indianPhone,
  email: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((s) => s || undefined)
    .pipe(z.string().email("Enter a valid email").optional()),
  city: optional(60),
  message: optional(1000),
  carId: optional(40),
  sellBrand: optional(40),
  sellModel: optional(60),
  sellYear: z.coerce.number().int().min(1990).max(2100).optional().catch(undefined),
  sellKm: z.coerce.number().int().min(0).max(2_000_000).optional().catch(undefined),
  source: optional(200),
  consent: z.literal("on", { errorMap: () => ({ message: "Please accept to be contacted" }) }),
});

export const carSchema = z.object({
  brand: clean(40).pipe(z.string().min(2, "Brand is required")),
  model: clean(60).pipe(z.string().min(1, "Model is required")),
  variant: optional(80),
  year: z.coerce.number().int().min(1990, "Year looks wrong").max(new Date().getFullYear() + 1, "Year looks wrong"),
  price: z.coerce.number().int().min(10000, "Price must be at least ₹10,000").max(500_000_000),
  oldPrice: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? Number(v.replace(/[,\s]/g, "")) : null))
    .pipe(z.number().int("Enter a whole amount").min(10000, "Enter the full amount, e.g. 790000").max(500_000_000).nullable()),
  kmDriven: z.coerce.number().int().min(0).max(2_000_000),
  fuel: z.enum(FUELS),
  transmission: z.enum(TRANSMISSIONS),
  bodyType: z.enum(BODY_TYPES).optional().or(z.literal("").transform(() => undefined)),
  owners: z.coerce.number().int().min(1).max(9),
  color: optional(40),
  regState: optional(20),
  insurance: optional(80),
  description: optional(5000),
  features: optional(3000),
  status: z.enum(CAR_STATUSES),
  featured: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
});

export const settingsSchema = z.object({
  phone: clean(30).pipe(z.string().min(8, "Phone is required")),
  whatsapp: clean(20).pipe(z.string().regex(/^\d{10,15}$/, "WhatsApp: digits only with country code, e.g. 918378070386")),
  email: z.string().trim().max(120).pipe(z.string().email("Invalid email").or(z.literal(""))),
  address: clean(300),
  mapUrl: z.string().trim().max(500).pipe(z.string().url().startsWith("https://").or(z.literal(""))),
  instagram: z.string().trim().max(200).pipe(z.string().url().startsWith("https://").or(z.literal(""))),
  instagramFollowers: clean(20),
  hours: clean(120),
});

export const passwordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .max(200)
  .refine((p) => /[a-zA-Z]/.test(p) && /\d/.test(p), "Use letters and numbers");

export function firstError(e: z.ZodError) {
  const f = e.flatten();
  const fieldErrors = Object.fromEntries(
    Object.entries(f.fieldErrors).map(([k, v]) => [k, (v as string[] | undefined)?.[0] ?? ""])
  ) as Record<string, string>;
  return { fieldErrors, message: f.formErrors[0] || Object.values(fieldErrors)[0] || "Invalid input" };
}
