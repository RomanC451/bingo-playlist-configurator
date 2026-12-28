import type { Prisma } from "@prisma/client";
import { newlyReachedCheckpoint } from "./checkpoints";

type Tx = Prisma.TransactionClient;

export async function approvedPoints(tx: Tx, ambassadorId: string): Promise<number> {
  const result = await tx.ambassadorAction.aggregate({
    where: { ambassadorId, status: "APPROVED" },
    _sum: { points: true },
  });
  return result._sum.points ?? 0;
}

/**
 * Call inside the transaction that changed the ambassador's approved actions, after the change,
 * while the ambassador row is locked. Returns the checkpoint reached for the first time, if any.
 */
export async function settleCheckpoint(tx: Tx, ambassadorId: string, pointsBefore: number) {
  const ambassador = await tx.ambassador.findUniqueOrThrow({
    where: { id: ambassadorId },
    select: { name: true, reachedCheckpoint: true },
  });
  const pointsAfter = await approvedPoints(tx, ambassadorId);
  const { reached, record } = newlyReachedCheckpoint({
    pointsBefore,
    pointsAfter,
    recorded: ambassador.reachedCheckpoint,
  });
  if (record !== ambassador.reachedCheckpoint) {
    await tx.ambassador.update({ where: { id: ambassadorId }, data: { reachedCheckpoint: record } });
  }
  return {
    ambassador: { id: ambassadorId, name: ambassador.name },
    checkpoint: reached ? { name: reached.name, points: pointsAfter } : null,
  };
}
