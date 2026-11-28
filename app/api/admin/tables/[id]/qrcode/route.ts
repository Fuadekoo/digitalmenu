import { ok, route } from "@/lib/api/http";
import { requireAdmin } from "@/lib/api/guards";
import { getTableQrUrl } from "@/lib/services/staff";

/** GET /api/admin/tables/:id/qrcode -> { url } (the link encoded in the QR code) */
export const GET = route<{ id: string }>(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  return ok({ url: await getTableQrUrl(id, req.nextUrl.origin) });
});
