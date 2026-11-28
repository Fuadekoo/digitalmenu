import { ok, route } from "@/lib/api/http";
import { requireStaff } from "@/lib/api/guards";

/** GET /api/auth/me -> the signed-in staff member with role and permissions. */
export const GET = route(async () => {
  const { id, name, phone, role, permissions } = await requireStaff();
  return ok({ id, name, phone, role, permissions });
});
