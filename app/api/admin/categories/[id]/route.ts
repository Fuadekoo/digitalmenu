import { ok, parseForm, route } from "@/lib/api/http";
import { requireAdmin } from "@/lib/api/guards";
import { categorySchema } from "@/lib/zodSchema";
import { deleteCategory, updateCategory } from "@/lib/services/catalog";

type Params = { id: string };

export const PATCH = route<Params>(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  const { data, files } = await parseForm(req, categorySchema);
  return ok(await updateCategory(id, data, files.photo));
});

export const DELETE = route<Params>(async (_req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  await deleteCategory(id);
  return ok({ id });
});
