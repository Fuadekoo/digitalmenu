import "server-only";
import { cookies, headers } from "next/headers";
import bcryptjs from "bcryptjs";
import prisma from "./db";
import { AUTH_COOKIE, tokenFromHeaders, verifyToken, type AuthUser } from "./jwt";

/**
 * Current user from the request's JWT (Bearer header or httpOnly cookie).
 * Use in server components and route handlers. Returns null when signed out.
 */
export async function auth(): Promise<{ user: AuthUser } | null> {
  const [h, c] = await Promise.all([headers(), cookies()]);
  const token = tokenFromHeaders(h.get("authorization"), null) ?? c.get(AUTH_COOKIE)?.value;
  const user = await verifyToken(token);
  return user ? { user } : null;
}

// A precomputed hash so unknown phone numbers take as long as wrong passwords
// (avoids revealing which phone numbers exist through response timing).
const DUMMY_HASH = bcryptjs.hashSync("timing-safe-placeholder", 10);

/** Verify credentials. Returns the user or null; never says which part was wrong. */
export async function verifyCredentials(phone: string, password: string): Promise<AuthUser | null> {
  const user = await prisma.user.findUnique({
    where: { phone },
    select: { id: true, role: true, username: true, password: true, isActive: true },
  });
  const ok = await bcryptjs.compare(password, user?.password || DUMMY_HASH);
  if (!user || !ok || !user.isActive) return null;
  return { id: user.id, role: user.role, name: user.username };
}

/** Re-check the database so deactivated or deleted accounts lose access immediately. */
export async function isActiveAdmin(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, isActive: true },
  });
  return Boolean(user?.isActive && user.role === "admin");
}
