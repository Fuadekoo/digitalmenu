import { auth } from "@/lib/auth";
import { ok, parseJson, route } from "@/lib/api/http";
import { requireGuestId } from "@/lib/api/guards";
import { pushSubscriptionSchema } from "@/lib/zodSchema";
import { removeSubscription, saveSubscription } from "@/lib/services/push";

/** Admins subscribe under their user id, guests under their guest cookie. */
async function owner() {
  const session = await auth();
  if (session?.user?.role === "admin") {
    return { id: `admin_${session.user.id}`, type: "admin" as const };
  }
  return { id: await requireGuestId(), type: "guest" as const };
}

/** POST a PushSubscription JSON ({ endpoint, keys: { auth, p256dh } }) */
export const POST = route(async (req) => {
  const sub = await parseJson(req, pushSubscriptionSchema);
  const { id, type } = await owner();
  await saveSubscription(id, type, sub);
  return ok({ subscribed: true });
});

export const DELETE = route(async () => {
  const { id } = await owner();
  await removeSubscription(id);
  return ok({ subscribed: false });
});
