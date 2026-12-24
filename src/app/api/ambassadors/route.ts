import { NextResponse } from "next/server";
import { internalError } from "@/lib/api-errors";
import { requireAmbassadorOrganizer } from "@/lib/ambassadors/organizer";
import { normalizeParticipantName } from "@/lib/ambassadors/proof-hash";
import { actionSelect, serializeAction } from "@/lib/ambassadors/queries";
import { ambassadorLevel, approvedScore } from "@/lib/ambassadors/scoring";
import { prisma } from "@/lib/db";

export async function GET(request: Request) {
  const { error } = await requireAmbassadorOrganizer();
  if (error) return error;

  const editionId = new URL(request.url).searchParams.get("editionId");

  try {
    const editions = await prisma.bingoEdition.findMany({
      orderBy: { number: "desc" },
      select: { id: true, number: true, name: true },
    });
    const edition = editionId
      ? editions.find((item) => item.id === editionId) ?? null
      : editions[0] ?? null;

    const [ambassadors, pendingActions, participants, credited] = await Promise.all([
      prisma.ambassador.findMany({
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          email: true,
          code: true,
          status: true,
          reviewNote: true,
          createdAt: true,
          actions: {
            where: { editionId: edition?.id ?? "__none__" },
            orderBy: { createdAt: "desc" },
            select: actionSelect,
          },
        },
      }),
      prisma.ambassadorAction.findMany({
        where: { status: "PENDING" },
        orderBy: { createdAt: "asc" },
        select: {
          ...actionSelect,
          ambassador: { select: { id: true, name: true, code: true } },
        },
      }),
      edition
        ? prisma.bingoEditionParticipant.findMany({
            where: { editionId: edition.id },
            orderBy: { name: "asc" },
            select: { id: true, name: true },
          })
        : Promise.resolve([]),
      edition
        ? prisma.ambassadorAction.findMany({
            where: {
              editionId: edition.id,
              type: "PARTICIPANT",
              status: "APPROVED",
            },
            select: { participantId: true, participantName: true },
          })
        : Promise.resolve([]),
    ]);

    const creditedIds = new Set(credited.map((row) => row.participantId));
    const creditedNames = new Set(
      credited
        .filter((row) => row.participantId == null && row.participantName)
        .map((row) => normalizeParticipantName(row.participantName!)),
    );

    return NextResponse.json({
      editions,
      edition,
      participants: participants.map((participant) => ({
        id: participant.id,
        name: participant.name,
        credited:
          creditedIds.has(participant.id) ||
          creditedNames.has(normalizeParticipantName(participant.name)),
      })),
      pendingActions: pendingActions.map((action) => ({
        ...serializeAction(action),
        ambassador: action.ambassador,
      })),
      ambassadors: ambassadors.map((ambassador) => {
        const points = approvedScore(ambassador.actions);
        return {
          id: ambassador.id,
          name: ambassador.name,
          email: ambassador.email,
          code: ambassador.code,
          status: ambassador.status,
          reviewNote: ambassador.reviewNote,
          createdAt: ambassador.createdAt.toISOString(),
          points,
          level: ambassadorLevel(points)?.name ?? null,
          pendingActions: ambassador.actions.filter((action) => action.status === "PENDING").length,
          actions: ambassador.actions.map(serializeAction),
        };
      }),
    });
  } catch (err) {
    console.error(err);
    return internalError("Could not load ambassadors.");
  }
}
