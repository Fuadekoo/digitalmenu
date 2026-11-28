import { z } from "zod";
import { ok, parseForm, route } from "@/lib/api/http";
import { requireGuestId } from "@/lib/api/guards";
import { submitGuestReceipt } from "@/lib/services/payments";

const receiptSchema = z.object({
  reference: z.string().trim().max(100).optional().transform((v) => v || undefined),
  note: z.string().trim().max(500).optional().transform((v) => v || undefined),
  bankAccountId: z.string().trim().optional().transform((v) => v || undefined),
});

/**
 * POST /api/orders/:id/receipt — multipart: receipt (image), bankAccountId, reference?, note?
 * A guest attaches their bank-transfer receipt to an order placed from this device.
 */
export const POST = route<{ id: string }>(async (req, { params }) => {
  const guestId = await requireGuestId();
  const { data, files } = await parseForm(req, receiptSchema);
  return ok(await submitGuestReceipt(guestId, (await params).id, data, files.receipt));
});
