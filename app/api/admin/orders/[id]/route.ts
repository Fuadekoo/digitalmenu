import { ok, route } from "@/lib/api/http";
import { requirePermission } from "@/lib/api/guards";
import { getOrder } from "@/lib/services/orders";

export const GET = route<{ id: string }>(async (_req, { params }) => {
  const staff = await requirePermission("orders.view", "orders.view_all");
  return ok(await getOrder(staff, (await params).id));
});
