import { internalError } from "@/lib/api-errors";
import { currentAmbassadorId } from "@/lib/ambassadors/session";
import { prisma } from "@/lib/db";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const ambassadorId = await currentAmbassadorId();
  if (!ambassadorId) return internalError("Sign in as an ambassador.", 401);

  const { id } = await context.params;
  try {
    const ambassador = await prisma.ambassador.findUnique({
      where: { id: ambassadorId },
      select: { status: true },
    });
    if (ambassador?.status !== "APPROVED") {
      return internalError("Screenshot not found.", 404);
    }

    const action = await prisma.ambassadorAction.findFirst({
      where: { id, ambassadorId },
      select: { proofImage: true, proofMimeType: true },
    });
    if (!action?.proofImage || !action.proofMimeType) {
      return internalError("Screenshot not found.", 404);
    }
    return new Response(Buffer.from(action.proofImage), {
      headers: {
        "Content-Type": action.proofMimeType,
        "Cache-Control": "private, max-age=60",
      },
    });
  } catch (err) {
    console.error(err);
    return internalError("Could not load the screenshot.");
  }
}
