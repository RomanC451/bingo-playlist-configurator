import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { internalError } from "@/lib/api-errors";
import { requireAmbassadorOrganizer } from "@/lib/ambassadors/organizer";
import { normalizeParticipantName } from "@/lib/ambassadors/proof-hash";
import { approvedPoints, settleCheckpoint } from "@/lib/ambassadors/checkpoint-db";
import { pointsForAction } from "@/lib/ambassadors/scoring";
import { prisma } from "@/lib/db";
import { participantCreditEvents } from "@/lib/push/events";
import { notifyAfterResponse } from "@/lib/push/send";

const participantSchema = z.object({
  ambassadorId: z.string().min(1),
  editionId: z.string().min(1),
  participantId: z.string().min(1),
});

export async function POST(request: Request) {
  const { session, error } = await requireAmbassadorOrganizer();
  if (error) return error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return internalError("Choose a participant from the edition list.", 400);
  }

  const parsed = participantSchema.safeParse(body);
  if (!parsed.success) return internalError("Choose an ambassador and a participant from the edition list.", 400);

  try {
    const [ambassador, participant] = await Promise.all([
      prisma.ambassador.findUnique({
        where: { id: parsed.data.ambassadorId },
        select: { id: true, status: true, code: true },
      }),
      prisma.bingoEditionParticipant.findFirst({
        where: { id: parsed.data.participantId, editionId: parsed.data.editionId },
        select: { id: true, name: true, editionId: true },
      }),
    ]);
    if (!ambassador || ambassador.status !== "APPROVED" || !ambassador.code) {
      return internalError("That ambassador is not ready to receive registrations.", 400);
    }
    if (!participant) {
      return internalError("That participant is not on this edition's imported list.", 400);
    }

    const earlierCredits = await prisma.ambassadorAction.findMany({
      where: {
        editionId: participant.editionId,
        type: "PARTICIPANT",
        status: "APPROVED",
        participantId: null,
      },
      select: { participantName: true },
    });
    if (
      earlierCredits.some(
        (row) =>
          row.participantName &&
          normalizeParticipantName(row.participantName) === normalizeParticipantName(participant.name),
      )
    ) {
      return internalError("That participant is already credited to an ambassador.", 409);
    }

    const points = pointsForAction("PARTICIPANT");
    const { action, events } = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Ambassador" WHERE id = ${ambassador.id} FOR UPDATE`;
      const pointsBefore = await approvedPoints(tx, ambassador.id);
      const created = await tx.ambassadorAction.create({
        data: {
          ambassadorId: ambassador.id,
          editionId: participant.editionId,
          type: "PARTICIPANT",
          status: "APPROVED",
          points,
          participantId: participant.id,
          participantName: participant.name,
          reviewedAt: new Date(),
          reviewedByUserId: session!.user!.id,
        },
        select: { id: true },
      });
      const settled = await settleCheckpoint(tx, ambassador.id, pointsBefore);
      return {
        action: created,
        events: participantCreditEvents({ ambassador: settled.ambassador, points, checkpoint: settled.checkpoint }),
      };
    });
    notifyAfterResponse(events);
    return NextResponse.json({ id: action.id }, { status: 201 });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return internalError("That participant is already credited to an ambassador.", 409);
    }
    console.error(err);
    return internalError("Could not credit the registration.");
  }
}
