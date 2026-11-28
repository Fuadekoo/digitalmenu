import "server-only";
import type { Prisma } from "@/prisma/generated/client";
import prisma from "@/lib/db";
import { badRequest, conflict, forbidden, notFound } from "@/lib/api/http";
import type { Staff } from "@/lib/api/guards";
import { emitToGuest, emitToStaff } from "@/lib/realtime";
import {
  NOTIFICATION_TYPE,
  ORDER_PAYMENT,
  ORDER_SOURCE,
  ORDER_STATUS,
  SocketEvents,
  type OrderStatus,
} from "@/lib/constants";
import { discountedPrice, shortCode } from "@/lib/utils";
import type { CreateOrderInput, ListQuery, StaffOrderInput } from "@/lib/zodSchema";
import { paginate, skipTake } from "./pagination";
import { pushToGuest, pushToStaff } from "./push";
import { assertCustomerAccess } from "./customer";

const orderSummarySelect = {
  id: true,
  orderCode: true,
  status: true,
  paymentStatus: true,
  source: true,
  totalPrice: true,
  clientName: true,
  phone: true,
  guestId: true,
  createdAt: true,
  updatedAt: true,
  table: {
    select: {
      id: true,
      name: true,
      tNumber: true,
      roomNumber: true,
      waiter: { select: { id: true, username: true } },
    },
  },
  takenBy: { select: { id: true, username: true } },
  _count: { select: { orderItems: true } },
} satisfies Prisma.orderSelect;

export const orderDetailInclude = {
  table: { select: { id: true, name: true, tNumber: true, roomNumber: true, waiterId: true } },
  takenBy: { select: { id: true, username: true } },
  orderItems: {
    include: { product: { select: { id: true, name: true, photo: true } } },
  },
  payments: {
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      method: true,
      amount: true,
      status: true,
      receiptPhoto: true,
      reference: true,
      note: true,
      createdAt: true,
      verifiedAt: true,
      bankAccount: { select: { id: true, type: true, bankName: true, accountNumber: true } },
      recordedBy: { select: { username: true } },
      verifiedBy: { select: { username: true } },
    },
  },
} satisfies Prisma.orderInclude;

// ---------------------------------------------------------------------
// Access scope
// ---------------------------------------------------------------------

/** Without "orders.view_all" a staff member only sees their own tables / orders. */
export function orderScope(staff: Staff): Prisma.orderWhereInput {
  if (staff.can("orders.view_all")) return {};
  return { OR: [{ table: { waiterId: staff.id } }, { takenById: staff.id }] };
}

export async function assertOrderAccess(staff: Staff, orderId: string) {
  const order = await prisma.order.findFirst({ where: { id: orderId, ...orderScope(staff) }, select: { id: true } });
  if (!order) {
    const exists = await prisma.order.findUnique({ where: { id: orderId }, select: { id: true } });
    throw exists ? forbidden("This order belongs to another waiter's table") : notFound("Order not found");
  }
}

/** Staff who should hear about activity on a table: its waiter + everyone who sees all orders. */
async function staffRecipients(tableId: string | null) {
  const [table, overseers] = await Promise.all([
    tableId ? prisma.table.findUnique({ where: { id: tableId }, select: { waiterId: true } }) : null,
    prisma.user.findMany({
      where: {
        isActive: true,
        OR: [
          { role: { name: "admin" } },
          { role: { permissions: { some: { permission: { key: "orders.view_all" } } } } },
        ],
      },
      select: { id: true },
    }),
  ]);
  return [...new Set([...overseers.map((u) => u.id), ...(table?.waiterId ? [table.waiterId] : [])])];
}

// ---------------------------------------------------------------------
// Staff
// ---------------------------------------------------------------------

export async function listOrders(
  staff: Staff,
  { page, pageSize, search, status, paymentStatus }: ListQuery & { status?: OrderStatus; paymentStatus?: string }
) {
  const where: Prisma.orderWhereInput = {
    AND: [
      orderScope(staff),
      {
        ...(status && { status }),
        ...(paymentStatus && { paymentStatus }),
        ...(search && {
          OR: [
            { orderCode: { contains: search } },
            { clientName: { contains: search } },
            { phone: { contains: search } },
            { table: { name: { contains: search } } },
            ...(Number.isInteger(Number(search)) ? [{ table: { tNumber: Number(search) } }] : []),
          ],
        }),
      },
    ],
  };
  const [items, total] = await prisma.$transaction([
    prisma.order.findMany({ where, select: orderSummarySelect, orderBy: { createdAt: "desc" }, ...skipTake(page, pageSize) }),
    prisma.order.count({ where }),
  ]);
  return paginate(items, total, page, pageSize);
}

export async function getOrder(staff: Staff, id: string) {
  await assertOrderAccess(staff, id);
  return prisma.order.findUniqueOrThrow({ where: { id }, include: orderDetailInclude });
}

async function changeStatus(
  staff: Staff,
  orderId: string,
  status: typeof ORDER_STATUS.CONFIRMED | typeof ORDER_STATUS.REJECTED
) {
  await assertOrderAccess(staff, orderId);
  const confirmed = status === ORDER_STATUS.CONFIRMED;

  const order = await prisma.$transaction(async (tx) => {
    // Only pending orders can change; this also guards against double clicks.
    const { count } = await tx.order.updateMany({
      where: { id: orderId, status: ORDER_STATUS.PENDING },
      data: { status },
    });
    if (count === 0) {
      const exists = await tx.order.findUnique({ where: { id: orderId }, select: { status: true } });
      if (!exists) throw notFound("Order not found");
      throw conflict(`This order is already ${exists.status.toLowerCase()}`);
    }

    const updated = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: orderDetailInclude });

    if (updated.tableId && updated.source === ORDER_SOURCE.QR) {
      await tx.notification.create({
        data: {
          title: confirmed ? "Order confirmed" : "Order rejected",
          message: confirmed
            ? `Your order ${shortCode(updated.orderCode)} has been confirmed and is being prepared.`
            : `Sorry, your order ${shortCode(updated.orderCode)} could not be accepted. Please ask a waiter for help.`,
          type: confirmed ? NOTIFICATION_TYPE.ORDER_CONFIRMED : NOTIFICATION_TYPE.ORDER_REJECTED,
          fromUserId: staff.id,
          toTableId: updated.tableId,
        },
      });
    }
    return updated;
  });

  const event = orderEvent(order);
  emitToGuest(order.guestId, SocketEvents.ORDER_UPDATED, event);
  emitToStaff(SocketEvents.ORDER_UPDATED, event);
  pushToGuest(order.guestId, {
    title: confirmed ? "Order confirmed" : "Order rejected",
    body: confirmed
      ? `Your order ${shortCode(order.orderCode)} is being prepared.`
      : `Your order ${shortCode(order.orderCode)} could not be accepted.`,
  });

  return order;
}

export const confirmOrder = (staff: Staff, orderId: string) => changeStatus(staff, orderId, ORDER_STATUS.CONFIRMED);
export const rejectOrder = (staff: Staff, orderId: string) => changeStatus(staff, orderId, ORDER_STATUS.REJECTED);

export function orderEvent(order: {
  id: string;
  orderCode: string;
  status: string;
  paymentStatus: string;
  table: { name: string } | null;
}) {
  return {
    id: order.id,
    orderCode: order.orderCode,
    status: order.status,
    paymentStatus: order.paymentStatus,
    tableName: order.table?.name ?? null,
  };
}

// ---------------------------------------------------------------------
// Pricing (shared by guest and staff orders)
// ---------------------------------------------------------------------

/** Prices always come from the database, never from the client; discounts applied here. */
async function priceItems(items: { productId: string; quantity: number }[]) {
  const quantities = new Map<string, number>();
  for (const item of items) {
    quantities.set(item.productId, Math.min((quantities.get(item.productId) ?? 0) + item.quantity, 99));
  }

  const products = await prisma.product.findMany({
    where: { id: { in: [...quantities.keys()] } },
    select: { id: true, name: true, price: true, discount: true, isAvailable: true },
  });

  const unavailable = [...quantities.keys()].filter((id) => !products.find((p) => p.id === id && p.isAvailable));
  if (unavailable.length) {
    const names = products.filter((p) => unavailable.includes(p.id)).map((p) => p.name);
    throw badRequest(
      names.length
        ? `No longer available: ${names.join(", ")}. Please update the order.`
        : "Some items are no longer available. Please update the order."
    );
  }

  const lines = products.map((p) => ({
    productId: p.id,
    quantity: quantities.get(p.id)!,
    price: discountedPrice(p.price, p.discount),
  }));
  const totalPrice = Math.round(lines.reduce((sum, l) => sum + l.price * l.quantity, 0) * 100) / 100;
  return { lines, totalPrice };
}

async function notifyNewOrder(order: {
  id: string;
  orderCode: string;
  totalPrice: number;
  tableId: string | null;
  createdAt: Date;
  table: { name: string } | null;
}, exceptUserId?: string) {
  const recipients = (await staffRecipients(order.tableId)).filter((id) => id !== exceptUserId);
  const message = `Order ${shortCode(order.orderCode)} from ${order.table?.name ?? "a table"}`;
  if (recipients.length) {
    await prisma.notification.createMany({
      data: recipients.map((toUserId) => ({
        title: "New order",
        message,
        type: NOTIFICATION_TYPE.NEW_ORDER,
        fromTableId: order.tableId,
        toUserId,
      })),
    });
  }
  emitToStaff(SocketEvents.ORDER_CREATED, {
    id: order.id,
    orderCode: order.orderCode,
    totalPrice: order.totalPrice,
    tableName: order.table?.name ?? null,
    createdAt: order.createdAt,
    exceptUserId: exceptUserId ?? null,
    /** staff who should be alerted (the table's waiter + overseers) */
    recipientIds: recipients,
  });
  pushToStaff(recipients, { title: "New order", body: message });
}

/** An order taken by a staff member, e.g. for a guest who has no phone. */
export async function createStaffOrder(staff: Staff, input: StaffOrderInput) {
  const table = await prisma.table.findUnique({ where: { id: input.tableId }, select: { id: true, waiterId: true } });
  if (!table) throw badRequest("The selected table doesn't exist");
  if (!staff.can("orders.view_all") && table.waiterId !== staff.id) {
    throw forbidden("You can only take orders for your own tables");
  }

  const { lines, totalPrice } = await priceItems(input.items);
  const order = await prisma.order.create({
    data: {
      tableId: table.id,
      totalPrice,
      clientName: input.clientName,
      phone: input.phone,
      note: input.note,
      source: ORDER_SOURCE.STAFF,
      takenById: staff.id,
      // Staff-taken orders are already confirmed with the guest.
      status: ORDER_STATUS.CONFIRMED,
      createdBy: staff.id,
      orderItems: { create: lines },
    },
    include: orderDetailInclude,
  });
  await notifyNewOrder(order, staff.id);
  return order;
}

// ---------------------------------------------------------------------
// Guests
// ---------------------------------------------------------------------

export async function createGuestOrder(input: CreateOrderInput, guestId: string) {
  await assertCustomerAccess(input.passcode, input.tableId);
  const { lines, totalPrice } = await priceItems(input.items);

  const order = await prisma.order.create({
    data: {
      tableId: input.tableId,
      guestId,
      totalPrice,
      status: ORDER_STATUS.PENDING,
      paymentStatus: ORDER_PAYMENT.UNPAID,
      source: ORDER_SOURCE.QR,
      createdBy: guestId,
      orderItems: { create: lines },
    },
    include: { table: { select: { id: true, name: true, tNumber: true } } },
  });
  await notifyNewOrder(order);
  return order;
}

export function listGuestOrders(guestId: string) {
  return prisma.order.findMany({
    where: { guestId },
    include: orderDetailInclude,
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export { staffRecipients };
