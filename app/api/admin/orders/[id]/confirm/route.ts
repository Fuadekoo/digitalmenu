import { ok, route } from "@/lib/api/http";
import { requirePermission } from "@/lib/api/guards";
import { confirmOrder } from "@/lib/services/orders";

export const POST = route<{ id: string }>(async (_req, { params }) => {
  const staff = await requirePermission("orders.manage");
  return ok(await confirmOrder(staff, (await params).id));
});
