import "server-only";
import type { Prisma } from "@/prisma/generated/client";
import prisma from "@/lib/db";
import { badRequest, conflict, notFound } from "@/lib/api/http";
import { DEFAULT_LANG } from "@/lib/constants";
import type { ListQuery, TableInput } from "@/lib/zodSchema";
import { getOrganization } from "./organization";
import { paginate, skipTake } from "./pagination";

export async function listTables({ page, pageSize, search }: ListQuery) {
  const asNumber = Number(search);
  const where: Prisma.tableWhereInput = search
    ? {
        OR: [
          { name: { contains: search } },
          { roomNumber: { contains: search } },
          { waiter: { username: { contains: search } } },
          ...(Number.isInteger(asNumber) ? [{ tNumber: asNumber }] : []),
        ],
      }
    : {};
  const [items, total] = await prisma.$transaction([
    prisma.table.findMany({
      where,
      include: { waiter: { select: { id: true, username: true } } },
      orderBy: { tNumber: "asc" },
      ...skipTake(page, pageSize),
    }),
    prisma.table.count({ where }),
  ]);
  return paginate(items, total, page, pageSize);
}

/** Tables a staff member may take orders for: their own, or all of them. */
export function tableOptions(userId: string, all: boolean) {
  return prisma.table.findMany({
    where: all ? {} : { waiterId: userId },
    select: { id: true, name: true, tNumber: true, roomNumber: true },
    orderBy: { tNumber: "asc" },
  });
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

async function assertWaiter(waiterId: string | null) {
  if (!waiterId) return;
  const user = await prisma.user.findUnique({ where: { id: waiterId }, select: { isActive: true } });
  if (!user) throw badRequest("The selected waiter doesn't exist");
  if (!user.isActive) throw badRequest("The selected waiter's account is inactive");
}

export async function createTable(input: TableInput) {
  await assertTableIsUnique(input);
  await assertWaiter(input.waiterId);
  return prisma.table.create({ data: input });
}

export async function updateTable(id: string, input: TableInput) {
  await assertTableIsUnique(input, id);
  await assertWaiter(input.waiterId);
  return prisma.table.update({ where: { id }, data: input });
}

export async function deleteTable(id: string) {
  return prisma.table.delete({ where: { id } });
}

/** The URL encoded into a table's QR code: {domain}/{lang}/{passcode}/{tableId} */
export async function getTableQrUrl(id: string, fallbackOrigin: string) {
  const [table, org] = await Promise.all([
    prisma.table.findUnique({ where: { id }, select: { id: true } }),
    getOrganization(),
  ]);
  if (!table) throw notFound("Table not found");

  const domain = (process.env.DOMAIN_NAME || fallbackOrigin).replace(/\/+$/, "");
  const origin = /^https?:\/\//.test(domain) ? domain : `https://${domain}`;
  return `${origin}/${DEFAULT_LANG}/${org.clientPassCode}/${table.id}`;
}
