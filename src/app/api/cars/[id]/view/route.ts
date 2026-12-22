import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp, hashIp, sameOrigin } from "@/lib/request";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return new Response(null, { status: 403 });
  const { id } = await params;
  if (!/^[a-z0-9]{10,40}$/i.test(id)) return new Response(null, { status: 400 });
  const ip = hashIp(await clientIp());
  if (!rateLimit(`view:${ip}:${id}`, 1, 60 * 60 * 1000).ok || !rateLimit(`views:${ip}`, 120, 60 * 60 * 1000).ok) {
    return new Response(null, { status: 204 });
  }
  const prisma = await db();
  await prisma.car.updateMany({ where: { id }, data: { views: { increment: 1 } } }).catch(() => {});
  return new Response(null, { status: 204 });
}
