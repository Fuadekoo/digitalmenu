import "server-only";
import { cookies } from "next/headers";
import { auth, isActiveAdmin } from "@/lib/auth";
import { badRequest, forbidden, unauthorized } from "./http";
import { GUEST_COOKIE } from "@/lib/constants";

/** Require a valid admin JWT; the account must still be an active admin in the database. */
export async function requireAdmin() {
  const session = await auth();
  if (!session) throw unauthorized();
  if (session.user.role !== "admin") throw forbidden();
  if (!(await isActiveAdmin(session.user.id))) {
    throw unauthorized("Your account is no longer active. Please sign in again.");
  }
  return session.user;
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
