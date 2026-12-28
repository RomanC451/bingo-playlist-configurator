import { NextResponse } from "next/server";
import { internalError } from "@/lib/api-errors";
import { currentAmbassadorId } from "@/lib/ambassadors/session";
import { pushConfig } from "@/lib/push/config";
import { removePushSubscription, savePushSubscription } from "@/lib/push/store";
import { parsePushEndpoint, parsePushSubscription, readJsonBody } from "@/lib/push/subscription";

export async function POST(request: Request) {
  const ambassadorId = await currentAmbassadorId();
  if (!ambassadorId) return internalError("Sign in as an ambassador.", 401);
  if (!pushConfig()) return internalError("Push notifications are not configured.", 503);

  const input = parsePushSubscription(await readJsonBody(request));
  if (!input) return internalError("Invalid push subscription.", 400);

  try {
    const subscribed = await savePushSubscription(input, { userId: null, ambassadorId });
    return NextResponse.json({ subscribed });
  } catch (err) {
    console.error(err);
    return internalError("Could not save the push subscription.");
  }
}

export async function DELETE(request: Request) {
  const ambassadorId = await currentAmbassadorId();
  if (!ambassadorId) return internalError("Sign in as an ambassador.", 401);

  const endpoint = parsePushEndpoint(await readJsonBody(request));
  if (!endpoint) return internalError("Invalid push subscription.", 400);

  try {
    await removePushSubscription(endpoint, { userId: null, ambassadorId });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error(err);
    return internalError("Could not remove the push subscription.");
  }
}
