import { isIP } from "net";
import { z } from "zod";

const subscriptionSchema = z.object({
  subscription: z.object({
    endpoint: z.string().max(2000),
    keys: z.object({
      p256dh: z.string().min(1).max(200),
      auth: z.string().min(1).max(100),
    }),
  }),
  locale: z.string().max(10).optional(),
  sync: z.boolean().optional(),
});

export type PushSubscriptionInput = z.infer<typeof subscriptionSchema>;

/** The server posts to this URL, so only public HTTPS push services are accepted. */
export function isAllowedPushEndpoint(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password) return false;
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (isIP(host) !== 0) return false;
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    return false;
  }
  return host.includes(".");
}

export function parsePushSubscription(body: unknown): PushSubscriptionInput | null {
  const parsed = subscriptionSchema.safeParse(body);
  if (!parsed.success || !isAllowedPushEndpoint(parsed.data.subscription.endpoint)) return null;
  return parsed.data;
}

export function parsePushEndpoint(body: unknown): string | null {
  const parsed = z.object({ endpoint: z.string().max(2000) }).safeParse(body);
  return parsed.success ? parsed.data.endpoint : null;
}

type Owner = { userId: string | null; ambassadorId: string | null };

/**
 * A page load re-syncs an existing browser subscription without taking it over from
 * another account that shares the browser; an explicit opt-in always takes it over.
 */
export function canClaimSubscription(existing: Owner | null, owner: Owner, explicit: boolean): boolean {
  if (explicit || !existing) return true;
  if (!existing.userId && !existing.ambassadorId) return true;
  return existing.userId === owner.userId && existing.ambassadorId === owner.ambassadorId;
}

export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
