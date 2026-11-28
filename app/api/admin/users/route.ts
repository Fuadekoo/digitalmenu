import { created, ok, parseJson, parseQuery, route } from "@/lib/api/http";
import { requirePermission } from "@/lib/api/guards";
import { userCreateSchema, userListQuerySchema } from "@/lib/zodSchema";
import { createUser, listUsers, waiterOptions } from "@/lib/services/users";

/**
 * GET /api/admin/users?page&pageSize&search&roleId
 * GET /api/admin/users?options=true — active staff for the waiter picker
 */
export const GET = route(async (req) => {
  if (req.nextUrl.searchParams.get("options") === "true") {
    await requirePermission("tables.manage", "staff.manage");
    return ok(await waiterOptions());
  }
  await requirePermission("staff.manage");
  return ok(await listUsers(parseQuery(req, userListQuerySchema)));
});

/** POST { username, phone, roleId, password, isActive } — password is stored as a bcrypt hash. */
export const POST = route(async (req) => {
  await requirePermission("staff.manage");
  return created(await createUser(await parseJson(req, userCreateSchema)));
});
