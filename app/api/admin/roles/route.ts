import { created, ok, parseJson, route } from "@/lib/api/http";
import { requirePermission } from "@/lib/api/guards";
import { roleSchema } from "@/lib/zodSchema";
import { createRole, listRoles } from "@/lib/services/roles";

/** GET — roles with their permission keys and user counts (also used by the staff form). */
export const GET = route(async () => {
  await requirePermission("roles.manage", "staff.manage");
  return ok(await listRoles());
});

/** POST { label, description?, permissions: string[] } */
export const POST = route(async (req) => {
  await requirePermission("roles.manage");
  return created(await createRole(await parseJson(req, roleSchema)));
});
