import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const CURRENCY = "Br";

export function formatPrice(value: number) {
  return `${value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${CURRENCY}`;
}

/** Price after applying a percentage discount (0-100). */
export function discountedPrice(price: number, discount?: number | null) {
  const pct = Math.min(Math.max(discount ?? 0, 0), 100);
  return Math.round(price * (1 - pct / 100) * 100) / 100;
}

/** URL for an uploaded file stored in /filedata. */
export function fileUrl(name?: string | null, fallback = "/default.png") {
  if (!name) return fallback;
  // Seed data may reference files in /public directly (e.g. "/promo.jpg").
  if (name.startsWith("/") || /^https?:\/\//.test(name)) return name;
  return `/api/filedata/${encodeURIComponent(name)}`;
}

export function shortCode(code: string) {
  return `#${code.slice(-6).toUpperCase()}`;
}
