import "server-only";
import prisma from "@/lib/db";
import { badRequest, conflict, forbidden, notFound } from "@/lib/api/http";
import { saveImage } from "@/lib/api/upload";
import type { Staff } from "@/lib/api/guards";
import { emitToGuest, emitToStaff } from "@/lib/realtime";
import { NOTIFICATION_TYPE, ORDER_PAYMENT, ORDER_STATUS, PAYMENT_STATUS, SocketEvents } from "@/lib/constants";
import { formatPrice, shortCode } from "@/lib/utils";
import type { PaymentInput } from "@/lib/zodSchema";
import { assertOrderAccess, orderDetailInclude, orderEvent, staffRecipients } from "./orders";
import { pushToGuest, pushToStaff } from "./push";
import { resolveTransferAccount } from "./bank-accounts";

/**
 * Payment rules
 *  - Cash recorded by staff:            verified immediately
 *  - Bank transfer recorded by staff:   receipt photo required; verified immediately
 *    (the staff member has seen it). Staff with payments.verify can still review it.
 *  - Bank transfer uploaded by a guest: receipt photo required; stays "pending"
 *    until staff with payments.verify approves or rejects it.
 * order.paymentStatus is derived from the order's payments after every change.
 */

async function refreshOrderPaymentStatus(orderId: string) {
  const payments = await prisma.payment.findMany({ where: { orderId }, select: { status: true, amount: true } });
  const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId }, select: { totalPrice: true } });
  const verified = payments.filter((p) => p.status === PAYMENT_STATUS.VERIFIED).reduce((s, p) => s + p.amount, 0);
  const status =
    verified + 0.005 >= order.totalPrice
      ? ORDER_PAYMENT.PAID
      : payments.some((p) => p.status === PAYMENT_STATUS.PENDING)
        ? ORDER_PAYMENT.PENDING
        : ORDER_PAYMENT.UNPAID;
  return prisma.order.update({ where: { id: orderId }, data: { paymentStatus: status }, include: orderDetailInclude });
}

function broadcast(order: Awaited<ReturnType<typeof refreshOrderPaymentStatus>>) {
  const event = orderEvent(order);
  emitToStaff(SocketEvents.ORDER_UPDATED, event);
  emitToGuest(order.guestId, SocketEvents.ORDER_UPDATED, event);
}

async function remainingAmount(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { totalPrice: true, status: true, paymentStatus: true, payments: { select: { status: true, amount: true } } },
  });
  if (!order) throw notFound("Order not found");
  if (order.status === ORDER_STATUS.REJECTED) throw badRequest("This order was rejected and can't be paid");
  if (order.paymentStatus === ORDER_PAYMENT.PAID) throw conflict("This order is already paid");
  const paid = order.payments
    .filter((p) => p.status !== PAYMENT_STATUS.REJECTED)
    .reduce((s, p) => s + p.amount, 0);
  return Math.max(0, Math.round((order.totalPrice - paid) * 100) / 100);
}

/** Staff records a payment (cash, or bank transfer with a receipt photo). */
export async function recordPayment(staff: Staff, orderId: string, input: PaymentInput, receipt?: File) {
  await assertOrderAccess(staff, orderId);
  if (input.method === "bank_transfer" && !receipt) {
    throw badRequest("A photo of the bank receipt is required for bank transfers");
  }
  const remaining = await remainingAmount(orderId);
  const amount = input.amount ?? remaining;
  if (amount <= 0) throw conflict("Nothing left to pay on this order");
  if (amount > remaining + 0.005) throw badRequest(`Amount is more than the remaining ${formatPrice(remaining)}`);
  // Staff may not always know which account was used, so it's optional for them.
  const bankAccountId =
    input.method === "bank_transfer" ? await resolveTransferAccount(input.bankAccountId, false) : null;

  const receiptPhoto = receipt ? await saveImage(receipt) : null;
  await prisma.payment.create({
    data: {
      orderId,
      method: input.method,
      bankAccountId,
      amount,
      reference: input.reference,
      note: input.note,
      receiptPhoto,
      status: PAYMENT_STATUS.VERIFIED,
      recordedById: staff.id,
      verifiedById: staff.id,
      verifiedAt: new Date(),
    },
  });
  const order = await refreshOrderPaymentStatus(orderId);
  broadcast(order);
  return order;
}

/** A guest uploads (or snaps) their bank-transfer receipt for their own order. */
export async function submitGuestReceipt(
  guestId: string,
  orderId: string,
  input: { reference?: string; note?: string; bankAccountId?: string },
  receipt?: File
) {
  if (!receipt) throw badRequest("Please attach a photo of your bank receipt");
  // Guests must say which account they paid into (when any are configured).
  const bankAccountId = await resolveTransferAccount(input.bankAccountId, true);
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { guestId: true, tableId: true, orderCode: true } });
  if (!order) throw notFound("Order not found");
  if (order.guestId !== guestId) throw forbidden("You can only pay for orders placed from this device");

  const pending = await prisma.payment.count({ where: { orderId, status: PAYMENT_STATUS.PENDING } });
  if (pending > 0) throw conflict("A receipt for this order is already waiting for review");

  const amount = await remainingAmount(orderId);
  if (amount <= 0) throw conflict("Nothing left to pay on this order");

  const receiptPhoto = await saveImage(receipt);
  await prisma.payment.create({
    data: {
      orderId,
      method: "bank_transfer",
      bankAccountId,
      amount,
      reference: input.reference,
      note: input.note,
      receiptPhoto,
      status: PAYMENT_STATUS.PENDING,
    },
  });
  const updated = await refreshOrderPaymentStatus(orderId);

  const recipients = await staffRecipients(order.tableId);
  const message = `Receipt for order ${shortCode(order.orderCode)} (${formatPrice(amount)}) needs verification`;
  if (recipients.length) {
    await prisma.notification.createMany({
      data: recipients.map((toUserId) => ({
        title: "Bank receipt uploaded",
        message,
        type: NOTIFICATION_TYPE.PAYMENT_SUBMITTED,
        fromTableId: order.tableId,
        toUserId,
      })),
    });
  }
  pushToStaff(recipients, { title: "Bank receipt uploaded", body: message });
  broadcast(updated);
  return updated;
}

/** Approve or reject a pending payment (bank receipt). */
export async function verifyPayment(staff: Staff, paymentId: string, approve: boolean) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId }, select: { orderId: true, status: true } });
  if (!payment) throw notFound("Payment not found");
  await assertOrderAccess(staff, payment.orderId);

  const { count } = await prisma.payment.updateMany({
    where: { id: paymentId, status: PAYMENT_STATUS.PENDING },
    data: {
      status: approve ? PAYMENT_STATUS.VERIFIED : PAYMENT_STATUS.REJECTED,
      verifiedById: staff.id,
      verifiedAt: new Date(),
    },
  });
  if (count === 0) throw conflict(`This payment was already ${payment.status}`);

  const order = await refreshOrderPaymentStatus(payment.orderId);
  if (order.tableId && order.guestId) {
    await prisma.notification.create({
      data: {
        title: approve ? "Payment confirmed" : "Payment not accepted",
        message: approve
          ? `Thank you! Your payment for order ${shortCode(order.orderCode)} was confirmed.`
          : `We couldn't verify your receipt for order ${shortCode(order.orderCode)}. Please ask a waiter for help.`,
        type: approve ? NOTIFICATION_TYPE.PAYMENT_VERIFIED : NOTIFICATION_TYPE.PAYMENT_REJECTED,
        fromUserId: staff.id,
        toTableId: order.tableId,
      },
    });
  }
  pushToGuest(order.guestId, {
    title: approve ? "Payment confirmed" : "Payment not accepted",
    body: approve
      ? `Your payment for order ${shortCode(order.orderCode)} was confirmed.`
      : `Your receipt for order ${shortCode(order.orderCode)} couldn't be verified.`,
  });
  broadcast(order);
  return order;
}
