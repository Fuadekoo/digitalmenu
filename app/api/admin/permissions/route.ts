import { ok, route } from "@/lib/api/http";
import { requirePermission } from "@/lib/api/guards";
import { listPermissions } from "@/lib/services/roles";

/** GET — every permission, grouped by `group` on the client. */
export const GET = route(async () => {
  await requirePermission("roles.manage");
  return ok(await listPermissions());
});
