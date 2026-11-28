import { ok, parseQuery, route } from "@/lib/api/http";
import { requireAdmin } from "@/lib/api/guards";
import { orderListQuerySchema } from "@/lib/zodSchema";
import { listOrders } from "@/lib/services/orders";

/** GET /api/admin/orders?page&pageSize&search&status */
export const GET = route(async (req) => {
  await requireAdmin();
  return ok(await listOrders(parseQuery(req, orderListQuerySchema)));
});
