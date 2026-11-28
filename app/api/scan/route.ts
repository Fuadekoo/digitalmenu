import { badRequest, ok, parseJson, route } from "@/lib/api/http";
import { getGuestId } from "@/lib/api/guards";
import { scanSchema } from "@/lib/zodSchema";
import { resolveScan } from "@/lib/services/customer";

/** POST /api/scan { url } -> { redirectUrl } */
export const POST = route(async (req) => {
  const { url } = await parseJson(req, scanSchema);
  const result = await resolveScan(url, await getGuestId(), req.nextUrl.host);
  if (!result.ok) throw badRequest(result.message);
  return ok({ redirectUrl: result.redirectUrl });
});
