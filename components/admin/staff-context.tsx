"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Permission } from "@/lib/permissions";
import type { Me } from "@/lib/types";

interface StaffContextValue {
  me: Me;
  can: (permission: Permission) => boolean;
}

const StaffContext = createContext<StaffContextValue | null>(null);

/** Provides the signed-in staff member and a `can()` helper. Hides UI only — the API enforces access. */
export function StaffProvider({ me, children }: { me: Me; children: ReactNode }) {
  const value = useMemo(() => {
    const set = new Set(me.permissions);
    return { me, can: (p: Permission) => set.has(p) };
  }, [me]);
  return <StaffContext.Provider value={value}>{children}</StaffContext.Provider>;
}

export function useStaff() {
  const ctx = useContext(StaffContext);
  if (!ctx) throw new Error("useStaff must be used inside <StaffProvider>");
  return ctx;
}
