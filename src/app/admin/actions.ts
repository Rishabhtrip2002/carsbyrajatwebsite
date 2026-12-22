"use server";

import bcrypt from "bcryptjs";
import { revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { assertUser, audit, authConfigured, createSession, destroySession, getSessionUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp, hashIp } from "@/lib/request";
import { carSchema, firstError, passwordSchema, settingsSchema } from "@/lib/validation";
import { carTitle, slugify } from "@/lib/format";
import { deleteImageFiles, processUpload } from "@/lib/images";
import { IMAGE_WIDTHS, type ImageWidth } from "@/lib/format";
import { LEAD_STATUSES, CAR_STATUSES } from "@/lib/constants";
import { SETTING_KEYS } from "@/lib/site";
import { ROTATION_KEYS } from "@/lib/placement";
import { AD_PLACEMENTS, isSafeAdHref } from "@/lib/ads";
import { matchCarForRequirement, matchRequirementsForCar } from "@/lib/requirements";

export type ActionResult = { ok?: boolean; error?: string; fieldErrors?: Record<string, string>; id?: string; message?: string } | null;

// Precomputed hash so timing is similar whether or not the email exists
let dummyHash: string | null = null;
const getDummyHash = async () => (dummyHash ??= await bcrypt.hash("timing-equaliser-not-a-password", 12));

/* ───────────── AUTH ───────────── */

export async function login(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  if (!authConfigured()) {
    console.error("Admin login blocked: AUTH_SECRET is missing or shorter than 32 characters.");
    return { error: "Admin login is not set up on this server yet (AUTH_SECRET is missing). Add it in the hosting environment variables and redeploy." };
  }
  const email = String(form.get("email") || "").toLowerCase().trim().slice(0, 120);
  const password = String(form.get("password") || "").slice(0, 200);
  const ip = await hashIp(await clientIp());

  const byIp = rateLimit(`login-ip:${ip}`, 10, 15 * 60 * 1000);
  const byEmail = rateLimit(`login-email:${email}`, 5, 15 * 60 * 1000);
  if (!byIp.ok || !byEmail.ok) {
    return { error: `Too many attempts. Try again in ${Math.ceil(Math.max(byIp.retryAfter, byEmail.retryAfter) / 60)} minutes.` };
  }

  const prisma = await db();
  const user = email ? await prisma.user.findUnique({ where: { email } }) : null;
  const valid = await bcrypt.compare(password, user?.passwordHash || (await getDummyHash()));
  if (!user || !valid || !user.active) {
    await audit(null, "login.failed", email);
    return { error: "Invalid email or password." };
  }
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await createSession(user);
  await audit({ id: user.id, email: user.email, name: user.name, role: user.role as "ADMIN" }, "login.success");
  redirect("/admin");
}

export async function logout() {
  const u = await getSessionUser();
  await audit(u, "logout");
  await destroySession();
  redirect("/admin/login");
}

/* ───────────── CARS ───────────── */

async function uniqueSlug(base: string, excludeId?: string) {
  const prisma = await db();
  let slug = base || "car";
  for (let i = 2; i < 100; i++) {
    const hit = await prisma.car.findUnique({ where: { slug }, select: { id: true } });
    if (!hit || hit.id === excludeId) return slug;
    slug = `${base}-${i}`;
  }
  return `${base}-${Date.now().toString(36)}`;
}

const MAX_IMAGES = 30;

export async function saveCar(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  let user;
  try {
    user = await assertUser();
  } catch {
    return { error: "Your session has expired. Please sign in again." };
  }

  const id = String(form.get("id") || "") || undefined;
  const parsed = carSchema.safeParse(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")));
  if (!parsed.success) {
    const e = firstError(parsed.error);
    return { error: "Please fix the highlighted fields.", fieldErrors: e.fieldErrors };
  }
  const d = parsed.data;
  if (d.oldPrice !== null && d.oldPrice <= d.price) {
    return { error: "Please fix the highlighted fields.", fieldErrors: { oldPrice: "Old price must be higher than the selling price (or leave it empty)." } };
  }

  const prisma = await db();
  const existing = id ? await prisma.car.findUnique({ where: { id }, include: { images: true } }) : null;
  if (id && !existing) return { error: "Car not found (it may have been deleted)." };

  const remove = new Set(String(form.get("removeImages") || "").split(",").filter(Boolean));
  const keepCount = (existing?.images.length ?? 0) - [...remove].filter((r) => existing?.images.some((i) => i.id === r)).length;
  const photoCount = Number(form.get("photoCount") || "0");
  if (keepCount + photoCount > MAX_IMAGES) return { error: `Maximum ${MAX_IMAGES} photos per car.` };

  // Extract pre-processed variants from the client
  const uploaded: { file: string; width: number; height: number }[] = [];
  try {
    for (let i = 0; i < photoCount; i++) {
      const variants = new Map<ImageWidth, ArrayBuffer>();
      for (const size of IMAGE_WIDTHS) {
        const f = form.get(`variant_${i}_${size}`);
        if (f instanceof File && f.size > 0) {
          variants.set(size, await f.arrayBuffer());
        }
      }
      if (variants.size !== IMAGE_WIDTHS.length) throw new Error("Missing image variants. Please try again.");
      uploaded.push(await processUpload(variants));
    }
  } catch (err) {
    await Promise.all(uploaded.map((u) => deleteImageFiles(u.file)));
    return { error: err instanceof Error ? err.message : "Image upload failed." };
  }

  const slug = await uniqueSlug(slugify(`${d.year} ${d.brand} ${d.model} ${d.variant ?? ""}`), id);
  const data = {
    ...d,
    bodyType: d.bodyType ?? null,
    variant: d.variant ?? null,
    color: d.color ?? null,
    regState: d.regState ?? null,
    insurance: d.insurance ?? null,
    description: d.description ?? null,
    features: d.features ?? null,
    slug,
    soldAt: d.status === "SOLD" ? existing?.soldAt ?? new Date() : null,
  };

  let carId = id;
  try {
    await prisma.$transaction(async (tx) => {
      const car = id ? await tx.car.update({ where: { id }, data }) : await tx.car.create({ data });
      carId = car.id;
      if (remove.size) await tx.carImage.deleteMany({ where: { carId: car.id, id: { in: [...remove] } } });
      // Apply exact order from the client: tokens "old:<id>" | "new:<index>"
      const tokens = String(form.get("imageOrder") || "").split(",").filter(Boolean);
      const usedNew = new Set<number>();
      let pos = 0;
      for (const t of tokens) {
        const [kind, ref] = t.split(":");
        if (kind === "old" && ref && !remove.has(ref)) {
          await tx.carImage.updateMany({ where: { id: ref, carId: car.id }, data: { position: pos++ } });
        } else if (kind === "new") {
          const i = Number(ref);
          if (uploaded[i] && !usedNew.has(i)) {
            usedNew.add(i);
            await tx.carImage.create({ data: { carId: car.id, ...uploaded[i], position: pos++ } });
          }
        }
      }
      // any uploads not referenced (shouldn't happen) are appended
      for (const [i, u] of uploaded.entries()) if (!usedNew.has(i)) await tx.carImage.create({ data: { carId: car.id, ...u, position: pos++ } });
    });
  } catch (err) {
    console.error(err);
    await Promise.all(uploaded.map((u) => deleteImageFiles(u.file)));
    return { error: "Could not save the car. Please try again." };
  }

  // Delete removed files from disk after DB commit
  const removed = existing?.images.filter((i) => remove.has(i.id)) ?? [];
  await Promise.all(removed.map((i) => deleteImageFiles(i.file)));

  revalidateTag("cars");
  await audit(user, id ? "car.update" : "car.create", `${carTitle(d)} (${carId})`);
  const matched = carId ? await matchRequirementsForCar(carId) : 0;
  const note = matched ? ` ${matched} customer requirement${matched > 1 ? "s" : ""} matched and marked done.` : "";
  return { ok: true, id: carId, message: (id ? "Car updated — changes are live." : "Car added — it is now live on the website.") + note };
}

export async function setCarStatus(id: string, status: string) {
  const user = await assertUser();
  const prisma = await db();
  if (!(CAR_STATUSES as readonly string[]).includes(status)) throw new Error("Bad status");
  await prisma.car.update({ where: { id }, data: { status, soldAt: status === "SOLD" ? new Date() : null } });
  revalidateTag("cars");
  await audit(user, "car.status", `${id} → ${status}`);
  await matchRequirementsForCar(id);
}

export async function toggleFeatured(id: string) {
  const user = await assertUser();
  const prisma = await db();
  const car = await prisma.car.findUniqueOrThrow({ where: { id }, select: { featured: true } });
  await prisma.car.update({ where: { id }, data: { featured: !car.featured } });
  revalidateTag("cars");
  await audit(user, "car.featured", id);
}

export async function deleteCar(id: string) {
  const user = await assertUser("ADMIN");
  const prisma = await db();
  const car = await prisma.car.findUnique({ where: { id }, include: { images: true } });
  if (!car) return;
  await prisma.car.delete({ where: { id } });
  await Promise.all(car.images.map((i) => deleteImageFiles(i.file)));
  revalidateTag("cars");
  await audit(user, "car.delete", carTitle(car));
}

/* ───────────── LEADS ───────────── */

export async function updateLead(id: string, data: { status?: string; notes?: string }) {
  const user = await assertUser();
  const prisma = await db();
  const patch: { status?: string; notes?: string } = {};
  if (data.status) {
    if (!(LEAD_STATUSES as readonly string[]).includes(data.status)) throw new Error("Bad status");
    patch.status = data.status;
  }
  if (typeof data.notes === "string") patch.notes = data.notes.slice(0, 2000);
  await prisma.enquiry.update({ where: { id }, data: patch });
  await audit(user, "lead.update", `${id} ${patch.status ?? ""}`.trim());
}

export async function deleteLead(id: string) {
  const user = await assertUser("ADMIN");
  const prisma = await db();
  await prisma.enquiry.delete({ where: { id } });
  await audit(user, "lead.delete", id);
}

/* ───────────── SETTINGS ───────────── */

export async function saveSettings(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  let user;
  try {
    user = await assertUser("ADMIN");
  } catch {
    return { error: "Only admins can change settings." };
  }
  const parsed = settingsSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const e = firstError(parsed.error);
    return { error: e.message, fieldErrors: e.fieldErrors };
  }
  const prisma = await db();
  await prisma.$transaction(
    SETTING_KEYS.map((key) =>
      prisma.setting.upsert({ where: { key }, update: { value: parsed.data[key] }, create: { key, value: parsed.data[key] } })
    )
  );
  revalidateTag("settings");
  await audit(user, "settings.update");
  return { ok: true, message: "Settings saved — the website is updated." };
}

/* ───────────── USERS ───────────── */

const newUserSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(60),
  email: z.string().trim().toLowerCase().email("Invalid email").max(120),
  role: z.enum(["ADMIN", "EDITOR"]),
  password: passwordSchema,
});

export async function createUser(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  let me;
  try {
    me = await assertUser("ADMIN");
  } catch {
    return { error: "Only admins can add users." };
  }
  const parsed = newUserSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const e = firstError(parsed.error);
    return { error: e.message, fieldErrors: e.fieldErrors };
  }
  const { password, ...rest } = parsed.data;
  const prisma = await db();
  if (await prisma.user.findUnique({ where: { email: rest.email } })) return { error: "A user with this email already exists." };
  await prisma.user.create({ data: { ...rest, passwordHash: await bcrypt.hash(password, 12) } });
  await audit(me, "user.create", `${rest.email} (${rest.role})`);
  return { ok: true, message: `User ${rest.email} created.` };
}

export async function updateUser(id: string, patch: { role?: "ADMIN" | "EDITOR"; active?: boolean }) {
  const me = await assertUser("ADMIN");
  if (id === me.id) throw new Error("You cannot change your own role or status.");
  const prisma = await db();
  const data: { role?: string; active?: boolean; tokenVersion?: { increment: number } } = {};
  if (patch.role === "ADMIN" || patch.role === "EDITOR") data.role = patch.role;
  if (typeof patch.active === "boolean") {
    data.active = patch.active;
    data.tokenVersion = { increment: 1 }; // revoke sessions immediately
  }
  await prisma.user.update({ where: { id }, data });
  await audit(me, "user.update", `${id} ${JSON.stringify(patch)}`);
}

export async function changePassword(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  let me;
  try {
    me = await assertUser();
  } catch {
    return { error: "Session expired." };
  }
  const current = String(form.get("current") || "");
  const next = passwordSchema.safeParse(String(form.get("next") || ""));
  if (!next.success) return { error: next.error.issues[0].message };
  if (form.get("next") !== form.get("confirm")) return { error: "New passwords do not match." };
  const prisma = await db();
  const u = await prisma.user.findUniqueOrThrow({ where: { id: me.id } });
  if (!(await bcrypt.compare(current, u.passwordHash))) return { error: "Current password is incorrect." };
  const updated = await prisma.user.update({
    where: { id: me.id },
    data: { passwordHash: await bcrypt.hash(next.data, 12), tokenVersion: { increment: 1 } },
  });
  await createSession(updated); // keep this device signed in, sign out all others
  await audit(me, "user.password");
  return { ok: true, message: "Password changed. Other devices have been signed out." };
}

/* ───────────── MONITORING ───────────── */

export async function clearErrors() {
  const me = await assertUser("ADMIN");
  const prisma = await db();
  await prisma.errorLog.deleteMany({});
  await audit(me, "errors.clear");
}

/* ───────────── REQUIREMENTS ───────────── */

const phone10 = (v: unknown) => {
  const d = String(v ?? "").replace(/\D/g, "").slice(-10);
  return d.length === 10 ? d : null;
};
const optText = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);
const optInt = (min: number, max: number) =>
  z.string().trim().optional().transform((v, ctx) => {
    if (!v) return null;
    const n = Number(v.replace(/[,\s]/g, ""));
    if (!Number.isInteger(n) || n < min || n > max) {
      ctx.addIssue({ code: "custom", message: "Enter a valid number" });
      return z.NEVER;
    }
    return n;
  });

const requirementSchema = z.object({
  customerName: z.string().trim().min(2, "Enter the customer's name").max(80),
  phone: z.string().optional().transform((v, ctx) => {
    if (!v?.trim()) return null;
    const p = phone10(v);
    if (!p) ctx.addIssue({ code: "custom", message: "Enter a 10-digit mobile number" });
    return p;
  }),
  brand: z.string().trim().min(2, "Enter the brand").max(40),
  model: z.string().trim().min(1, "Enter the model").max(60),
  variant: optText(60),
  budgetMax: optInt(10000, 100_000_000),
  yearMin: optInt(1980, 2100),
  fuel: optText(20),
  transmission: optText(20),
  notes: optText(1000),
});

export async function createRequirement(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  let user;
  try {
    user = await assertUser();
  } catch {
    return { error: "Your session has expired. Please sign in again." };
  }
  const parsed = requirementSchema.safeParse(Object.fromEntries(form.entries()));
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: firstError(parsed.error).fieldErrors };
  const prisma = await db();
  const req = await prisma.requirement.create({ data: parsed.data });
  await audit(user, "requirement.create", `${req.brand} ${req.model} for ${req.customerName}`);
  const car = await matchCarForRequirement(req.id);
  return {
    ok: true,
    id: req.id,
    message: car
      ? `Saved — ${carTitle(car)} is already in stock, so it was matched and marked done.`
      : "Requirement saved. It will be marked done automatically when a matching car is added.",
  };
}

const REQ_STATUSES = ["OPEN", "FULFILLED", "CANCELLED"] as const;

export async function setRequirementStatus(id: string, status: string) {
  const user = await assertUser();
  const prisma = await db();
  if (!(REQ_STATUSES as readonly string[]).includes(status)) throw new Error("Bad status");
  await prisma.requirement.update({
    where: { id },
    data:
      status === "FULFILLED"
        ? { status, fulfilledAt: new Date(), autoMatched: false }
        : { status, fulfilledAt: null, autoMatched: false, matchedCarId: null },
  });
  await audit(user, "requirement.status", `${id} → ${status}`);
}

export async function deleteRequirement(id: string) {
  const user = await assertUser();
  const prisma = await db();
  await prisma.requirement.delete({ where: { id } });
  await audit(user, "requirement.delete", id);
}

/* ───────────── FOLLOW-UPS ───────────── */

const followUpSchema = z.object({
  name: z.string().trim().min(2, "Enter the client's name").max(80),
  phone: z.string().transform((v, ctx) => {
    const p = phone10(v);
    if (!p) ctx.addIssue({ code: "custom", message: "Enter a 10-digit mobile number" });
    return p ?? "";
  }),
  topic: optText(120),
  notes: optText(1000),
  dueAt: z.string().transform((v, ctx) => {
    const d = new Date(v);
    if (!v || Number.isNaN(d.getTime())) ctx.addIssue({ code: "custom", message: "Pick a date and time" });
    return d;
  }),
  enquiryId: z.string().regex(/^[a-z0-9]{10,40}$/i).optional().or(z.literal("")).transform((v) => v || null),
});

export async function createFollowUp(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  let user;
  try {
    user = await assertUser();
  } catch {
    return { error: "Your session has expired. Please sign in again." };
  }
  const parsed = followUpSchema.safeParse(Object.fromEntries(form.entries()));
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: firstError(parsed.error).fieldErrors };
  const { enquiryId, ...rest } = parsed.data;
  const prisma = await db();
  const linked = enquiryId ? await prisma.enquiry.findUnique({ where: { id: enquiryId }, select: { id: true } }) : null;
  const f = await prisma.followUp.create({ data: { ...rest, enquiryId: linked?.id ?? null } });
  await audit(user, "followup.create", `${f.name} ${f.dueAt.toISOString()}`);
  return { ok: true, id: f.id, message: "Follow-up scheduled." };
}

/** Mark done; optionally log what happened and schedule the next call. */
export async function completeFollowUp(id: string, opts: { notes?: string; nextDueAt?: string } = {}) {
  const user = await assertUser();
  const prisma = await db();
  const f = await prisma.followUp.findUniqueOrThrow({ where: { id } });
  const notes = opts.notes?.trim().slice(0, 1000);
  await prisma.followUp.update({
    where: { id },
    data: { status: "DONE", doneAt: new Date(), ...(notes ? { notes: [f.notes, notes].filter(Boolean).join("\n") } : {}) },
  });
  const next = opts.nextDueAt ? new Date(opts.nextDueAt) : null;
  if (next && !Number.isNaN(next.getTime())) {
    await prisma.followUp.create({
      data: { name: f.name, phone: f.phone, topic: f.topic, enquiryId: f.enquiryId, dueAt: next, notes: notes ? `Last call: ${notes}` : null },
    });
  }
  await audit(user, "followup.done", id);
}

export async function rescheduleFollowUp(id: string, dueAt: string) {
  const user = await assertUser();
  const prisma = await db();
  const d = new Date(dueAt);
  if (Number.isNaN(d.getTime())) throw new Error("Bad date");
  await prisma.followUp.update({ where: { id }, data: { dueAt: d, status: "PENDING", doneAt: null } });
  await audit(user, "followup.reschedule", id);
}

export async function deleteFollowUp(id: string) {
  const user = await assertUser();
  const prisma = await db();
  await prisma.followUp.delete({ where: { id } });
  await audit(user, "followup.delete", id);
}

/* ───────────── PLACEMENT ───────────── */

const idList = z.array(z.string().regex(/^[a-z0-9]{10,40}$/i)).max(300);

/** Featured slider = exactly `ids`, in this order. `removed` cars stop being featured. */
export async function saveFeaturedOrder(ids: string[], removed: string[] = []) {
  const user = await assertUser();
  const prisma = await db();
  const list = idList.parse(ids);
  const drop = idList.parse(removed).filter((id) => !list.includes(id));
  await prisma.$transaction([
    prisma.car.updateMany({ where: { featuredRank: { not: null } }, data: { featuredRank: null } }),
    prisma.car.updateMany({ where: { id: { in: drop } }, data: { featured: false } }),
    ...list.map((id, i) => prisma.car.update({ where: { id }, data: { featured: true, featuredRank: i } })),
  ]);
  revalidateTag("cars");
  await audit(user, "placement.featured", `${list.length} cars`);
}

/** Cars pinned to the top of Buy Cars ("Recommended" sort), in this order. */
export async function savePinnedOrder(ids: string[]) {
  const user = await assertUser();
  const prisma = await db();
  const list = idList.parse(ids);
  await prisma.$transaction([
    prisma.car.updateMany({ where: { pinRank: { not: null } }, data: { pinRank: null } }),
    ...list.map((id, i) => prisma.car.update({ where: { id }, data: { pinRank: i } })),
  ]);
  revalidateTag("cars");
  await audit(user, "placement.pinned", `${list.length} cars`);
}

const rotationSchema = z.object({
  enabled: z.preprocess((v) => v === "on", z.boolean()),
  days: z.coerce.number({ invalid_type_error: "Enter a number of days" }).int().min(7, "At least 7 days").max(365, "At most 365 days"),
  slots: z.coerce.number({ invalid_type_error: "Enter how many cars" }).int().min(1, "At least 1 car").max(12, "At most 12 cars"),
});

export async function saveRotation(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  let user;
  try {
    user = await assertUser();
  } catch {
    return { error: "Your session has expired. Please sign in again." };
  }
  const parsed = rotationSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const e = firstError(parsed.error);
    return { error: e.message, fieldErrors: e.fieldErrors };
  }
  const v = { [ROTATION_KEYS.enabled]: parsed.data.enabled ? "1" : "0", [ROTATION_KEYS.days]: String(parsed.data.days), [ROTATION_KEYS.slots]: String(parsed.data.slots) };
  const prisma = await db();
  await prisma.$transaction(Object.entries(v).map(([key, value]) => prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } })));
  revalidateTag("cars");
  revalidateTag("settings");
  await audit(user, "placement.rotation", JSON.stringify(parsed.data));
  return { ok: true, message: parsed.data.enabled ? "Saved — older cars will take turns at the top every Monday." : "Saved — weekly rotation is off." };
}

/* ───────────── ADS ───────────── */

const istDate = (end: boolean) =>
  z.string().optional().transform((v, ctx) => {
    if (!v) return null;
    const d = new Date(`${v}T${end ? "23:59:59" : "00:00:00"}+05:30`);
    if (Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: "custom", message: "Pick a valid date" });
      return z.NEVER;
    }
    return d;
  });

const adSchema = z.object({
  title: z.string().trim().min(2, "Enter a headline").max(80),
  subtitle: optText(140),
  cta: optText(30),
  href: optText(500).refine((v) => !v || isSafeAdHref(v), "Link must start with / (this website) or https://"),
  placement: z.enum(AD_PLACEMENTS.map((p) => p.value) as [string, ...string[]], { errorMap: () => ({ message: "Choose where to show it" }) }),
  carId: z.string().regex(/^[a-z0-9]{10,40}$/i).optional().or(z.literal("")).transform((v) => v || null),
  startsAt: istDate(false),
  endsAt: istDate(true),
  active: z.preprocess((v) => v === "on", z.boolean()),
});

export async function saveAd(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  let user;
  try {
    user = await assertUser();
  } catch {
    return { error: "Your session has expired. Please sign in again." };
  }
  const id = String(form.get("id") || "") || undefined;
  const parsed = adSchema.safeParse(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")));
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: firstError(parsed.error).fieldErrors };
  const d = parsed.data;
  if (d.startsAt && d.endsAt && d.endsAt < d.startsAt) return { error: "Please fix the highlighted fields.", fieldErrors: { endsAt: "End date is before the start date" } };

  const prisma = await db();
  const existing = id ? await prisma.ad.findUnique({ where: { id } }) : null;
  if (id && !existing) return { error: "Ad not found (it may have been deleted)." };
  if (d.carId && !(await prisma.car.findUnique({ where: { id: d.carId }, select: { id: true } }))) d.carId = null;

  const removeImage = form.get("removeImage") === "1";
  let image = removeImage ? null : existing?.image ?? null;
  let uploaded: string | null = null;
  // Ad image: extract pre-processed variants from client
  const adVariants = new Map<ImageWidth, ArrayBuffer>();
  for (const size of IMAGE_WIDTHS) {
    const f = form.get(`ad_variant_${size}`);
    if (f instanceof File && f.size > 0) adVariants.set(size, await f.arrayBuffer());
  }
  if (adVariants.size === IMAGE_WIDTHS.length) {
    try {
      uploaded = (await processUpload(adVariants)).file;
      image = uploaded;
    } catch (err) {
      return { error: err instanceof Error ? err.message : "Image upload failed." };
    }
  }
  if (!image && !d.carId) {
    if (uploaded) await deleteImageFiles(uploaded);
    return { error: "Please fix the highlighted fields.", fieldErrors: { image: "Upload a banner image or choose a car to promote" } };
  }

  const data = { ...d, image };
  let ad;
  try {
    ad = id
      ? await prisma.ad.update({ where: { id }, data })
      : await prisma.ad.create({ data: { ...data, position: await prisma.ad.count({ where: { placement: d.placement } }) } });
  } catch (err) {
    console.error(err);
    if (uploaded) await deleteImageFiles(uploaded);
    return { error: "Could not save the ad. Please try again." };
  }
  if (existing?.image && existing.image !== image) await deleteImageFiles(existing.image);
  revalidateTag("ads");
  await audit(user, id ? "ad.update" : "ad.create", `${ad.title} (${ad.id})`);
  return { ok: true, id: ad.id, message: id ? "Ad updated — changes are live." : "Ad created." };
}

export async function toggleAd(id: string) {
  const user = await assertUser();
  const prisma = await db();
  const ad = await prisma.ad.findUniqueOrThrow({ where: { id }, select: { active: true } });
  await prisma.ad.update({ where: { id }, data: { active: !ad.active } });
  revalidateTag("ads");
  await audit(user, "ad.toggle", id);
}

/** Swaps the ad with its neighbour in the same placement. */
export async function moveAd(id: string, dir: -1 | 1) {
  const user = await assertUser();
  const prisma = await db();
  const ad = await prisma.ad.findUniqueOrThrow({ where: { id } });
  const list = await prisma.ad.findMany({ where: { placement: ad.placement }, orderBy: [{ position: "asc" }, { createdAt: "desc" }], select: { id: true } });
  const i = list.findIndex((a) => a.id === id);
  const j = i + dir;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await prisma.$transaction(list.map((a, pos) => prisma.ad.update({ where: { id: a.id }, data: { position: pos } })));
  revalidateTag("ads");
  await audit(user, "ad.move", id);
}

export async function deleteAd(id: string) {
  const user = await assertUser();
  const prisma = await db();
  const ad = await prisma.ad.findUnique({ where: { id } });
  if (!ad) return;
  await prisma.ad.delete({ where: { id } });
  if (ad.image) await deleteImageFiles(ad.image);
  revalidateTag("ads");
  await audit(user, "ad.delete", ad.title);
}
