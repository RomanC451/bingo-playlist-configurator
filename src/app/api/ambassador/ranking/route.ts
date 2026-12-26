import { NextResponse } from "next/server";
import { internalError } from "@/lib/api-errors";
import { ambassadorRanking } from "@/lib/ambassadors/queries";
import { currentAmbassadorId } from "@/lib/ambassadors/session";

export async function GET() {
  const ambassadorId = await currentAmbassadorId();
  if (!ambassadorId) return internalError("Sign in as an ambassador.", 401);

  try {
    const ranking = await ambassadorRanking(ambassadorId);
    return NextResponse.json({ ranking });
  } catch (err) {
    console.error(err);
    return internalError("Could not load the ranking.");
  }
}
