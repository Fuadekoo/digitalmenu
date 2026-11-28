import { ok, route } from "@/lib/api/http";
import { requirePermission } from "@/lib/api/guards";
import { rejectOrder } from "@/lib/services/orders";

export const POST = route<{ id: string }>(async (_req, { params }) => {
  const staff = await requirePermission("orders.manage");
  return ok(await rejectOrder(staff, (await params).id));
});
