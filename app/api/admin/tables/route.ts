import { created, ok, parseJson, parseQuery, route } from "@/lib/api/http";
import { requirePermission } from "@/lib/api/guards";
import { listQuerySchema, tableSchema } from "@/lib/zodSchema";
import { createTable, listTables, tableOptions } from "@/lib/services/tables";

/**
 * GET /api/admin/tables?page&pageSize&search
 * GET /api/admin/tables?options=true — tables the user may take orders for
 */
export const GET = route(async (req) => {
  if (req.nextUrl.searchParams.get("options") === "true") {
    const staff = await requirePermission("orders.create", "tables.manage");
    return ok(await tableOptions(staff.id, staff.can("orders.view_all") || staff.can("tables.manage")));
  }
  await requirePermission("tables.manage");
  return ok(await listTables(parseQuery(req, listQuerySchema)));
});

export const POST = route(async (req) => {
  await requirePermission("tables.manage");
  return created(await createTable(await parseJson(req, tableSchema)));
});
