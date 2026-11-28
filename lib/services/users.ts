import "server-only";
import type { Prisma } from "@/prisma/generated/client";
import prisma from "@/lib/db";
import { badRequest, conflict, notFound } from "@/lib/api/http";
import { ROLE } from "@/lib/permissions";
import type { ListQuery, UserCreateInput, UserUpdateInput } from "@/lib/zodSchema";
import { paginate, skipTake } from "./pagination";

/** Never send password hashes to the client. */
const userSelect = {
  id: true,
  username: true,
  phone: true,
  isActive: true,
  createdAt: true,
  password: true,
  role: { select: { id: true, name: true, label: true } },
  _count: { select: { tables: true } },
} satisfies Prisma.userSelect;

type Row = Prisma.userGetPayload<{ select: typeof userSelect }>;
const toPublic = ({ password, ...u }: Row) => ({ ...u, hasPassword: password !== "" });

export async function listUsers({ page, pageSize, search, roleId }: ListQuery & { roleId?: string }) {
  const where: Prisma.userWhereInput = {
    ...(roleId && { roleId }),
    ...(search && { OR: [{ username: { contains: search } }, { phone: { contains: search } }] }),
  };
  const [items, total] = await prisma.$transaction([
    prisma.user.findMany({ where, select: userSelect, orderBy: { createdAt: "desc" }, ...skipTake(page, pageSize) }),
    prisma.user.count({ where }),
  ]);
  return paginate(items.map(toPublic), total, page, pageSize);
}

/** Active staff that can be assigned to tables (waiters first). */
export async function waiterOptions() {
  const users = await prisma.user.findMany({
    where: { isActive: true },
    select: { id: true, username: true, role: { select: { name: true, label: true } } },
    orderBy: { username: "asc" },
  });
  return users.sort((a, b) => Number(b.role.name === ROLE.WAITER) - Number(a.role.name === ROLE.WAITER));
}

async function assertRole(roleId: string) {
  const role = await prisma.role.findUnique({ where: { id: roleId }, select: { id: true } });
  if (!role) throw badRequest("The selected role doesn't exist");
}

async function activeAdminCount(excludeUserId?: string) {
  return prisma.user.count({
    where: { isActive: true, role: { name: ROLE.ADMIN }, ...(excludeUserId && { id: { not: excludeUserId } }) },
  });
}

export async function createUser(input: UserCreateInput) {
  await assertRole(input.roleId);
  // The password is hashed by the Prisma extension in lib/db.ts.
  const user = await prisma.user.create({ data: input, select: userSelect });
  return toPublic(user);
}

export async function updateUser(id: string, input: UserUpdateInput, actorId: string) {
  const existing = await prisma.user.findUnique({ where: { id }, select: { role: { select: { name: true } } } });
  if (!existing) throw notFound("User not found");
  await assertRole(input.roleId);

  const newRole = await prisma.role.findUniqueOrThrow({ where: { id: input.roleId }, select: { name: true } });
  const losesAdmin = existing.role.name === ROLE.ADMIN && (newRole.name !== ROLE.ADMIN || !input.isActive);
  if (losesAdmin && (await activeAdminCount(id)) === 0) {
    throw conflict("There must always be at least one active administrator");
  }
  if (id === actorId && !input.isActive) throw badRequest("You can't deactivate your own account");

  const { password, ...rest } = input;
  const user = await prisma.user.update({
    where: { id },
    data: { ...rest, ...(password && { password }) },
    select: userSelect,
  });
  return toPublic(user);
}

export async function deleteUser(id: string, actorId: string) {
  if (id === actorId) throw badRequest("You can't delete your own account");
  const user = await prisma.user.findUnique({ where: { id }, select: { role: { select: { name: true } } } });
  if (!user) throw notFound("User not found");
  if (user.role.name === ROLE.ADMIN && (await activeAdminCount(id)) === 0) {
    throw conflict("There must always be at least one active administrator");
  }
  // Tables, orders and payments keep working: their references are set to null.
  await prisma.user.delete({ where: { id } });
}
