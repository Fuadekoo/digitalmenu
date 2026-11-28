import { created, ok, parseJson, route } from "@/lib/api/http";
import { getGuestId, requireGuestId } from "@/lib/api/guards";
import { createOrderSchema } from "@/lib/zodSchema";
import { createGuestOrder, listGuestOrders } from "@/lib/services/orders";

/** GET /api/orders -> orders placed from this device (guest cookie) */
export const GET = route(async () => {
  const guestId = await getGuestId();
  return ok(guestId ? await listGuestOrders(guestId) : []);
});

/** POST /api/orders { passcode, tableId, items: [{ productId, quantity }] } */
export const POST = route(async (req) => {
  const guestId = await requireGuestId();
  const input = await parseJson(req, createOrderSchema);
  return created(await createGuestOrder(input, guestId));
});
