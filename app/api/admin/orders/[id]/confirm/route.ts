import { ok, route } from "@/lib/api/http";
import { requireAdmin } from "@/lib/api/guards";
import { confirmOrder } from "@/lib/services/orders";

export const POST = route<{ id: string }>(async (_req, { params }) => {
  const admin = await requireAdmin();
  return ok(await confirmOrder((await params).id, admin.id));
});
