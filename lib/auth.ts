import "server-only";
import { cookies, headers } from "next/headers";
import prisma from "./db";
import { burnPasswordCheck, hashPassword, needsRehash, verifyPassword } from "./password";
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

/** Verify credentials. Returns the user or null; never says which part was wrong. */
export async function verifyCredentials(phone: string, password: string): Promise<AuthUser | null> {
  const user = await prisma.user.findUnique({
    where: { phone },
    select: { id: true, role: true, username: true, password: true, isActive: true },
  });
  // Unknown phone: still spend the same time as a real check (no timing leak).
  if (!user) return burnPasswordCheck(password).then(() => null);

  const ok = await verifyPassword(password, user.password);
  if (!ok || !user.isActive) return null;

  // Transparently upgrade hashes made with an older/weaker bcrypt cost.
  if (needsRehash(user.password)) {
    await prisma.user
      .update({ where: { id: user.id }, data: { password: await hashPassword(password) } })
      .catch((e) => console.error("[auth] password rehash failed:", e));
  }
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
