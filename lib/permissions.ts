/**
 * Role-based access control: the source of truth for permission keys and the
 * built-in roles. Edge-safe (no DB access) so it can be used anywhere.
 * The seed and the migration sync these into the `permission`/`role` tables;
 * admins can create extra roles and change their permissions in the UI.
 */

export const PERMISSIONS = {
  "dashboard.view": { label: "View dashboard", group: "Overview" },
  "orders.view": { label: "View orders of own tables", group: "Orders" },
  "orders.view_all": { label: "View all orders", group: "Orders" },
  "orders.create": { label: "Take orders for guests", group: "Orders" },
  "orders.manage": { label: "Confirm or reject orders", group: "Orders" },
  "payments.record": { label: "Record payments", group: "Payments" },
  "payments.verify": { label: "Verify bank receipts", group: "Payments" },
  "menu.manage": { label: "Manage categories, products & promotions", group: "Menu" },
  "tables.manage": { label: "Manage tables & QR codes", group: "Restaurant" },
  "staff.manage": { label: "Manage staff accounts", group: "Restaurant" },
  "roles.manage": { label: "Manage roles & permissions", group: "Administration" },
  "organization.manage": { label: "Edit hotel profile", group: "Administration" },
} as const;

export type Permission = keyof typeof PERMISSIONS;
export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];

export const ROLE = {
  ADMIN: "admin",
  MANAGER: "manager",
  CASHIER: "cashier",
  WAITER: "waiter",
} as const;

/** Built-in roles. The admin role always has every permission. */
export const SYSTEM_ROLES: { name: string; label: string; description: string; permissions: Permission[] }[] = [
  {
    name: ROLE.ADMIN,
    label: "Administrator",
    description: "Full access to everything",
    permissions: ALL_PERMISSIONS,
  },
  {
    name: ROLE.MANAGER,
    label: "Manager",
    description: "Runs daily operations: menu, tables, orders and payments",
    permissions: [
      "dashboard.view",
      "orders.view",
      "orders.view_all",
      "orders.create",
      "orders.manage",
      "payments.record",
      "payments.verify",
      "menu.manage",
      "tables.manage",
      "staff.manage",
    ],
  },
  {
    name: ROLE.CASHIER,
    label: "Cashier",
    description: "Takes payments and verifies bank receipts",
    permissions: ["dashboard.view", "orders.view", "orders.view_all", "payments.record", "payments.verify"],
  },
  {
    name: ROLE.WAITER,
    label: "Waiter",
    description: "Serves assigned tables: takes and confirms orders, records payments",
    permissions: ["orders.view", "orders.create", "orders.manage", "payments.record"],
  },
];

/** Which permission each staff page needs (first match wins). */
export const PAGE_PERMISSIONS: { path: string; permission: Permission }[] = [
  { path: "dashboard", permission: "dashboard.view" },
  { path: "orders", permission: "orders.view" },
  { path: "category", permission: "menu.manage" },
  { path: "products", permission: "menu.manage" },
  { path: "promotions", permission: "menu.manage" },
  { path: "tables", permission: "tables.manage" },
  { path: "staff", permission: "staff.manage" },
  { path: "roles", permission: "roles.manage" },
  { path: "organization", permission: "organization.manage" },
];

export const STAFF_PAGE_REGEX = new RegExp(
  `^/[a-z]{2}/(${PAGE_PERMISSIONS.map((p) => p.path).join("|")})(/|$)`
);

/** First page a user may open — where to send them after sign-in. */
export function homePageFor(permissions: Iterable<string>) {
  const set = new Set(permissions);
  return PAGE_PERMISSIONS.find((p) => set.has(p.permission))?.path ?? null;
}
