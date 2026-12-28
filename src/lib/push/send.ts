import { after } from "next/server";
import { sendNotification, WebPushError } from "web-push";
import { ambassadorOrganizerUserIds } from "@/lib/ambassadors/organizer";
import { prisma } from "@/lib/db";
import { pushConfig, type PushConfig } from "./config";
import { planDeliveries, type PushDelivery } from "./dispatch";
import type { PushEvent } from "./events";

const subscriptionSelect = { endpoint: true, p256dh: true, auth: true, locale: true } as const;

const directory = {
  organizerUserIds: ambassadorOrganizerUserIds,
  subscriptionsForUsers: (userIds: string[]) =>
    prisma.pushSubscription.findMany({ where: { userId: { in: userIds } }, select: subscriptionSelect }),
  subscriptionsForAmbassador: (ambassadorId: string) =>
    prisma.pushSubscription.findMany({ where: { ambassadorId }, select: subscriptionSelect }),
};

async function deliver(config: PushConfig, delivery: PushDelivery) {
  const { subscription, message } = delivery;
  try {
    await sendNotification(
      { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
      JSON.stringify(message),
      {
        vapidDetails: config,
        TTL: 60 * 60 * 24,
        urgency: "normal",
        timeout: 10_000,
      },
    );
  } catch (err) {
    if (err instanceof WebPushError && (err.statusCode === 404 || err.statusCode === 410)) {
      await prisma.pushSubscription.deleteMany({ where: { endpoint: subscription.endpoint } });
      return;
    }
    console.error("Push notification failed", err);
  }
}

export async function deliverPushEvents(events: PushEvent[]) {
  const config = pushConfig();
  if (!config || events.length === 0) return;
  const deliveries = await planDeliveries(events, directory);
  await Promise.all(deliveries.map((delivery) => deliver(config, delivery)));
}

/** Sends after the response is finished; does nothing when VAPID keys are not configured. */
export function notifyAfterResponse(events: PushEvent[]) {
  if (events.length === 0 || !pushConfig()) return;
  after(async () => {
    try {
      await deliverPushEvents(events);
    } catch (err) {
      console.error("Push notifications failed", err);
    }
  });
}
