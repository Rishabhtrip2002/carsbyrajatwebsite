import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp, hashIp, sameOrigin } from "@/lib/request";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response(null, { status: 403 });
  const ip = hashIp(await clientIp());
  if (!rateLimit(`logerr:${ip}`, 10, 10 * 60 * 1000).ok) return new Response(null, { status: 429 });
  const len = Number(req.headers.get("content-length") || 0);
  if (len > 8000) return new Response(null, { status: 413 });
  try {
    const body = (await req.json()) as { message?: unknown; stack?: unknown; path?: unknown };
    const str = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : undefined);
    const message = str(body.message, 500);
    if (!message) return new Response(null, { status: 400 });
    const prisma = await db();
    await prisma.errorLog.create({ data: { source: "client", message, stack: str(body.stack, 3000), path: str(body.path, 200) } });
  } catch {
    return new Response(null, { status: 400 });
  }
  return new Response(null, { status: 204 });
}
