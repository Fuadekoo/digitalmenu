/**
 * API response shapes as seen by the browser (dates arrive as ISO strings).
 */
export interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  items: T[];
  pagination: Pagination;
}

export interface Option {
  id: string;
}

export interface Category {
  id: string;
  cname: string;
  photo: string | null;
  createdAt: string;
  _count?: { product: number };
}

export interface Product {
  id: string;
  name: string;
  description: string | null;
  photo: string;
  price: number;
  discount: number;
  quantity: number;
  isAvailable: boolean;
  isFeatured: boolean;
  categoryId: string;
  createdAt: string;
  category?: { id: string; cname: string };
}

export interface StaffUser {
  id: string;
  username: string;
  phone: string;
  isActive: boolean;
  hasPassword: boolean;
  createdAt: string;
  role: { id: string; name: string; label: string };
  _count?: { tables: number };
}

export interface Role {
  id: string;
  name: string;
  label: string;
  description: string | null;
  isSystem: boolean;
  permissions: string[];
  _count: { users: number };
}

export interface PermissionRow {
  id: string;
  key: string;
  label: string;
  group: string;
}

/** The signed-in staff member (GET /api/auth/me). */
export interface Me {
  id: string;
  name: string;
  phone: string;
  role: { id: string; name: string; label: string };
  permissions: string[];
}

export interface Organization {
  id: string;
  name: string;
  tagline: string | null;
  description: string | null;
  logo: string | null;
  coverPhoto: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  openingHours: string | null;
  telegram: string | null;
  facebook: string | null;
  instagram: string | null;
  /** Only present for staff with organization.manage */
  clientPassCode?: string;
  /** Active payment accounts (public GET /api/organization only) */
  bankAccounts?: BankAccount[];
}

export interface BankAccount {
  id: string;
  type: "bank" | "mobile_money";
  bankName: string;
  accountName: string;
  accountNumber: string;
  logo: string | null;
  instructions: string | null;
  isActive?: boolean;
  sortOrder?: number;
  _count?: { payments: number };
}

export interface Table {
  id: string;
  name: string;
  tNumber: number;
  roomNumber: string | null;
  waiterId: string | null;
  createdAt: string;
  waiter?: { id: string; username: string } | null;
}

export interface Promotion {
  id: string;
  title: string | null;
  description: string | null;
  photo: string;
  createdAt: string;
}

export type PaymentStatus = "unpaid" | "pending" | "paid";

export interface OrderSummary {
  id: string;
  orderCode: string;
  status: string;
  paymentStatus: PaymentStatus;
  source: "qr" | "staff";
  totalPrice: number;
  clientName: string | null;
  phone: string | null;
  guestId: string | null;
  createdAt: string;
  table: {
    id: string;
    name: string;
    tNumber: number;
    roomNumber: string | null;
    waiter?: { id: string; username: string } | null;
  } | null;
  takenBy: { id: string; username: string } | null;
  _count: { orderItems: number };
}

export interface Payment {
  id: string;
  method: "cash" | "bank_transfer";
  amount: number;
  status: "pending" | "verified" | "rejected";
  receiptPhoto: string | null;
  bankAccount: { id: string; type: string; bankName: string; accountNumber: string } | null;
  reference: string | null;
  note: string | null;
  createdAt: string;
  verifiedAt: string | null;
  recordedBy: { username: string } | null;
  verifiedBy: { username: string } | null;
}

export interface OrderDetail {
  id: string;
  orderCode: string;
  status: string;
  paymentStatus: PaymentStatus;
  source: "qr" | "staff";
  totalPrice: number;
  clientName: string | null;
  phone: string | null;
  note: string | null;
  createdAt: string;
  table: { id: string; name: string; tNumber: number; roomNumber: string | null } | null;
  takenBy: { id: string; username: string } | null;
  orderItems: {
    id: string;
    quantity: number;
    price: number;
    product: { id: string; name: string; photo: string };
  }[];
  payments: Payment[];
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
  fromTable?: { id: string; name: string; tNumber: number } | null;
}

export interface MenuData {
  promotions: Promotion[];
  categories: { id: string; cname: string; photo: string | null }[];
  products: {
    id: string;
    name: string;
    description: string | null;
    photo: string;
    price: number;
    discount: number;
    isFeatured: boolean;
    categoryId: string;
  }[];
}
export type MenuProduct = MenuData["products"][number];

export interface DashboardData {
  stats: {
    todayOrders: number;
    todayRevenue: number;
    pendingOrders: number;
    products: number;
    tables: number;
  };
  weekly: { date: string; orders: number; revenue: number }[];
  topProducts: { productId: string; name: string; quantity: number }[];
  recentOrders: {
    id: string;
    orderCode: string;
    status: string;
    totalPrice: number;
    createdAt: string;
    table: { name: string } | null;
  }[];
}

/** Payloads pushed over Socket.IO */
export interface OrderCreatedEvent {
  id: string;
  orderCode: string;
  totalPrice: number;
  tableName: string | null;
  createdAt: string;
  /** The staff member who created it (they don't need an alert). */
  exceptUserId: string | null;
  /** Staff who should be alerted (the table's waiter + everyone who sees all orders). */
  recipientIds: string[];
}
export interface OrderUpdatedEvent {
  id: string;
  orderCode: string;
  status: string;
  paymentStatus: PaymentStatus;
  tableName: string | null;
}
