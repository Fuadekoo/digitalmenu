"use client";

import { useEffect, useState } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export interface CartProduct {
  id: string;
  name: string;
  /** Unit price after discount, for display only — the server recalculates. */
  price: number;
  photo?: string;
}

export interface CartItem extends CartProduct {
  quantity: number;
}

interface CartState {
  items: CartItem[];
  add: (product: CartProduct) => void;
  setQuantity: (id: string, quantity: number) => void;
  remove: (id: string) => void;
  clear: () => void;
}

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      add: (product) =>
        set(({ items }) => {
          const existing = items.find((i) => i.id === product.id);
          return {
            items: existing
              ? items.map((i) => (i.id === product.id ? { ...i, quantity: Math.min(i.quantity + 1, 99) } : i))
              : [...items, { ...product, quantity: 1 }],
          };
        }),
      setQuantity: (id, quantity) =>
        set(({ items }) => ({
          items:
            quantity <= 0
              ? items.filter((i) => i.id !== id)
              : items.map((i) => (i.id === id ? { ...i, quantity: Math.min(quantity, 99) } : i)),
        })),
      remove: (id) => set(({ items }) => ({ items: items.filter((i) => i.id !== id) })),
      clear: () => set({ items: [] }),
    }),
    {
      name: "digital-menu-cart",
      version: 2,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ items: s.items }),
      // Older versions stored a different shape; start fresh instead of crashing.
      migrate: () => ({ items: [] }),
    }
  )
);

export const cartTotals = (items: CartItem[]) => ({
  count: items.reduce((n, i) => n + i.quantity, 0),
  total: Math.round(items.reduce((sum, i) => sum + i.price * i.quantity, 0) * 100) / 100,
});

/** True after the first client render, so persisted state doesn't cause hydration mismatches. */
export function useHydrated() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}
