import { badRequest, created, ok, parseForm, parseQuery, route } from "@/lib/api/http";
import { requirePermission } from "@/lib/api/guards";
import { listQuerySchema, productSchema } from "@/lib/zodSchema";
import { createProduct, listProducts } from "@/lib/services/catalog";

export const GET = route(async (req) => {
  await requirePermission("menu.manage");
  return ok(await listProducts(parseQuery(req, listQuerySchema)));
});

/** POST multipart: product fields + photo */
export const POST = route(async (req) => {
  await requirePermission("menu.manage");
  const { data, files } = await parseForm(req, productSchema);
  if (!files.photo) throw badRequest("A product photo is required");
  return created(await createProduct(data, files.photo));
});
