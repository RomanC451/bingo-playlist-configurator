"use client";

import { useEffect, useState } from "react";
import {
  pushSupported,
  registerPushServiceWorker,
  sameKey,
  urlBase64ToUint8Array,
} from "@/lib/push/browser";

export type PushState = "loading" | "hidden" | "unsupported" | "denied" | "off" | "on";

async function saveSubscription(apiPath: string, subscription: PushSubscription, locale: string, sync: boolean) {
  const response = await fetch(apiPath, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ subscription: subscription.toJSON(), locale, sync }),
  });
  if (!response.ok) throw new Error(`Push subscription failed (${response.status})`);
  const body = (await response.json()) as { subscribed?: boolean };
  return Boolean(body.subscribed);
}

/** `apiPath` stores the subscription for the signed-in organizer or ambassador. */
export function usePushNotifications(apiPath: string, locale: string) {
  const [state, setState] = useState<PushState>("loading");
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch("/api/push/key");
        const body = response.ok ? ((await response.json()) as { publicKey?: string | null }) : {};
        const key = body.publicKey ?? null;
        if (cancelled) return;
        setPublicKey(key);
        if (!key) return setState("hidden");
        if (!pushSupported()) return setState("unsupported");

        const registration = await registerPushServiceWorker();
        if (Notification.permission === "denied") return setState("denied");

        let subscription = await registration.pushManager.getSubscription();
        if (subscription && !sameKey(subscription.options.applicationServerKey, urlBase64ToUint8Array(key))) {
          await subscription.unsubscribe();
          subscription = null;
        }
        if (!subscription || Notification.permission !== "granted") {
          if (!cancelled) setState("off");
          return;
        }
        const subscribed = await saveSubscription(apiPath, subscription, locale, true);
        if (!cancelled) setState(subscribed ? "on" : "off");
      } catch (err) {
        console.error(err);
        if (!cancelled) setState("off");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [apiPath, locale]);

  async function enable() {
    if (!publicKey) return;
    setBusy(true);
    setFailed(false);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return;
      }
      const registration = await navigator.serviceWorker.ready;
      const subscription =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        }));
      setState((await saveSubscription(apiPath, subscription, locale, false)) ? "on" : "off");
    } catch (err) {
      console.error(err);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setFailed(false);
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await fetch(apiPath, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        await subscription.unsubscribe();
      }
      setState("off");
    } catch (err) {
      console.error(err);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return { state, busy, failed, enable, disable };
}
