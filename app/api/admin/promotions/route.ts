import { badRequest, created, ok, parseForm, parseQuery, route } from "@/lib/api/http";
import { requirePermission } from "@/lib/api/guards";
import { listQuerySchema, promotionSchema } from "@/lib/zodSchema";
import { createPromotion, listPromotions } from "@/lib/services/catalog";
import { pushToAllGuests } from "@/lib/services/push";

export const GET = route(async (req) => {
  await requirePermission("menu.manage");
  return ok(await listPromotions(parseQuery(req, listQuerySchema)));
});

/** POST multipart: title, description?, photo, notify? (push to subscribed guests) */
export const POST = route(async (req) => {
  await requirePermission("menu.manage");
  const { data, files } = await parseForm(req, promotionSchema);
  if (!files.photo) throw badRequest("A promotion image is required");
  const { notify, ...input } = data;
  const promotion = await createPromotion(input, files.photo);
  if (notify) {
    pushToAllGuests({
      title: promotion.title ?? "New promotion",
      body: promotion.description ?? "Check out our latest offer!",
    });
  }
  return created(promotion);
});
