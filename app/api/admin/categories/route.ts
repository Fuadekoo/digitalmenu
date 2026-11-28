import { created, ok, parseForm, parseQuery, route } from "@/lib/api/http";
import { requirePermission } from "@/lib/api/guards";
import { categorySchema, listQuerySchema } from "@/lib/zodSchema";
import { categoryOptions, createCategory, listCategories } from "@/lib/services/catalog";

/** GET /api/admin/categories?page&pageSize&search  |  ?options=true for a lightweight list */
export const GET = route(async (req) => {
  await requirePermission("menu.manage");
  if (req.nextUrl.searchParams.get("options") === "true") {
    return ok(await categoryOptions());
  }
  return ok(await listCategories(parseQuery(req, listQuerySchema)));
});

/** POST /api/admin/categories (multipart: cname, photo?) */
export const POST = route(async (req) => {
  await requirePermission("menu.manage");
  const { data, files } = await parseForm(req, categorySchema);
  return created(await createCategory(data, files.photo));
});
