/**
 * Make the permission table and the built-in roles match lib/permissions.ts.
 * Idempotent; run by the seed. Plain module (no "server-only") so scripts can use it.
 *
 * Built-in roles receive their default permissions only when first created —
 * admins may change them afterwards — except "admin", which always gets everything.
 */
import prisma from "@/lib/db";
import { ALL_PERMISSIONS, PERMISSIONS, ROLE, SYSTEM_ROLES } from "@/lib/permissions";

export async function syncRbac() {
  for (const [key, meta] of Object.entries(PERMISSIONS)) {
    await prisma.permission.upsert({
      where: { key },
      update: { label: meta.label, group: meta.group },
      create: { id: `perm_${key.replace(/\./g, "_")}`, key, label: meta.label, group: meta.group },
    });
  }
  // Permissions removed from the code are removed from the database.
  await prisma.permission.deleteMany({ where: { key: { notIn: ALL_PERMISSIONS } } });

  const permissions = await prisma.permission.findMany({ select: { id: true, key: true } });
  const idOf = new Map(permissions.map((p) => [p.key, p.id]));

  for (const r of SYSTEM_ROLES) {
    const existing = await prisma.role.findUnique({ where: { name: r.name } });
    const role =
      existing ??
      (await prisma.role.create({
        data: {
          id: `role_${r.name}`,
          name: r.name,
          label: r.label,
          description: r.description,
          isSystem: true,
          permissions: { create: r.permissions.map((k) => ({ permissionId: idOf.get(k)! })) },
        },
      }));
    if (existing && !existing.isSystem) {
      await prisma.role.update({ where: { id: role.id }, data: { isSystem: true } });
    }
    if (r.name === ROLE.ADMIN) {
      await prisma.rolePermission.createMany({
        data: permissions.map((p) => ({ roleId: role.id, permissionId: p.id })),
        skipDuplicates: true,
      });
    }
  }
}
