import { revalidatePath, revalidateTag } from "next/cache";
import { hmacSha256hex, timingSafeEqual } from "@/lib/crypto";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const secret = process.env.AUTH_SECRET;
  const given = req.headers.get("x-revalidate-token") || "";
  if (!secret || secret.length < 32) return new Response("Not found", { status: 404 });
  const expected = await hmacSha256hex(secret, "cbr-startup-revalidate");
  if (!timingSafeEqual(given, expected)) {
    return new Response("Not found", { status: 404 });
  }
  for (const tag of ["cars", "settings", "ads"]) revalidateTag(tag);
  revalidatePath("/", "layout");
  revalidatePath("/sitemap.xml");
  return Response.json({ ok: true });
}
