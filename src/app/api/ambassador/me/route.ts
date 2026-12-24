import { NextResponse } from "next/server";
import { internalError } from "@/lib/api-errors";
import { ambassadorDashboard } from "@/lib/ambassadors/queries";
import { currentAmbassadorId } from "@/lib/ambassadors/session";

export async function GET(request: Request) {
  const ambassadorId = await currentAmbassadorId();
  if (!ambassadorId) return internalError("Sign in as an ambassador.", 401);

  const editionId = new URL(request.url).searchParams.get("editionId");

  try {
    const dashboard = await ambassadorDashboard(ambassadorId, editionId);
    if (!dashboard) return internalError("Sign in as an ambassador.", 401);
    return NextResponse.json(dashboard);
  } catch (err) {
    console.error(err);
    return internalError("Could not load the ambassador page.");
  }
}
