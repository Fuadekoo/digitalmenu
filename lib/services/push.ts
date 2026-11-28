import "server-only";
import webpush, { WebPushError } from "web-push";
import prisma from "@/lib/db";

type PushPayload = { title: string; body: string; url?: string };

let configured: boolean | null = null;

/** Configure VAPID lazily so a missing key never crashes the app at import time. */
function ensureConfigured() {
  if (configured !== null) return configured;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) {
    console.warn("[push] VAPID keys are not set; push notifications are disabled.");
    configured = false;
    return false;
  }
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || `mailto:admin@${process.env.DOMAIN_NAME?.replace(/^https?:\/\//, "") || "localhost"}`,
    publicKey,
    privateKey
  );
  configured = true;
  return true;
}

export async function saveSubscription(
  ownerId: string,
  type: "guest" | "staff",
  sub: { endpoint: string; keys: { auth: string; p256dh: string } }
) {
  await prisma.subscription.upsert({
    where: { guestId: ownerId },
    update: {
      type,
      endpoint: sub.endpoint,
      keysAuth: sub.keys.auth,
      keysP256dh: sub.keys.p256dh,
    },
    create: {
      guestId: ownerId,
      type,
      endpoint: sub.endpoint,
      keysAuth: sub.keys.auth,
      keysP256dh: sub.keys.p256dh,
    },
  });
}

export async function removeSubscription(ownerId: string) {
  await prisma.subscription.deleteMany({ where: { guestId: ownerId } });
}

type StoredSubscription = Awaited<ReturnType<typeof prisma.subscription.findMany>>[number];

async function deliver(subs: StoredSubscription[], payload: PushPayload) {
  if (!ensureConfigured() || subs.length === 0) return { sent: 0, failed: 0 };

  const body = JSON.stringify({ icon: "/logo.png", ...payload });
  const results = await Promise.allSettled(
    subs.map((s) =>
      webpush.sendNotification(
        { endpoint: s.endpoint, keys: { auth: s.keysAuth, p256dh: s.keysP256dh } },
        body
      )
    )
  );

  // Remove subscriptions the push service reports as gone.
  const expired = results
    .map((r, i) =>
      r.status === "rejected" &&
      r.reason instanceof WebPushError &&
      (r.reason.statusCode === 404 || r.reason.statusCode === 410)
        ? subs[i].id
        : null
    )
    .filter((id): id is string => id !== null);
  if (expired.length) {
    await prisma.subscription.deleteMany({ where: { id: { in: expired } } });
  }

  const failed = results.filter((r) => r.status === "rejected").length;
  return { sent: results.length - failed, failed };
}

/** Fire-and-forget helpers: push failures must never break the main request. */
function safe(p: Promise<unknown>) {
  p.catch((e) => console.error("[push] delivery failed:", e));
}

export function pushToGuest(guestId: string | null | undefined, payload: PushPayload) {
  if (!guestId) return;
  safe(prisma.subscription.findMany({ where: { guestId } }).then((s) => deliver(s, payload)));
}

/** Subscription owner key for a staff member. */
export const staffSubscriber = (userId: string) => `staff_${userId}`;

export function pushToStaff(userIds: string[], payload: PushPayload) {
  if (userIds.length === 0) return;
  safe(
    prisma.subscription
      .findMany({ where: { guestId: { in: userIds.map(staffSubscriber) } } })
      .then((s) => deliver(s, payload))
  );
}

export function pushToAllGuests(payload: PushPayload) {
  safe(prisma.subscription.findMany({ where: { type: "guest" } }).then((s) => deliver(s, payload)));
}
