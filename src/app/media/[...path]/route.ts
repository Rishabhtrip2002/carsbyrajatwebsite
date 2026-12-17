import fs from "node:fs/promises";
import path from "node:path";
import { UPLOAD_DIR, cloudinaryUrl } from "@/lib/images";

export const runtime = "nodejs";

/** Serve local files when present (demo-media / legacy uploads);
 *  otherwise 302-redirect to Cloudinary or Backblaze B2 when configured. */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await params;
  const name = parts.join("/");
  if (parts.length !== 1 || !/^[a-z0-9-]+-(480|1200)\.webp$/.test(name)) {
    return new Response("Not found", { status: 404 });
  }

  try {
    const dir = name.startsWith("sample-") ? path.join(process.cwd(), "public", "demo-media") : UPLOAD_DIR;
    const buf = await fs.readFile(path.join(dir, name));
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {}

  const cloudRedirect = cloudinaryUrl(name);
  if (cloudRedirect) {
    return Response.redirect(cloudRedirect, 302);
  }

  const publicUrl = process.env.B2_PUBLIC_URL?.replace(/\/$/, "");
  if (publicUrl) {
    return Response.redirect(`${publicUrl}/${name}`, 302);
  }

  return new Response("Not found", { status: 404 });
}
