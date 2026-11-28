import { ok, parseForm, route } from "@/lib/api/http";
import { requirePermission } from "@/lib/api/guards";
import { productSchema } from "@/lib/zodSchema";
import { deleteProduct, getProduct, updateProduct } from "@/lib/services/catalog";

type Params = { id: string };

export const GET = route<Params>(async (_req, { params }) => {
  await requirePermission("menu.manage");
  return ok(await getProduct((await params).id));
});

/** PATCH multipart: product fields + optional new photo (existing photo is kept otherwise) */
export const PATCH = route<Params>(async (req, { params }) => {
  await requirePermission("menu.manage");
  const { id } = await params;
  const { data, files } = await parseForm(req, productSchema);
  return ok(await updateProduct(id, data, files.photo));
});

export const DELETE = route<Params>(async (_req, { params }) => {
  await requirePermission("menu.manage");
  const { id } = await params;
  await deleteProduct(id);
  return ok({ id });
});
