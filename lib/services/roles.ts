import "server-only";
import prisma from "@/lib/db";
import { badRequest, conflict, notFound } from "@/lib/api/http";
import { ALL_PERMISSIONS, ROLE } from "@/lib/permissions";
import type { RoleInput } from "@/lib/zodSchema";

export async function listRoles() {
  const roles = await prisma.role.findMany({
    orderBy: [{ isSystem: "desc" }, { createdAt: "asc" }],
    include: {
      permissions: { select: { permission: { select: { key: true } } } },
      _count: { select: { users: true } },
    },
  });
  return roles.map(({ permissions, ...r }) => ({ ...r, permissions: permissions.map((p) => p.permission.key) }));
}

export function listPermissions() {
  return prisma.permission.findMany({ orderBy: [{ group: "asc" }, { key: "asc" }] });
}

async function permissionIds(keys: string[]) {
  const unknown = keys.filter((k) => !(ALL_PERMISSIONS as string[]).includes(k));
  if (unknown.length) throw badRequest(`Unknown permission: ${unknown.join(", ")}`);
  const rows = await prisma.permission.findMany({ where: { key: { in: keys } }, select: { id: true } });
  return rows.map((r) => r.id);
}

function slugify(label: string) {
  return (
    label
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 40) || "role"
  );
}

export async function createRole(input: RoleInput) {
  let name = slugify(input.label);
  if (await prisma.role.findUnique({ where: { name } })) name = `${name}_${Date.now().toString(36)}`;
  const ids = await permissionIds(input.permissions);
  return prisma.role.create({
    data: {
      name,
      label: input.label,
      description: input.description,
      permissions: { create: ids.map((permissionId) => ({ permissionId })) },
    },
  });
}

export async function updateRole(id: string, input: RoleInput) {
  const role = await prisma.role.findUnique({ where: { id } });
  if (!role) throw notFound("Role not found");
  const ids = role.name === ROLE.ADMIN ? await permissionIds(ALL_PERMISSIONS) : await permissionIds(input.permissions);

  return prisma.$transaction(async (tx) => {
    await tx.rolePermission.deleteMany({ where: { roleId: id } });
    await tx.rolePermission.createMany({ data: ids.map((permissionId) => ({ roleId: id, permissionId })) });
    return tx.role.update({
      where: { id },
      // Built-in roles keep their label so the app's wording stays consistent.
      data: { description: input.description ?? null, ...(!role.isSystem && { label: input.label }) },
    });
  });
}

export async function deleteRole(id: string) {
  const role = await prisma.role.findUnique({ where: { id }, include: { _count: { select: { users: true } } } });
  if (!role) throw notFound("Role not found");
  if (role.isSystem) throw badRequest("Built-in roles can't be deleted");
  if (role._count.users > 0) {
    throw conflict(`${role._count.users} staff member(s) still have this role. Assign them another role first.`);
  }
  await prisma.role.delete({ where: { id } });
}
