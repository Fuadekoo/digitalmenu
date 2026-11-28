import "server-only";
import { cookies } from "next/headers";
import { currentStaff, type StaffContext } from "@/lib/auth";
import type { Permission } from "@/lib/permissions";
import { badRequest, forbidden, unauthorized } from "./http";
import { GUEST_COOKIE } from "@/lib/constants";

export interface Staff extends StaffContext {
  can: (permission: Permission) => boolean;
}

/** Require a signed-in, active staff member (any role). */
export async function requireStaff(): Promise<Staff> {
  const staff = await currentStaff();
  if (!staff) throw unauthorized("Please sign in again.");
  const set = new Set<string>(staff.permissions);
  return { ...staff, can: (p) => set.has(p) };
}

/** Require a staff member holding at least one of the given permissions. */
export async function requirePermission(...permissions: Permission[]): Promise<Staff> {
  const staff = await requireStaff();
  if (!permissions.some((p) => staff.can(p))) {
    throw forbidden("You don't have permission to do this.");
  }
  return staff;
}

/** The anonymous guest id issued by middleware (cookie). */
export async function getGuestId() {
  const store = await cookies();
  return store.get(GUEST_COOKIE)?.value ?? null;
}

export async function requireGuestId() {
  const id = await getGuestId();
  if (!id) throw badRequest("Guest session missing. Please reload the page.");
  return id;
}
