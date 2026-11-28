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

// ---------- Staff (users) ----------
const phoneField = z.string().trim().min(9, "Phone number is too short").max(20);
const newPassword = z.string().min(8, "Password must be at least 8 characters").max(100);

export const userCreateSchema = z.object({
  username: z.string().trim().min(1, "Name is required").max(80),
  phone: phoneField,
  roleId: z.string().min(1, "Role is required"),
  password: newPassword,
  isActive: z.boolean().default(true),
});
export type UserCreateInput = z.infer<typeof userCreateSchema>;

/** On edit the password is optional: leave empty to keep the current one. */
export const userUpdateSchema = userCreateSchema.extend({
  password: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(newPassword.optional()),
});
export type UserUpdateInput = z.infer<typeof userUpdateSchema>;

export const userListQuerySchema = listQuerySchema.extend({
  roleId: z.string().optional(),
});

// ---------- Roles ----------
export const roleSchema = z.object({
  label: z.string().trim().min(1, "Role name is required").max(60),
  description: optionalText,
  permissions: z.array(z.string()).default([]),
});
export type RoleInput = z.infer<typeof roleSchema>;

// ---------- Organization ----------
const optionalUrl = optionalText.refine((v) => !v || /^https?:\/\//.test(v), "Must start with http:// or https://");
export const organizationSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  tagline: optionalText,
  description: optionalText,
  phone: optionalText,
  email: optionalText.refine((v) => !v || /^\S+@\S+\.\S+$/.test(v), "Enter a valid email"),
  website: optionalUrl,
  address: optionalText,
  city: optionalText,
  country: optionalText,
  openingHours: optionalText,
  telegram: optionalText,
  facebook: optionalText,
  instagram: optionalText,
  clientPassCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{4,32}$/, "4–32 letters, numbers, - or _"),
});
export type OrganizationInput = z.infer<typeof organizationSchema>;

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
  paymentStatus: z.enum(["unpaid", "pending", "paid"]).optional(),
});

/** Order taken by a staff member (e.g. a guest without a phone). */
export const staffOrderSchema = z.object({
  tableId: z.string().min(1, "Choose a table"),
  clientName: optionalText,
  phone: optionalText,
  note: optionalText,
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.coerce.number().int().min(1).max(99),
      })
    )
    .min(1, "Add at least one item"),
});
export type StaffOrderInput = z.infer<typeof staffOrderSchema>;

// ---------- Payments ----------
export const PAYMENT_METHODS = ["cash", "bank_transfer"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** Multipart fields; the receipt photo is sent as the `receipt` file. */
export const paymentSchema = z.object({
  method: z.enum(PAYMENT_METHODS, { errorMap: () => ({ message: "Choose cash or bank transfer" }) }),
  amount: z.coerce.number().positive("Amount must be greater than 0").optional(),
  /** Which payment account received the transfer (bank_transfer). */
  bankAccountId: optionalText,
  reference: optionalText,
  note: optionalText,
});

// ---------- Payment accounts (banks / mobile money) ----------
export const BANK_ACCOUNT_TYPES = ["bank", "mobile_money"] as const;
export const bankAccountSchema = z.object({
  type: z.enum(BANK_ACCOUNT_TYPES).default("bank"),
  bankName: z.string().trim().min(1, "Bank or wallet name is required").max(80),
  accountName: z.string().trim().min(1, "Account holder name is required").max(120),
  accountNumber: z
    .string()
    .trim()
    .min(3, "Account number is too short")
    .max(40)
    .regex(/^[0-9A-Za-z +-]+$/, "Use digits, letters, spaces or dashes only"),
  instructions: optionalText,
  isActive: formBoolean.default(true),
});
export type BankAccountInput = z.infer<typeof bankAccountSchema>;

export const reorderSchema = z.object({
  ids: z.array(z.string().min(1)).min(1),
});
export type PaymentInput = z.infer<typeof paymentSchema>;

export const verifyPaymentSchema = z.object({
  approve: z.boolean(),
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
