/**
 * Demo accounts: created by the seed and offered as one-click sign-in buttons
 * on the sign-in page while demo mode is on.
 *
 * Demo mode is ON in development and OFF in production unless DEMO_MODE=true.
 * Set DEMO_MODE=false to hide the buttons in development too.
 */

export type DemoAccountKey = "admin" | "manager" | "cashier" | "waiter";

export interface DemoAccount {
  key: DemoAccountKey;
  roleName: string;
  username: string;
  phone: string;
  description: string;
}

export const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || "demo@1234";

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    key: "admin",
    roleName: "admin",
    username: "System Admin",
    phone: process.env.SEED_ADMIN_PHONE || "0910737199",
    description: "Everything: menu, staff, roles, hotel profile",
  },
  {
    key: "manager",
    roleName: "manager",
    username: "Meron Tadesse",
    phone: "0900000002",
    description: "Daily operations, menu, tables and staff",
  },
  {
    key: "cashier",
    roleName: "cashier",
    username: "Yonas Bekele",
    phone: "0900000003",
    description: "Payments and bank receipt checks",
  },
  {
    key: "waiter",
    roleName: "waiter",
    username: "Ali",
    phone: "0911000001",
    description: "Own tables: takes orders and payments",
  },
];

export function isDemoMode() {
  const flag = process.env.DEMO_MODE?.toLowerCase();
  if (flag === "true") return true;
  if (flag === "false") return false;
  return process.env.NODE_ENV !== "production";
}
