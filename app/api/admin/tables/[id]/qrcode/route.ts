import { ok, route } from "@/lib/api/http";
import { requirePermission } from "@/lib/api/guards";
import { getTableQrUrl } from "@/lib/services/tables";

/** GET /api/admin/tables/:id/qrcode -> { url } (the link encoded in the QR code) */
export const GET = route<{ id: string }>(async (req, { params }) => {
  await requirePermission("tables.manage");
  const { id } = await params;
  return ok({ url: await getTableQrUrl(id, req.nextUrl.origin) });
});
