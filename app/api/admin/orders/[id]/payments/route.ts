import { ok, parseForm, route } from "@/lib/api/http";
import { requirePermission } from "@/lib/api/guards";
import { paymentSchema } from "@/lib/zodSchema";
import { recordPayment } from "@/lib/services/payments";

/**
 * POST multipart: method ("cash" | "bank_transfer"), amount?, reference?, note?,
 * receipt (image file — required for bank_transfer). Amount defaults to the
 * remaining balance.
 */
export const POST = route<{ id: string }>(async (req, { params }) => {
  const staff = await requirePermission("payments.record");
  const { data, files } = await parseForm(req, paymentSchema);
  return ok(await recordPayment(staff, (await params).id, data, files.receipt));
});
