/**
 * Redirect to a path on this site with a relative Location header.
 *
 * Behind Nginx, Next.js builds absolute URLs (req.url, req.nextUrl) from its own internal address
 * (http://localhost:3000), not from the public domain. An absolute same-site redirect would send
 * visitors to https://yourdomain.com:3000/…, which doesn't load. Browsers resolve a relative
 * Location against the address they are actually on, so this always lands on the right domain.
 * For route handlers only: middleware must return an absolute URL (see redirectPublic in middleware.ts).
 */
export function redirectLocal(path: string, status: 301 | 302 | 303 | 307 | 308 = 307) {
  const safe = path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\") ? path : "/";
  return new Response(null, { status, headers: { Location: safe } });
}
