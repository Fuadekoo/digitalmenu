import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import prisma from "./db";
import { burnPasswordCheck, hashPassword, needsRehash, verifyPassword } from "./password";
import { AUTH_COOKIE, tokenFromHeaders, verifyToken, type AuthUser } from "./jwt";
import { ALL_PERMISSIONS, ROLE, type Permission } from "./permissions";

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

export interface StaffContext {
  id: string;
  name: string;
  phone: string;
  role: { id: string; name: string; label: string };
  permissions: Permission[];
}

/**
 * Load a staff member with their role's permissions from the database, so
 * role/permission changes and deactivation take effect immediately.
 * Returns null for unknown or inactive accounts.
 */
export async function loadStaff(userId: string): Promise<StaffContext | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      username: true,
      phone: true,
      isActive: true,
      role: {
        select: {
          id: true,
          name: true,
          label: true,
          permissions: { select: { permission: { select: { key: true } } } },
        },
      },
    },
  });
  if (!user?.isActive) return null;

  // The admin role always has everything, so admins can never lock themselves out.
  const keys =
    user.role.name === ROLE.ADMIN
      ? ALL_PERMISSIONS
      : user.role.permissions
          .map((p) => p.permission.key)
          .filter((k): k is Permission => (ALL_PERMISSIONS as string[]).includes(k));

  return {
    id: user.id,
    name: user.username,
    phone: user.phone,
    role: { id: user.role.id, name: user.role.name, label: user.role.label },
    permissions: keys,
  };
}

/** The signed-in staff member for this request (deduplicated per request). */
export const currentStaff = cache(async (): Promise<StaffContext | null> => {
  const session = await auth();
  return session ? loadStaff(session.user.id) : null;
});

/** Verify credentials. Returns the user or null; never says which part was wrong. */
export async function verifyCredentials(phone: string, password: string): Promise<AuthUser | null> {
  const user = await prisma.user.findUnique({
    where: { phone },
    select: { id: true, username: true, password: true, isActive: true, role: { select: { name: true } } },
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
  return { id: user.id, role: user.role.name, name: user.username };
}
