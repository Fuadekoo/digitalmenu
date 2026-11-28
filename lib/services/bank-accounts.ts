import "server-only";
import prisma from "@/lib/db";
import { badRequest, conflict, notFound } from "@/lib/api/http";
import { removeImage, saveImage } from "@/lib/api/upload";
import type { BankAccountInput } from "@/lib/zodSchema";

const orderBy = [{ sortOrder: "asc" as const }, { createdAt: "asc" as const }];

/** All accounts for the admin screen, with how many payments used each. */
export function listBankAccounts() {
  return prisma.bankAccount.findMany({
    orderBy,
    include: { _count: { select: { payments: true } } },
  });
}

/** Active accounts shown to guests and staff when paying by transfer. */
export function listActiveBankAccounts() {
  return prisma.bankAccount.findMany({
    where: { isActive: true },
    orderBy,
    select: { id: true, type: true, bankName: true, accountName: true, accountNumber: true, logo: true, instructions: true },
  });
}

export async function createBankAccount(input: BankAccountInput, logo?: File) {
  const last = await prisma.bankAccount.findFirst({ orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
  const duplicate = await prisma.bankAccount.findFirst({
    where: { bankName: input.bankName, accountNumber: input.accountNumber },
    select: { id: true },
  });
  if (duplicate) throw conflict("This account is already listed");
  const logoName = logo ? await saveImage(logo) : undefined;
  return prisma.bankAccount.create({
    data: { ...input, logo: logoName, sortOrder: (last?.sortOrder ?? -1) + 1 },
  });
}

export async function updateBankAccount(id: string, input: BankAccountInput, logo?: File, removeLogo = false) {
  const existing = await prisma.bankAccount.findUnique({ where: { id } });
  if (!existing) throw notFound("Payment account not found");
  const duplicate = await prisma.bankAccount.findFirst({
    where: { id: { not: id }, bankName: input.bankName, accountNumber: input.accountNumber },
    select: { id: true },
  });
  if (duplicate) throw conflict("This account is already listed");

  const logoName = logo ? await saveImage(logo) : undefined;
  const updated = await prisma.bankAccount.update({
    where: { id },
    data: {
      ...input,
      instructions: input.instructions ?? null,
      ...(logoName ? { logo: logoName } : removeLogo ? { logo: null } : {}),
    },
  });
  if (logoName || removeLogo) await removeImage(existing.logo);
  return updated;
}

export async function deleteBankAccount(id: string) {
  const account = await prisma.bankAccount.findUnique({
    where: { id },
    include: { _count: { select: { payments: true } } },
  });
  if (!account) throw notFound("Payment account not found");
  if (account._count.payments > 0) {
    // Keep payment history intact: past receipts must still show where money went.
    throw conflict(
      `${account._count.payments} payment(s) were made to this account. Turn it off instead so guests no longer see it.`
    );
  }
  await prisma.bankAccount.delete({ where: { id } });
  await removeImage(account.logo);
}

/** Save a new display order (ids in the desired order). */
export async function reorderBankAccounts(ids: string[]) {
  const count = await prisma.bankAccount.count({ where: { id: { in: ids } } });
  if (count !== ids.length) throw badRequest("Unknown payment account in the list");
  await prisma.$transaction(ids.map((id, sortOrder) => prisma.bankAccount.update({ where: { id }, data: { sortOrder } })));
}

/** Validate the account chosen for a bank transfer. */
export async function resolveTransferAccount(bankAccountId: string | undefined, required: boolean) {
  if (!bankAccountId) {
    if (required && (await prisma.bankAccount.count({ where: { isActive: true } })) > 0) {
      throw badRequest("Choose which account the money was sent to");
    }
    return null;
  }
  const account = await prisma.bankAccount.findUnique({ where: { id: bankAccountId }, select: { id: true, isActive: true } });
  if (!account || !account.isActive) throw badRequest("The selected payment account is not available");
  return account.id;
}
