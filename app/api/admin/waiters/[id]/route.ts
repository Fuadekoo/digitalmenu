import { ok, parseJson, route } from "@/lib/api/http";
import { requireAdmin } from "@/lib/api/guards";
import { waiterSchema } from "@/lib/zodSchema";
import { deleteWaiter, updateWaiter } from "@/lib/services/staff";

type Params = { id: string };

export const PATCH = route<Params>(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  return ok(await updateWaiter(id, await parseJson(req, waiterSchema)));
});

export const DELETE = route<Params>(async (_req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  await deleteWaiter(id);
  return ok({ id });
});
