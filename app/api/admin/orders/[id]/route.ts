import { ok, route } from "@/lib/api/http";
import { requireAdmin } from "@/lib/api/guards";
import { getOrder } from "@/lib/services/orders";

export const GET = route<{ id: string }>(async (_req, { params }) => {
  await requireAdmin();
  return ok(await getOrder((await params).id));
});
