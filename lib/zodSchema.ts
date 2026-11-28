import { z } from "zod";

/** Accepts real booleans as well as "true"/"false" strings from form data. */
const formBoolean = z
  .union([z.boolean(), z.enum(["true", "false", "on", "off"])])
  .transform((v) => v === true || v === "true" || v === "on");

const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : undefined));

// ---------- Auth ----------
export const loginSchema = z.object({
  phone: z.string().trim().min(9, "Phone number is too short"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});
export type LoginInput = z.infer<typeof loginSchema>;

// ---------- Query params ----------
export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().optional(),
});
export type ListQuery = z.infer<typeof listQuerySchema>;

// ---------- Category ----------
export const categorySchema = z.object({
  cname: z.string().trim().min(1, "Category name is required").max(80),
});
export type CategoryInput = z.infer<typeof categorySchema>;

// ---------- Product ----------
export const productSchema = z.object({
  name: z.string().trim().min(1, "Product name is required").max(120),
  description: optionalText,
  price: z.coerce.number().min(0, "Price must be 0 or more"),
  discount: z.coerce
    .number()
    .min(0, "Discount must be 0 or more")
    .max(100, "Discount cannot exceed 100%")
    .default(0),
  quantity: z.coerce.number().int().min(0, "Quantity must be 0 or more"),
  isAvailable: formBoolean.default(true),
  isFeatured: formBoolean.default(false),
  categoryId: z.string().min(1, "Category is required"),
});
export type ProductInput = z.infer<typeof productSchema>;

// ---------- Table ----------
export const tableSchema = z.object({
  name: z.string().trim().min(1, "Table name is required").max(60),
  tNumber: z.coerce.number().int().min(1, "Table number must be at least 1"),
  roomNumber: optionalText,
  waiterId: z
    .string()
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
});
export type TableInput = z.infer<typeof tableSchema>;

// ---------- Waiter ----------
export const waiterSchema = z.object({
  name: z.string().trim().min(1, "Waiter name is required").max(80),
  phone: z.string().trim().min(9, "Phone number is too short").max(20),
});
export type WaiterInput = z.infer<typeof waiterSchema>;

// ---------- Promotion ----------
export const promotionSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(120),
  description: optionalText,
  notify: formBoolean.default(false),
});
export type PromotionInput = z.infer<typeof promotionSchema>;

// ---------- Orders ----------
export const createOrderSchema = z.object({
  passcode: z.string().min(1),
  tableId: z.string().min(1, "Table is required"),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.coerce.number().int().min(1).max(99),
      })
    )
    .min(1, "Your cart is empty"),
});
export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const orderListQuerySchema = listQuerySchema.extend({
  status: z.enum(["pending", "confirmed", "rejected"]).optional(),
});

// ---------- Notifications ----------
export const markReadSchema = z.union([
  z.object({ ids: z.array(z.string().min(1)).min(1) }),
  z.object({ all: z.literal(true) }),
]);

// ---------- Customer ----------
export const scanSchema = z.object({
  url: z.string().min(1, "QR code is empty"),
});

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    auth: z.string().min(1),
    p256dh: z.string().min(1),
  }),
});
