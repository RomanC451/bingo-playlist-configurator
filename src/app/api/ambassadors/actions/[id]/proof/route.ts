import { internalError } from "@/lib/api-errors";
import { requireAmbassadorOrganizer } from "@/lib/ambassadors/organizer";
import { prisma } from "@/lib/db";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { error } = await requireAmbassadorOrganizer();
  if (error) return error;

  const { id } = await context.params;
  try {
    const action = await prisma.ambassadorAction.findUnique({
      where: { id },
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
