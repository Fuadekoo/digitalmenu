export const DEFAULT_LANG = "en";
export const GUEST_COOKIE = "guest_session_id";

export const ORDER_STATUS = {
  PENDING: "pending",
  CONFIRMED: "confirmed",
  REJECTED: "rejected",
} as const;
export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];

export const NOTIFICATION_TYPE = {
  NEW_ORDER: "new_order",
  ORDER_CONFIRMED: "order_confirmed",
  ORDER_REJECTED: "order_rejected",
} as const;

/** Socket.IO event names shared by the server and the browser. */
export const SocketEvents = {
  /** server -> admins: a guest placed a new order */
  ORDER_CREATED: "order:created",
  /** server -> guest & admins: an order changed status */
  ORDER_UPDATED: "order:updated",
} as const;

export const ADMIN_ROOM = "admins";
export const guestRoom = (guestId: string) => `guest:${guestId}`;
export const tableRoom = (tableId: string) => `table:${tableId}`;

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
