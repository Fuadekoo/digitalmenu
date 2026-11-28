import "server-only";
import prisma from "@/lib/db";
import { forbidden } from "@/lib/api/http";
import { ORDER_STATUS } from "@/lib/constants";

/** True when the passcode is the organization's QR passcode and the table exists. */
export async function hasCustomerAccess(passcode: string, tableId: string) {
  if (!passcode || !tableId) return false;
  const [org, table] = await Promise.all([
    prisma.organization.findUnique({ where: { clientPassCode: passcode }, select: { id: true } }),
    prisma.table.findUnique({ where: { id: tableId }, select: { id: true } }),
  ]);
  return Boolean(org && table);
}

export async function assertCustomerAccess(passcode: string, tableId: string) {
  if (!(await hasCustomerAccess(passcode, tableId))) {
    throw forbidden("This table link is invalid. Please scan the QR code on your table again.");
  }
}

export async function getTableInfo(tableId: string) {
  return prisma.table.findUnique({
    where: { id: tableId },
    select: { id: true, name: true, tNumber: true, roomNumber: true },
  });
}

type ScanResult =
  | { ok: true; redirectUrl: string }
  | { ok: false; message: string };

/**
 * Validate a scanned QR code URL ({domain}/{lang}/{passcode}/{tableId}) and
 * decide whether this guest may move to that table.
 */
export async function resolveScan(rawUrl: string, guestId: string | null, requestHost: string): Promise<ScanResult> {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    return { ok: false, message: "This QR code is not a menu link." };
  }

  const allowedHosts = new Set(
    [process.env.DOMAIN_NAME, requestHost]
      .filter(Boolean)
      .map((h) => h!.replace(/^https?:\/\//, "").replace(/\/+$/, "").toLowerCase())
  );
  if (!allowedHosts.has(url.host.toLowerCase())) {
    return { ok: false, message: "This QR code belongs to a different website." };
  }

  const [lang, passcode, tableId] = url.pathname.split("/").filter(Boolean);
  if (!lang || !passcode || !tableId || !(await hasCustomerAccess(passcode, tableId))) {
    return { ok: false, message: "This table QR code is invalid or no longer active." };
  }

  if (guestId) {
    const pending = await prisma.order.findFirst({
      where: { guestId, status: ORDER_STATUS.PENDING, tableId: { not: tableId } },
      select: { table: { select: { name: true } } },
    });
    if (pending) {
      return {
        ok: false,
        message: `You have a pending order at ${pending.table?.name ?? "another table"}. Please wait until it is confirmed before moving.`,
      };
    }
  }

  return { ok: true, redirectUrl: `/${lang}/${passcode}/${tableId}/home` };
}
