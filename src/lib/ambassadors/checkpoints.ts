import { AMBASSADOR_LEVELS, ambassadorLevel, type AmbassadorLevel } from "./scoring";

const LEVELS_LOW_TO_HIGH = [...AMBASSADOR_LEVELS].reverse();

export function checkpointRank(levelId: string | null | undefined): number {
  if (!levelId) return 0;
  return LEVELS_LOW_TO_HIGH.findIndex((level) => level.id === levelId) + 1;
}

/**
 * Decides whether a points change crosses a checkpoint for the first time.
 * `recorded` is the highest checkpoint already announced; it is null for ambassadors
 * who earned points before checkpoints were recorded, so `pointsBefore` also counts.
 */
export function newlyReachedCheckpoint(input: {
  pointsBefore: number;
  pointsAfter: number;
  recorded: string | null;
}): { reached: AmbassadorLevel | null; record: string | null } {
  const before = ambassadorLevel(input.pointsBefore);
  const after = ambassadorLevel(input.pointsAfter);
  const known = Math.max(checkpointRank(input.recorded), checkpointRank(before?.id));
  const afterRank = checkpointRank(after?.id);

  const highest = afterRank > known ? after : null;
  const recordRank = Math.max(known, afterRank);
  const record = recordRank > 0 ? LEVELS_LOW_TO_HIGH[recordRank - 1].id : null;
  return { reached: highest, record };
}
