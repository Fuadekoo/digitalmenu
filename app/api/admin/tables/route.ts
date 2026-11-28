import { created, ok, parseJson, parseQuery, route } from "@/lib/api/http";
import { requireAdmin } from "@/lib/api/guards";
import { listQuerySchema, tableSchema } from "@/lib/zodSchema";
import { createTable, listTables } from "@/lib/services/staff";

export const GET = route(async (req) => {
  await requireAdmin();
  return ok(await listTables(parseQuery(req, listQuerySchema)));
});

export const POST = route(async (req) => {
  await requireAdmin();
  return created(await createTable(await parseJson(req, tableSchema)));
});
