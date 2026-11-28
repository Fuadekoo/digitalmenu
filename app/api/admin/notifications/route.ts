import { ok, parseJson, route } from "@/lib/api/http";
import { requireStaff } from "@/lib/api/guards";
import { markReadSchema } from "@/lib/zodSchema";
import {
  listUserNotifications,
  markUserNotificationsRead,
} from "@/lib/services/notifications";

export const GET = route(async () => {
  const admin = await requireStaff();
  return ok(await listUserNotifications(admin.id));
});

/** PATCH { ids: string[] } | { all: true } */
export const PATCH = route(async (req) => {
  const admin = await requireStaff();
  return ok(
    await markUserNotificationsRead(admin.id, await parseJson(req, markReadSchema))
  );
});
