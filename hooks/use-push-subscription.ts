"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api-client";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

type Status = "unsupported" | "loading" | "subscribed" | "unsubscribed" | "denied";

/**
 * Registers /sw.js and manages the browser's Web Push subscription.
 * The subscription is stored server-side via POST /api/push/subscribe.
 */
export function usePushSubscription() {
  const [status, setStatus] = useState<Status>("loading");

  useEffect(() => {
    const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !vapidKey) {
      setStatus("unsupported");
      return;
    }
    if (Notification.permission === "denied") {
      setStatus("denied");
      return;
    }
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setStatus(sub ? "subscribed" : "unsubscribed"))
      .catch(() => setStatus("unsupported"));
  }, []);

  const subscribe = useCallback(async () => {
    setStatus("loading");
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
        }));
      await api.post("/api/push/subscribe", sub.toJSON());
      setStatus("subscribed");
      return true;
    } catch (error) {
      setStatus(Notification.permission === "denied" ? "denied" : "unsubscribed");
      throw error;
    }
  }, []);

  const unsubscribe = useCallback(async () => {
    setStatus("loading");
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    await sub?.unsubscribe();
    await api.delete("/api/push/subscribe").catch(() => undefined);
    setStatus("unsubscribed");
  }, []);

  return { status, subscribe, unsubscribe };
}
