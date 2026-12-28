import { recipientsFor, type PushEvent } from "./events";
import { ambassadorMessage, organizerMessage, type PushMessage } from "./messages";

export type StoredPushSubscription = {
  endpoint: string;
  p256dh: string;
  auth: string;
  locale: string;
};

export type PushDelivery = { subscription: StoredPushSubscription; message: PushMessage };

export type PushDirectory = {
  organizerUserIds: () => Promise<string[]>;
  subscriptionsForUsers: (userIds: string[]) => Promise<StoredPushSubscription[]>;
  subscriptionsForAmbassador: (ambassadorId: string) => Promise<StoredPushSubscription[]>;
};

/** Resolves every browser that should receive a push for these events, with its localized text. */
export async function planDeliveries(events: PushEvent[], directory: PushDirectory): Promise<PushDelivery[]> {
  const deliveries: PushDelivery[] = [];
  let organizerSubscriptions: StoredPushSubscription[] | null = null;

  for (const event of events) {
    for (const recipient of recipientsFor(event)) {
      if (recipient.to === "organizers") {
        if (!organizerSubscriptions) {
          const userIds = await directory.organizerUserIds();
          organizerSubscriptions = userIds.length > 0 ? await directory.subscriptionsForUsers(userIds) : [];
        }
        for (const subscription of organizerSubscriptions) {
          const message = organizerMessage(event, subscription.locale);
          if (message) deliveries.push({ subscription, message });
        }
      } else {
        const message = ambassadorMessage(event);
        if (!message) continue;
        for (const subscription of await directory.subscriptionsForAmbassador(recipient.ambassadorId)) {
          deliveries.push({ subscription, message });
        }
      }
    }
  }
  return deliveries;
}
