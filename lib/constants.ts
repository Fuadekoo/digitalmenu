export const DEFAULT_LANG = "en";
export const GUEST_COOKIE = "guest_session_id";

export const ORDER_STATUS = {
  PENDING: "pending",
  CONFIRMED: "confirmed",
  REJECTED: "rejected",
} as const;
export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];

export const ORDER_SOURCE = {
  QR: "qr",
  STAFF: "staff",
} as const;

/** order.paymentStatus */
export const ORDER_PAYMENT = {
  UNPAID: "unpaid",
  /** a bank receipt is waiting for verification */
  PENDING: "pending",
  PAID: "paid",
} as const;

/** payment.status */
export const PAYMENT_STATUS = {
  PENDING: "pending",
  VERIFIED: "verified",
  REJECTED: "rejected",
} as const;

export const NOTIFICATION_TYPE = {
  NEW_ORDER: "new_order",
  ORDER_CONFIRMED: "order_confirmed",
  ORDER_REJECTED: "order_rejected",
  PAYMENT_SUBMITTED: "payment_submitted",
  PAYMENT_VERIFIED: "payment_verified",
  PAYMENT_REJECTED: "payment_rejected",
} as const;

/** Socket.IO event names shared by the server and the browser. */
export const SocketEvents = {
  /** server -> staff: a new order was placed */
  ORDER_CREATED: "order:created",
  /** server -> guest & staff: an order's status or payment changed */
  ORDER_UPDATED: "order:updated",
} as const;

/** Room every signed-in staff member's socket joins. */
export const STAFF_ROOM = "staff";
export const guestRoom = (guestId: string) => `guest:${guestId}`;
export const tableRoom = (tableId: string) => `table:${tableId}`;

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
