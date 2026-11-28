import "server-only";
import type { Prisma } from "@/lib/generated/prisma/client";
import prisma from "@/lib/db";
import { badRequest, conflict, notFound } from "@/lib/api/http";
import { emitToAdmins, emitToGuest } from "@/lib/realtime";
import {
  NOTIFICATION_TYPE,
  ORDER_STATUS,
  SocketEvents,
  type OrderStatus,
} from "@/lib/constants";
import { discountedPrice, shortCode } from "@/lib/utils";
import type { CreateOrderInput, ListQuery } from "@/lib/zodSchema";
import { paginate, skipTake } from "./pagination";
import { pushToAdmins, pushToGuest } from "./push";
import { assertCustomerAccess } from "./customer";

const orderSummarySelect = {
  id: true,
  orderCode: true,
  status: true,
  totalPrice: true,
  guestId: true,
  createdAt: true,
  updatedAt: true,
  table: {
    select: {
      id: true,
      name: true,
      tNumber: true,
      roomNumber: true,
      waiter: { select: { name: true } },
    },
  },
  _count: { select: { orderItems: true } },
} satisfies Prisma.orderSelect;

const orderDetailInclude = {
  table: { select: { id: true, name: true, tNumber: true, roomNumber: true } },
  orderItems: {
    include: { product: { select: { id: true, name: true, photo: true } } },
  },
} satisfies Prisma.orderInclude;

// ---------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------

export async function listOrders({
  page,
  pageSize,
  search,
  status,
}: ListQuery & { status?: OrderStatus }) {
  const where: Prisma.orderWhereInput = {
    ...(status && { status }),
    ...(search && {
      OR: [
        { orderCode: { contains: search } },
        { table: { name: { contains: search } } },
        ...(Number.isInteger(Number(search))
          ? [{ table: { tNumber: Number(search) } }]
          : []),
      ],
    }),
  };
  const [items, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      select: orderSummarySelect,
      orderBy: { createdAt: "desc" },
      ...skipTake(page, pageSize),
    }),
    prisma.order.count({ where }),
  ]);
  return paginate(items, total, page, pageSize);
}

export async function getOrder(id: string) {
  const order = await prisma.order.findUnique({
    where: { id },
    include: orderDetailInclude,
  });
  if (!order) throw notFound("Order not found");
  return order;
}

async function changeStatus(
  orderId: string,
  adminId: string,
  status: typeof ORDER_STATUS.CONFIRMED | typeof ORDER_STATUS.REJECTED
) {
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

    const updated = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
      include: orderDetailInclude,
    });

    if (updated.tableId) {
      await tx.notification.create({
        data: {
          title: confirmed ? "Order confirmed" : "Order rejected",
          message: confirmed
            ? `Your order ${shortCode(updated.orderCode)} has been confirmed and is being prepared.`
            : `Sorry, your order ${shortCode(updated.orderCode)} could not be accepted. Please ask a waiter for help.`,
          type: confirmed ? NOTIFICATION_TYPE.ORDER_CONFIRMED : NOTIFICATION_TYPE.ORDER_REJECTED,
          fromUserId: adminId,
          toTableId: updated.tableId,
        },
      });
    }
    return updated;
  });

  const event = {
    id: order.id,
    orderCode: order.orderCode,
    status: order.status,
    tableName: order.table?.name ?? null,
  };
  emitToGuest(order.guestId, SocketEvents.ORDER_UPDATED, event);
  emitToAdmins(SocketEvents.ORDER_UPDATED, event);
  pushToGuest(order.guestId, {
    title: confirmed ? "Order confirmed" : "Order rejected",
    body: confirmed
      ? `Your order ${shortCode(order.orderCode)} is being prepared.`
      : `Your order ${shortCode(order.orderCode)} could not be accepted.`,
  });

  return order;
}

export const confirmOrder = (orderId: string, adminId: string) =>
  changeStatus(orderId, adminId, ORDER_STATUS.CONFIRMED);

export const rejectOrder = (orderId: string, adminId: string) =>
  changeStatus(orderId, adminId, ORDER_STATUS.REJECTED);

// ---------------------------------------------------------------------
// Guests
// ---------------------------------------------------------------------

/**
 * Create an order for a guest. Prices are always taken from the database
 * (never from the client) and discounts are applied server-side.
 */
export async function createGuestOrder(input: CreateOrderInput, guestId: string) {
  await assertCustomerAccess(input.passcode, input.tableId);

  // Merge duplicate lines for the same product.
  const quantities = new Map<string, number>();
  for (const item of input.items) {
    quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
  }

  const products = await prisma.product.findMany({
    where: { id: { in: [...quantities.keys()] } },
    select: { id: true, name: true, price: true, discount: true, isAvailable: true },
  });

  const unavailable = [...quantities.keys()].filter(
    (id) => !products.find((p) => p.id === id && p.isAvailable)
  );
  if (unavailable.length) {
    const names = products.filter((p) => unavailable.includes(p.id)).map((p) => p.name);
    throw badRequest(
      names.length
        ? `No longer available: ${names.join(", ")}. Please update your cart.`
        : "Some items in your cart are no longer available. Please update your cart."
    );
  }

  const lines = products.map((p) => ({
    productId: p.id,
    quantity: quantities.get(p.id)!,
    price: discountedPrice(p.price, p.discount),
  }));
  const totalPrice =
    Math.round(lines.reduce((sum, l) => sum + l.price * l.quantity, 0) * 100) / 100;

  const order = await prisma.$transaction(async (tx) => {
    const created = await tx.order.create({
      data: {
        tableId: input.tableId,
        guestId,
        totalPrice,
        status: ORDER_STATUS.PENDING,
        createdBy: guestId,
        orderItems: { create: lines },
      },
      include: { table: { select: { id: true, name: true, tNumber: true } } },
    });

    const admins = await tx.user.findMany({ where: { role: "admin" }, select: { id: true } });
    if (admins.length) {
      await tx.notification.createMany({
        data: admins.map((a) => ({
          title: "New order",
          message: `Order ${shortCode(created.orderCode)} from ${created.table?.name ?? "a table"}`,
          type: NOTIFICATION_TYPE.NEW_ORDER,
          fromTableId: input.tableId,
          toUserId: a.id,
        })),
      });
    }
    return created;
  });

  emitToAdmins(SocketEvents.ORDER_CREATED, {
    id: order.id,
    orderCode: order.orderCode,
    totalPrice: order.totalPrice,
    tableName: order.table?.name ?? null,
    createdAt: order.createdAt,
  });
  pushToAdmins({
    title: "New order",
    body: `Order ${shortCode(order.orderCode)} from ${order.table?.name ?? "a table"}`,
  });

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
