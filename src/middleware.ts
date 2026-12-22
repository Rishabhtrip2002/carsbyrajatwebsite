import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

const SESSION_COOKIE = "cbr_session";

/** Preview before go-live: PREVIEW_TUNNEL=1 serves the site on a Cloudflare Quick Tunnel link
 *  (random https://….trycloudflare.com), which changes on every tunnel restart. */
function isPreviewHost(host: string) {
  return process.env.PREVIEW_TUNNEL === "1" && /^[a-z0-9-]+\.trycloudflare\.com$/i.test(host);
}

/** Public host for redirects. Behind Nginx, req.nextUrl holds Next's internal address (localhost:3000),
 *  so use the host the visitor asked for, but only if it is the site's own domain (± www) or the preview link. */
function publicHost(req: NextRequest, siteUrl: string) {
  const asked = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "").split(",")[0].trim();
  if (isPreviewHost(asked)) return asked;
  if (!siteUrl) return asked || req.nextUrl.host;
  const site = new URL(siteUrl).host;
  const bare = (h: string) => h.toLowerCase().replace(/^www\./, "").replace(/:\d+$/, "");
  return asked && bare(asked) === bare(site) ? asked : site;
}

/** Same-site redirect on the public domain (middleware needs an absolute URL). */
function redirectPublic(req: NextRequest, path: string, status = 307) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "";
  const fwd = req.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  const host = publicHost(req, siteUrl);
  // The preview link is https-only; don't depend on the tunnel sending X-Forwarded-Proto.
  const proto = isPreviewHost(host) ? "https" : fwd === "https" || fwd === "http" ? fwd : req.nextUrl.protocol.replace(":", "");
  return NextResponse.redirect(`${proto}://${host}${path}`, status);
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // 1) Force HTTPS when the public site URL is https (behind Nginx/Cloudflare which set x-forwarded-proto)
  const host = req.headers.get("host") || "";
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "";
  if (
    siteUrl.startsWith("https://") &&
    req.headers.get("x-forwarded-proto") === "http" &&
    !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) &&
    !isPreviewHost(host) // the tunnel link is always https at Cloudflare; checking here could loop
  ) {
    const httpsHost = publicHost(req, siteUrl).replace(/:\d+$/, "");
    return NextResponse.redirect(`https://${httpsHost}${pathname}${req.nextUrl.search}`, 308);
  }

  // 2) Fast edge guard for admin pages (full DB check happens again on the server)
  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    const token = req.cookies.get(SESSION_COOKIE)?.value;
    let ok = false;
    if (token && process.env.AUTH_SECRET) {
      try {
        await jwtVerify(token, new TextEncoder().encode(process.env.AUTH_SECRET), { algorithms: ["HS256"] });
        ok = true;
      } catch {}
    }
    if (!ok) return redirectPublic(req, "/admin/login");
  }

  const res = NextResponse.next();
  if (pathname.startsWith("/admin")) {
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    res.headers.set("Cache-Control", "no-store");
  } else if (isPreviewHost(req.headers.get("host") || "")) {
    // Keep the temporary preview link out of Google before the real domain goes live.
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|images/|media/|favicon.ico|icon.png|apple-icon.png).*)"],
};
