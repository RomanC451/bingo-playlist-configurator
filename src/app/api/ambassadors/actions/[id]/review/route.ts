import { NextResponse } from "next/server";
import { z } from "zod";
import { internalError } from "@/lib/api-errors";
import { fingerprintProof, proofConflicts } from "@/lib/ambassadors/duplicates";
import { requireAmbassadorOrganizer } from "@/lib/ambassadors/organizer";
import { pointsForAction } from "@/lib/ambassadors/scoring";
import { prisma } from "@/lib/db";

type RouteContext = { params: Promise<{ id: string }> };

const reviewSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: z.string().trim().max(500).optional(),
});

export async function POST(request: Request, context: RouteContext) {
  const { session, error } = await requireAmbassadorOrganizer();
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
      select: {
        id: true,
        status: true,
        type: true,
        participantId: true,
        ambassadorId: true,
        editionId: true,
        proofHash: true,
        proofUrl: true,
        proofImage: true,
      },
    });
    if (!action) return internalError("Action not found.", 404);
    if (
      action.type === "PARTICIPANT" &&
      parsed.data.status === "APPROVED" &&
      !action.participantId
    ) {
      return internalError("Credit this participant again from the registration list.", 409);
    }

    const hash = action.type === "PARTICIPANT" ? null : fingerprintProof(action);
    const conflict = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Ambassador" WHERE id = ${action.ambassadorId} FOR UPDATE`;
      if (parsed.data.status === "APPROVED" && action.type !== "PARTICIPANT") {
        const existing = await tx.ambassadorAction.findMany({
          where: {
            ambassadorId: action.ambassadorId,
            editionId: action.editionId,
            status: { in: ["PENDING", "APPROVED"] },
            type: { not: "PARTICIPANT" },
            id: { not: action.id },
          },
          select: { id: true, proofHash: true, proofUrl: true, proofImage: true },
        });
        if (proofConflicts({ proofHash: hash, proofUrl: action.proofUrl }, existing)) {
          return true;
        }
      }

      await tx.ambassadorAction.update({
        where: { id },
        data: {
          status: parsed.data.status,
          points: parsed.data.status === "APPROVED" ? pointsForAction(action.type) : 0,
          proofHash: hash ?? action.proofHash,
          participantId:
            action.type === "PARTICIPANT" && parsed.data.status === "REJECTED"
              ? null
              : action.participantId,
          reviewNote: parsed.data.reviewNote || null,
          reviewedAt: new Date(),
          reviewedByUserId: session!.user!.id,
        },
      });
      return false;
    });
    if (conflict) {
      return internalError("That screenshot or post link is already waiting or approved.", 409);
    }
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error(err);
    return internalError("Could not review the action.");
  }
}
