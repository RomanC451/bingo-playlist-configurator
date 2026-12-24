import { NextResponse } from "next/server";
import { z } from "zod";
import { internalError } from "@/lib/api-errors";
import { requireAuth } from "@/lib/api-auth";
import { pointsForAction } from "@/lib/ambassadors/scoring";
import { prisma } from "@/lib/db";

const participantSchema = z.object({
  ambassadorId: z.string().min(1),
  editionId: z.string().min(1),
  participantName: z.string().trim().min(1).max(120),
});

export async function POST(request: Request) {
  const { session, error } = await requireAuth();
  if (error) return error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return internalError("Enter the participant name.", 400);
  }

  const parsed = participantSchema.safeParse(body);
  if (!parsed.success) return internalError("Choose an ambassador and enter the participant name.", 400);

  try {
    const [ambassador, edition] = await Promise.all([
      prisma.ambassador.findUnique({
        where: { id: parsed.data.ambassadorId },
        select: { id: true, status: true, code: true },
      }),
      prisma.bingoEdition.findUnique({
        where: { id: parsed.data.editionId },
        select: { id: true },
      }),
    ]);
    if (!ambassador || ambassador.status !== "APPROVED" || !ambassador.code) {
      return internalError("That ambassador is not ready to receive registrations.", 400);
    }
    if (!edition) return internalError("Edition not found.", 404);

    const duplicate = await prisma.ambassadorAction.findFirst({
      where: {
        ambassadorId: ambassador.id,
        editionId: edition.id,
        type: "PARTICIPANT",
        participantName: { equals: parsed.data.participantName, mode: "insensitive" },
        status: { not: "REJECTED" },
      },
      select: { id: true },
    });
    if (duplicate) return internalError("That participant is already credited to this ambassador.", 409);

    const action = await prisma.ambassadorAction.create({
      data: {
        ambassadorId: ambassador.id,
        editionId: edition.id,
        type: "PARTICIPANT",
        status: "APPROVED",
        points: pointsForAction("PARTICIPANT"),
        participantName: parsed.data.participantName,
        reviewedAt: new Date(),
        reviewedByUserId: session!.user!.id,
      },
      select: { id: true },
    });
    return NextResponse.json({ id: action.id }, { status: 201 });
  } catch (err) {
    console.error(err);
    return internalError("Could not credit the registration.");
  }
}
