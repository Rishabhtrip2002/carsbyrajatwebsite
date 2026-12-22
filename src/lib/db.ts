import { PrismaClient } from "@prisma/client";

const g = globalThis as unknown as { _prisma?: PrismaClient };

export async function db(): Promise<PrismaClient> {
  if (g._prisma) return g._prisma;

  let client: PrismaClient;
  if (process.env.DATABASE_URL) {
    client = new PrismaClient();
  } else {
    const { PrismaD1 } = await import("@prisma/adapter-d1");
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const { env } = await getCloudflareContext({ async: true }) as { env: { DB: unknown } };
    client = new PrismaClient({ adapter: new PrismaD1(env.DB as ConstructorParameters<typeof PrismaD1>[0]) });
  }

  if (process.env.NODE_ENV !== "production") g._prisma = client;
  return client;
}
