import { prisma } from "@/lib/db";
import {
  AMBASSADOR_ACTION_LABELS,
  ambassadorLevel,
  approvedScore,
  nextAmbassadorLevel,
  pendingScore,
  type AmbassadorActionType,
} from "@/lib/ambassadors/scoring";

const actionSelect = {
  id: true,
  type: true,
  status: true,
  points: true,
  proofUrl: true,
  proofMimeType: true,
  participantName: true,
  note: true,
  reviewNote: true,
  createdAt: true,
  edition: { select: { id: true, number: true, name: true } },
} as const;

export function serializeAction(action: {
  id: string;
  type: AmbassadorActionType;
  status: string;
  points: number;
  proofUrl: string | null;
  proofMimeType: string | null;
  participantName: string | null;
  note: string | null;
  reviewNote: string | null;
  createdAt: Date;
  edition: { id: string; number: number; name: string };
}) {
  return {
    id: action.id,
    type: action.type,
    label: AMBASSADOR_ACTION_LABELS[action.type],
    status: action.status,
    points: action.points,
    proofUrl: action.proofUrl,
    hasProof: Boolean(action.proofMimeType),
    participantName: action.participantName,
    note: action.note,
    reviewNote: action.reviewNote,
    createdAt: action.createdAt.toISOString(),
    edition: action.edition,
  };
}

export async function latestEdition() {
  return prisma.bingoEdition.findFirst({
    orderBy: { number: "desc" },
    select: { id: true, number: true, name: true },
  });
}

export async function ambassadorDashboard(ambassadorId: string, editionId?: string | null) {
  const ambassador = await prisma.ambassador.findUnique({
    where: { id: ambassadorId },
    select: {
      id: true,
      name: true,
      email: true,
      code: true,
      status: true,
      reviewNote: true,
    },
  });
  if (!ambassador) return null;

  const editions = await prisma.bingoEdition.findMany({
    orderBy: { number: "desc" },
    select: { id: true, number: true, name: true },
  });
  const edition = editionId
    ? editions.find((item) => item.id === editionId) ?? editions[0] ?? null
    : editions[0] ?? null;
  const actions =
    edition && ambassador.status === "APPROVED"
      ? await prisma.ambassadorAction.findMany({
          where: { ambassadorId, editionId: edition.id },
          orderBy: { createdAt: "desc" },
          select: actionSelect,
        })
      : [];

  const points = approvedScore(actions);
  return {
    ambassador,
    editions,
    edition,
    currentEditionId: editions[0]?.id ?? null,
    points,
    pendingPoints: pendingScore(actions),
    level: ambassadorLevel(points),
    nextLevel: nextAmbassadorLevel(points),
    actions: actions.map(serializeAction),
  };
}

export { actionSelect };
