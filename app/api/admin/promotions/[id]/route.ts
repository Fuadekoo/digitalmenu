import { ok, parseForm, route } from "@/lib/api/http";
import { requirePermission } from "@/lib/api/guards";
import { promotionSchema } from "@/lib/zodSchema";
import { deletePromotion, updatePromotion } from "@/lib/services/catalog";
import { pushToAllGuests } from "@/lib/services/push";

type Params = { id: string };

export const PATCH = route<Params>(async (req, { params }) => {
  await requirePermission("menu.manage");
  const { id } = await params;
  const { data, files } = await parseForm(req, promotionSchema);
  const { notify, ...input } = data;
  const promotion = await updatePromotion(id, input, files.photo);
  if (notify) {
    pushToAllGuests({
      title: promotion.title ?? "Promotion updated",
      body: promotion.description ?? "Check out our latest offer!",
    });
  }
  return ok(promotion);
});

export const DELETE = route<Params>(async (_req, { params }) => {
  await requirePermission("menu.manage");
  const { id } = await params;
  await deletePromotion(id);
  return ok({ id });
});
