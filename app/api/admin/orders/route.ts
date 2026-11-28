import { created, ok, parseJson, parseQuery, route } from "@/lib/api/http";
import { requirePermission } from "@/lib/api/guards";
import { orderListQuerySchema, staffOrderSchema } from "@/lib/zodSchema";
import { createStaffOrder, listOrders } from "@/lib/services/orders";

/**
 * GET /api/admin/orders?page&pageSize&search&status&paymentStatus
 * Without "orders.view_all", only orders for the user's own tables are returned.
 */
export const GET = route(async (req) => {
  const staff = await requirePermission("orders.view", "orders.view_all");
  return ok(await listOrders(staff, parseQuery(req, orderListQuerySchema)));
});

/** POST { tableId, clientName?, phone?, note?, items } — an order taken by staff. */
export const POST = route(async (req) => {
  const staff = await requirePermission("orders.create");
  return created(await createStaffOrder(staff, await parseJson(req, staffOrderSchema)));
});
