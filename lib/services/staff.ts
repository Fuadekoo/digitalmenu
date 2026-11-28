import "server-only";
import type { Prisma } from "@/lib/generated/prisma/client";
import prisma from "@/lib/db";
import { conflict, notFound } from "@/lib/api/http";
import { DEFAULT_LANG } from "@/lib/constants";
import type { ListQuery, TableInput, WaiterInput } from "@/lib/zodSchema";
import { paginate, skipTake } from "./pagination";

// =====================================================================
// Tables
// =====================================================================

export async function listTables({ page, pageSize, search }: ListQuery) {
  const asNumber = Number(search);
  const where: Prisma.tableWhereInput = search
    ? {
        OR: [
          { name: { contains: search } },
          { roomNumber: { contains: search } },
          ...(Number.isInteger(asNumber) ? [{ tNumber: asNumber }] : []),
        ],
      }
    : {};
  const [items, total] = await prisma.$transaction([
    prisma.table.findMany({
      where,
      include: { waiter: { select: { id: true, name: true } } },
      orderBy: { tNumber: "asc" },
      ...skipTake(page, pageSize),
    }),
    prisma.table.count({ where }),
  ]);
  return paginate(items, total, page, pageSize);
}

async function assertTableIsUnique(input: TableInput, excludeId?: string) {
  const clash = await prisma.table.findFirst({
    where: {
      ...(excludeId && { id: { not: excludeId } }),
      OR: [{ name: input.name }, { tNumber: input.tNumber }],
    },
    select: { name: true, tNumber: true },
  });
  if (clash) {
    throw conflict(
      clash.tNumber === input.tNumber
        ? `Table number ${input.tNumber} is already used`
        : `A table named "${input.name}" already exists`
    );
  }
}

export async function createTable(input: TableInput) {
  await assertTableIsUnique(input);
  return prisma.table.create({ data: input });
}

export async function updateTable(id: string, input: TableInput) {
  await assertTableIsUnique(input, id);
  return prisma.table.update({ where: { id }, data: input });
}

export async function deleteTable(id: string) {
  return prisma.table.delete({ where: { id } });
}

/** The URL encoded into a table's QR code: {domain}/{lang}/{passcode}/{tableId} */
export async function getTableQrUrl(id: string, fallbackOrigin: string) {
  const [table, admin] = await Promise.all([
    prisma.table.findUnique({ where: { id }, select: { id: true } }),
    prisma.user.findFirst({
      where: { role: "admin", clientPassCode: { not: null } },
      select: { clientPassCode: true },
    }),
  ]);
  if (!table) throw notFound("Table not found");
  if (!admin?.clientPassCode)
    throw conflict("No customer passcode is configured for the admin account");

  const domain = (process.env.DOMAIN_NAME || fallbackOrigin).replace(/\/+$/, "");
  const origin = /^https?:\/\//.test(domain) ? domain : `https://${domain}`;
  return `${origin}/${DEFAULT_LANG}/${admin.clientPassCode}/${table.id}`;
}

// =====================================================================
// Waiters
// =====================================================================

export async function listWaiters({ page, pageSize, search }: ListQuery) {
  const where: Prisma.waitersWhereInput = search
    ? { OR: [{ name: { contains: search } }, { phone: { contains: search } }] }
    : {};
  const [items, total] = await prisma.$transaction([
    prisma.waiters.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { table: true } } },
      ...skipTake(page, pageSize),
    }),
    prisma.waiters.count({ where }),
  ]);
  return paginate(items, total, page, pageSize);
}

export function waiterOptions() {
  return prisma.waiters.findMany({
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
}

export function createWaiter(input: WaiterInput) {
  return prisma.waiters.create({ data: input });
}

export function updateWaiter(id: string, input: WaiterInput) {
  return prisma.waiters.update({ where: { id }, data: input });
}

export async function deleteWaiter(id: string) {
  // Unassign the waiter from their tables first so the delete never fails on a FK.
  return prisma.$transaction(async (tx) => {
    await tx.table.updateMany({ where: { waiterId: id }, data: { waiterId: null } });
    return tx.waiters.delete({ where: { id } });
  });
}
