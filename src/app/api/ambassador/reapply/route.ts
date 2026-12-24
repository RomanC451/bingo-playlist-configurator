import { NextResponse } from "next/server";
import { internalError } from "@/lib/api-errors";
import { currentAmbassadorId } from "@/lib/ambassadors/session";
import { prisma } from "@/lib/db";

export async function POST() {
  const ambassadorId = await currentAmbassadorId();
  if (!ambassadorId) return internalError("Sign in as an ambassador.", 401);

  try {
    const ambassador = await prisma.ambassador.findUnique({
      where: { id: ambassadorId },
      select: { status: true },
    });
    if (!ambassador) return internalError("Sign in as an ambassador.", 401);
    if (ambassador.status !== "REJECTED") {
      return internalError("Only a rejected signup can request access again.", 409);
    }

    await prisma.ambassador.update({
      where: { id: ambassadorId },
      data: {
        status: "PENDING",
        reviewNote: null,
        reviewedAt: null,
        reviewedByUserId: null,
      },
    });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error(err);
    return internalError("Could not request access again.");
  }
}
