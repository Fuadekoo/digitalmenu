import type { NextRequest } from "next/server";
import { ok, parseJson, route } from "@/lib/api/http";
import { markReadSchema } from "@/lib/zodSchema";
import { assertCustomerAccess } from "@/lib/services/customer";
import {
  listTableNotifications,
  markTableNotificationsRead,
} from "@/lib/services/notifications";

type Params = { tid: string };

const passcodeOf = (req: NextRequest) =>
  req.headers.get("x-table-passcode") ?? "";

/** GET /api/tables/:tid/notifications  (header: x-table-passcode) */
export const GET = route<Params>(async (req, { params }) => {
  const { tid } = await params;
  await assertCustomerAccess(passcodeOf(req), tid);
  return ok(await listTableNotifications(tid));
});

/** PATCH { ids } | { all: true }  (header: x-table-passcode) */
export const PATCH = route<Params>(async (req, { params }) => {
  const { tid } = await params;
  await assertCustomerAccess(passcodeOf(req), tid);
  return ok(
    await markTableNotificationsRead(tid, await parseJson(req, markReadSchema))
  );
});
