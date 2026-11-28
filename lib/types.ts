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

export interface Waiter {
  id: string;
  name: string;
  phone: string;
  createdAt: string;
  _count?: { table: number };
}

export interface Table {
  id: string;
  name: string;
  tNumber: number;
  roomNumber: string | null;
  waiterId: string | null;
  createdAt: string;
  waiter?: { id: string; name: string } | null;
}

export interface Promotion {
  id: string;
  title: string | null;
  description: string | null;
  photo: string;
  createdAt: string;
}

export interface OrderSummary {
  id: string;
  orderCode: string;
  status: string;
  totalPrice: number;
  guestId: string | null;
  createdAt: string;
  table: {
    id: string;
    name: string;
    tNumber: number;
    roomNumber: string | null;
    waiter?: { name: string } | null;
  } | null;
  _count: { orderItems: number };
}

export interface OrderDetail {
  id: string;
  orderCode: string;
  status: string;
  totalPrice: number;
  createdAt: string;
  table: { id: string; name: string; tNumber: number; roomNumber: string | null } | null;
  orderItems: {
    id: string;
    quantity: number;
    price: number;
    product: { id: string; name: string; photo: string };
  }[];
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
}
export interface OrderUpdatedEvent {
  id: string;
  orderCode: string;
  status: string;
  tableName: string | null;
}
