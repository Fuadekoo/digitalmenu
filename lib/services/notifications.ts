import "server-only";
import prisma from "@/lib/db";
import { NOTIFICATION_TYPE } from "@/lib/constants";

type MarkRead = { ids: string[] } | { all: true };

// ---------- Admin ----------

export function listUserNotifications(userId: string) {
  return prisma.notification.findMany({
    where: { toUserId: userId },
    include: { fromTable: { select: { id: true, name: true, tNumber: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function markUserNotificationsRead(userId: string, input: MarkRead) {
  const { count } = await prisma.notification.updateMany({
    where: {
      toUserId: userId,
      isRead: false,
      ...("ids" in input && { id: { in: input.ids } }),
    },
    data: { isRead: true },
  });
  return { updated: count };
}

// ---------- Customer (per table) ----------

const CUSTOMER_TYPES = [
  NOTIFICATION_TYPE.ORDER_CONFIRMED,
  NOTIFICATION_TYPE.ORDER_REJECTED,
  NOTIFICATION_TYPE.PAYMENT_VERIFIED,
  NOTIFICATION_TYPE.PAYMENT_REJECTED,
];

export function listTableNotifications(tableId: string) {
  return prisma.notification.findMany({
    where: { toTableId: tableId, type: { in: CUSTOMER_TYPES } },
    select: { id: true, title: true, message: true, type: true, isRead: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
}

export async function markTableNotificationsRead(tableId: string, input: MarkRead) {
  const { count } = await prisma.notification.updateMany({
    where: {
      toTableId: tableId,
      isRead: false,
      ...("ids" in input && { id: { in: input.ids } }),
    },
    data: { isRead: true },
  });
  return { updated: count };
}
