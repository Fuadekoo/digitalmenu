import { created, ok, parseJson, parseQuery, route } from "@/lib/api/http";
import { requireAdmin } from "@/lib/api/guards";
import { listQuerySchema, waiterSchema } from "@/lib/zodSchema";
import { createWaiter, listWaiters, waiterOptions } from "@/lib/services/staff";

/** GET /api/admin/waiters?page&pageSize&search  |  ?options=true */
export const GET = route(async (req) => {
  await requireAdmin();
  if (req.nextUrl.searchParams.get("options") === "true") {
    return ok(await waiterOptions());
  }
  return ok(await listWaiters(parseQuery(req, listQuerySchema)));
});

export const POST = route(async (req) => {
  await requireAdmin();
  return created(await createWaiter(await parseJson(req, waiterSchema)));
});
