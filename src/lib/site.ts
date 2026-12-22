import { unstable_cache } from "next/cache";
import { db } from "./db";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
export const SITE_NAME = "Cars By Rajat";
export const SITE_TAGLINE = "Trusted Pre-Owned Cars in Nagpur";

export type SiteSettings = {
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  mapUrl: string;
  instagram: string;
  instagramFollowers: string;
  hours: string;
};

export const DEFAULT_SETTINGS: SiteSettings = {
  phone: "+91 83780 70386",
  whatsapp: "918378070386",
  email: "",
  address: "Nagpur, Maharashtra",
  mapUrl: "https://www.google.com/maps/search/?api=1&query=Cars+By+Rajat+Nagpur",
  instagram: "https://www.instagram.com/carsbyrajat/",
  instagramFollowers: "102K+",
  hours: "",
};

export const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS) as (keyof SiteSettings)[];

export const getSettings = unstable_cache(
  async (): Promise<SiteSettings> => {
    try {
      const prisma = await db();
      const rows = await prisma.setting.findMany();
      const s = { ...DEFAULT_SETTINGS };
      for (const r of rows) if (r.key in s) (s as Record<string, string>)[r.key] = r.value;
      return s;
    } catch {
      return DEFAULT_SETTINGS;
    }
  },
  ["site-settings"],
  { tags: ["settings"], revalidate: 3600 }
);

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
export function waHref(number: string, text?: string) {
  const n = number.replace(/\D/g, "");
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
