import { ok, parseJson, route } from "@/lib/api/http";
import { requireAdmin } from "@/lib/api/guards";
import { tableSchema } from "@/lib/zodSchema";
import { deleteTable, updateTable } from "@/lib/services/staff";

type Params = { id: string };

export const PATCH = route<Params>(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  return ok(await updateTable(id, await parseJson(req, tableSchema)));
});

export const DELETE = route<Params>(async (_req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  await deleteTable(id);
  return ok({ id });
});
