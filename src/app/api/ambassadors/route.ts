import { NextResponse } from "next/server";
import { internalError } from "@/lib/api-errors";
import { requireAuth } from "@/lib/api-auth";
import { actionSelect, serializeAction } from "@/lib/ambassadors/queries";
import { ambassadorLevel, approvedScore } from "@/lib/ambassadors/scoring";
import { prisma } from "@/lib/db";

export async function GET(request: Request) {
  const { error } = await requireAuth();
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

    const ambassadors = await prisma.ambassador.findMany({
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
    });

    return NextResponse.json({
      editions,
      edition,
      ambassadors: ambassadors.map((ambassador) => {
        const actions = ambassador.actions;
        const points = approvedScore(actions);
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
          pendingActions: actions.filter((action) => action.status === "PENDING").length,
          actions: actions.map(serializeAction),
        };
      }),
    });
  } catch (err) {
    console.error(err);
    return internalError("Could not load ambassadors.");
  }
}
