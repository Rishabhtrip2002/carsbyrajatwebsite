import "server-only";
import { headers } from "next/headers";
import { sha256hex } from "./crypto";
import { SITE_URL } from "./site";

export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "unknown").trim();
}

export async function hashIp(ip: string) {
  return (await sha256hex(ip + (process.env.AUTH_SECRET || ""))).slice(0, 32);
}

export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  try {
    return new URL(origin).host === host || origin === SITE_URL;
  } catch {
    return false;
  }
}
