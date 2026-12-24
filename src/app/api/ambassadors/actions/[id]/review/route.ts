import { NextResponse } from "next/server";
import { z } from "zod";
import { internalError } from "@/lib/api-errors";
import { requireAuth } from "@/lib/api-auth";
import { pointsForAction } from "@/lib/ambassadors/scoring";
import { prisma } from "@/lib/db";

type RouteContext = { params: Promise<{ id: string }> };

const reviewSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: z.string().trim().max(500).optional(),
});

export async function POST(request: Request, context: RouteContext) {
  const { session, error } = await requireAuth();
  if (error) return error;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return internalError("Choose approve or reject.", 400);
  }

  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) return internalError("Choose approve or reject.", 400);

  try {
    const action = await prisma.ambassadorAction.findUnique({
      where: { id },
      select: { id: true, status: true, type: true },
    });
    if (!action) return internalError("Action not found.", 404);
    if (action.status !== "PENDING") return internalError("This action was already reviewed.", 409);

    await prisma.ambassadorAction.update({
      where: { id },
      data: {
        status: parsed.data.status,
        points: parsed.data.status === "APPROVED" ? pointsForAction(action.type) : 0,
        reviewNote: parsed.data.reviewNote || null,
        reviewedAt: new Date(),
        reviewedByUserId: session!.user!.id,
      },
    });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error(err);
    return internalError("Could not review the action.");
  }
}
