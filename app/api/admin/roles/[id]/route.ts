import { ok, parseJson, route } from "@/lib/api/http";
import { requirePermission } from "@/lib/api/guards";
import { roleSchema } from "@/lib/zodSchema";
import { deleteRole, updateRole } from "@/lib/services/roles";

type Params = { id: string };

export const PATCH = route<Params>(async (req, { params }) => {
  await requirePermission("roles.manage");
  const { id } = await params;
  return ok(await updateRole(id, await parseJson(req, roleSchema)));
});

export const DELETE = route<Params>(async (_req, { params }) => {
  await requirePermission("roles.manage");
  const { id } = await params;
  await deleteRole(id);
  return ok({ id });
});
