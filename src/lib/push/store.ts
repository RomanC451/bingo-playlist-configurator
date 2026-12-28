import { prisma } from "@/lib/db";
import { parseLocale } from "@/lib/i18n/locale";
import { canClaimSubscription, type PushSubscriptionInput } from "./subscription";

type Owner = { userId: string; ambassadorId: null } | { userId: null; ambassadorId: string };

/** Returns whether this browser now receives pushes for the owner. */
export async function savePushSubscription(input: PushSubscriptionInput, owner: Owner): Promise<boolean> {
  const { endpoint, keys } = input.subscription;
  const existing = await prisma.pushSubscription.findUnique({
    where: { endpoint },
    select: { userId: true, ambassadorId: true },
  });
  if (!canClaimSubscription(existing, owner, !input.sync)) return false;

  const data = {
    p256dh: keys.p256dh,
    auth: keys.auth,
    locale: owner.ambassadorId ? "ro" : parseLocale(input.locale),
    userId: owner.userId,
    ambassadorId: owner.ambassadorId,
  };
  await prisma.pushSubscription.upsert({
    where: { endpoint },
    create: { endpoint, ...data },
    update: data,
  });
  return true;
}

export async function removePushSubscription(endpoint: string, owner: Owner) {
  await prisma.pushSubscription.deleteMany({
    where: owner.userId ? { endpoint, userId: owner.userId } : { endpoint, ambassadorId: owner.ambassadorId },
  });
}
