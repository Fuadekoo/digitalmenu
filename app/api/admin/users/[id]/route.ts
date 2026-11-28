import { ok, parseJson, route } from "@/lib/api/http";
import { requirePermission } from "@/lib/api/guards";
import { userUpdateSchema } from "@/lib/zodSchema";
import { deleteUser, updateUser } from "@/lib/services/users";

type Params = { id: string };

/** PATCH { username, phone, roleId, isActive, password? } — empty password keeps the current one. */
export const PATCH = route<Params>(async (req, { params }) => {
  const staff = await requirePermission("staff.manage");
  const { id } = await params;
  return ok(await updateUser(id, await parseJson(req, userUpdateSchema), staff.id));
});

export const DELETE = route<Params>(async (_req, { params }) => {
  const staff = await requirePermission("staff.manage");
  const { id } = await params;
  await deleteUser(id, staff.id);
  return ok({ id });
});
