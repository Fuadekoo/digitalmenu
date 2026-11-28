import "server-only";
import { cookies } from "next/headers";
import { auth } from "@/lib/auth";
import { badRequest, forbidden, unauthorized } from "./http";
import { GUEST_COOKIE } from "@/lib/constants";

export async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.id) throw unauthorized();
  if (session.user.role !== "admin") throw forbidden();
  return session.user as { id: string; role: string; name?: string | null };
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
