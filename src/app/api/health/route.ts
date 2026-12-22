import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Liveness + database check for the Docker HEALTHCHECK and uptime monitors. */
export async function GET() {
  try {
    const prisma = await db();
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
