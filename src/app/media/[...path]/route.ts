const IMMUTABLE = "public, max-age=31536000, immutable";

export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await params;
  const name = parts.join("/");
  if (parts.length !== 1 || !/^[a-z0-9-]+-(480|800|1200|1600)\.webp$/.test(name)) {
    return new Response("Not found", { status: 404 });
  }

  const publicUrl = process.env.B2_PUBLIC_URL?.replace(/\/$/, "");
  if (publicUrl) {
    return new Response(null, {
      status: 302,
      headers: { Location: `${publicUrl}/${name}`, "Cache-Control": IMMUTABLE },
    });
  }

  return new Response("Image storage not configured", { status: 404 });
}
