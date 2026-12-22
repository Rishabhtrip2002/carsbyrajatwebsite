/* ───────────── Car photo URLs ─────────────
   Uploads are stored as WebP variants named `<base>-<width>.webp`.
   Current uploads (base starts with "v2-") have 4 widths; older uploads only 480 + 1200. */
export const IMAGE_WIDTHS = [480, 800, 1200, 1600] as const;
export const LEGACY_IMAGE_WIDTHS = [480, 1200] as const;
export type ImageWidth = (typeof IMAGE_WIDTHS)[number];
export const IMAGE_VERSION_PREFIX = "v2-";

/** Widths that actually exist for this stored photo. */
export const imageWidths = (file: string): readonly ImageWidth[] =>
  file.startsWith(IMAGE_VERSION_PREFIX) ? IMAGE_WIDTHS : LEGACY_IMAGE_WIDTHS;

/** URL of one variant; falls back to the nearest larger width an older upload has. */
export function imageUrl(file: string, size: ImageWidth = 1200) {
  const widths = imageWidths(file);
  const w = widths.find((x) => x >= size) ?? widths[widths.length - 1];
  return `/media/${file}-${w}.webp`;
}

/** `srcset` listing every stored width, so the browser downloads only the size the screen needs. */
export const imageSrcSet = (file: string) =>
  imageWidths(file).map((w) => `/media/${file}-${w}.webp ${w}w`).join(", ");

export function formatPrice(inr: number) {
  if (inr >= 10000000) return `₹${trim(inr / 10000000)} Cr`;
  if (inr >= 100000) return `₹${trim(inr / 100000)} Lakh`;
  return `₹${inr.toLocaleString("en-IN")}`;
}
function trim(n: number) {
  return n.toFixed(2).replace(/\.?0+$/, "");
}
/** Card price: "₹7.14 lakh", "₹1.25 Cr". */
export function priceLakh(inr: number) {
  if (inr >= 10000000) return `₹${trim(inr / 10000000)} Cr`;
  if (inr >= 100000) return `₹${(inr / 100000).toFixed(2)} lakh`;
  return `₹${inr.toLocaleString("en-IN")}`;
}
/** Struck-through "was" price: "₹7.90L". */
export function priceShort(inr: number) {
  if (inr >= 10000000) return `₹${(inr / 10000000).toFixed(2)}Cr`;
  return `₹${(inr / 100000).toFixed(2)}L`;
}
export const formatKm = (km: number) => `${km.toLocaleString("en-IN")} km`;
export const ownerLabel = (n: number) =>
  n === 1 ? "1st Owner" : n === 2 ? "2nd Owner" : n === 3 ? "3rd Owner" : `${n}th Owner`;

/** Monthly EMI. Defaults: 9.5% p.a., 60 months, 80% financed. */
export function emi(price: number, annualRate = 9.5, months = 60, ltv = 0.8) {
  const p = price * ltv;
  const r = annualRate / 12 / 100;
  if (r === 0) return Math.round(p / months);
  return Math.round((p * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1));
}

/** "500000-1000000" → "₹5L – ₹10L"; max 0 means no upper bound. */
export function budgetLabel(value: string) {
  const m = /^(\d+)-(\d+)$/.exec(value);
  if (!m) return value;
  const short = (n: number) => (n >= 10000000 ? `₹${trim(n / 10000000)}Cr` : `₹${trim(n / 100000)}L`);
  const [min, max] = [Number(m[1]), Number(m[2])];
  if (max === 0) return `${short(min)}+`;
  if (min === 0) return `Under ${short(max)}`;
  return `${short(min)} – ${short(max)}`;
}

export function carTitle(c: { year: number; brand: string; model: string; variant?: string | null }) {
  return `${c.year} ${c.brand} ${c.model}${c.variant ? " " + c.variant : ""}`;
}

export function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function timeAgo(d: Date) {
  const s = Math.floor((Date.now() - d.getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
