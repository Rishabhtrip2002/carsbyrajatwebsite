import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { prisma } from "./db";

export const SESSION_COOKIE = "cbr_session";
const MAX_AGE = 60 * 60 * 12; // 12 hours

/** True when AUTH_SECRET is set and long enough to sign sessions. */
export function authConfigured() {
  const s = process.env.AUTH_SECRET;
  return !!s && s.length >= 32;
}

function secret() {
  if (!authConfigured()) throw new Error("AUTH_SECRET missing or too short");
  return new TextEncoder().encode(process.env.AUTH_SECRET!);
}

export type Role = "ADMIN" | "EDITOR";
export type SessionUser = { id: string; name: string; email: string; role: Role };

export async function createSession(user: { id: string; tokenVersion: number }) {
  const token = await new SignJWT({ v: user.tokenVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** Verifies the JWT AND that the user still exists, is active and the token wasn't revoked. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (!payload.sub) return null;
    const u = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!u || !u.active || u.tokenVersion !== payload.v) return null;
    return { id: u.id, name: u.name, email: u.email, role: u.role as Role };
  } catch {
    return null;
  }
});

/** For pages: redirect to login / dashboard when not allowed. */
export async function requireUser(role?: Role) {
  const u = await getSessionUser();
  if (!u) redirect("/admin/login");
  if (role === "ADMIN" && u.role !== "ADMIN") redirect("/admin?denied=1");
  return u;
}

/** For server actions / API: throw so nothing is mutated. */
export async function assertUser(role?: Role) {
  const u = await getSessionUser();
  if (!u) throw new Error("UNAUTHORIZED");
  if (role === "ADMIN" && u.role !== "ADMIN") throw new Error("FORBIDDEN");
  return u;
}

export async function audit(user: SessionUser | null, action: string, target?: string) {
  try {
    await prisma.auditLog.create({ data: { userId: user?.id, userEmail: user?.email, action, target } });
  } catch {}
}
