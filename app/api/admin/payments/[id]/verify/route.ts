import { ok, parseJson, route } from "@/lib/api/http";
import { requirePermission } from "@/lib/api/guards";
import { verifyPaymentSchema } from "@/lib/zodSchema";
import { verifyPayment } from "@/lib/services/payments";

/** POST { approve: boolean } — approve or reject a guest's bank receipt. */
export const POST = route<{ id: string }>(async (req, { params }) => {
  const staff = await requirePermission("payments.verify");
  const { approve } = await parseJson(req, verifyPaymentSchema);
  return ok(await verifyPayment(staff, (await params).id, approve));
});
