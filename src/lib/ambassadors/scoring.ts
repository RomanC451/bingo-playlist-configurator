export const AMBASSADOR_ACTION_TYPES = [
  "SHARE_POST",
  "REPOST_STORY",
  "OWN_STORY",
  "OWN_POST",
  "REEL",
  "PARTICIPANT",
] as const;

export type AmbassadorActionType = (typeof AMBASSADOR_ACTION_TYPES)[number];

export const SOCIAL_ACTION_TYPES = [
  "SHARE_POST",
  "REPOST_STORY",
  "OWN_STORY",
  "OWN_POST",
  "REEL",
] as const;

export type SocialActionType = (typeof SOCIAL_ACTION_TYPES)[number];

export const SHARE_TASK_TYPES = ["SHARE_POST", "REPOST_STORY"] as const;
export const ORIGINAL_TASK_TYPES = ["OWN_POST", "OWN_STORY"] as const;

export type StarterTaskState = "todo" | "waiting" | "done" | "rejected";

export function socialTaskState(
  actions: { type: string; status: string }[],
  types: readonly string[],
): StarterTaskState {
  const matching = actions.filter((action) => types.includes(action.type));
  if (matching.some((action) => action.status === "APPROVED")) return "done";
  if (matching.some((action) => action.status === "PENDING")) return "waiting";
  if (matching.some((action) => action.status === "REJECTED")) return "rejected";
  return "todo";
}

export const AMBASSADOR_POINTS: Record<AmbassadorActionType, number> = {
  SHARE_POST: 5,
  REPOST_STORY: 5,
  OWN_STORY: 15,
  OWN_POST: 15,
  REEL: 20,
  PARTICIPANT: 40,
};

export const AMBASSADOR_ACTION_LABELS: Record<AmbassadorActionType, string> = {
  SHARE_POST: "Share of an official post",
  REPOST_STORY: "Repost of an official story",
  OWN_STORY: "Own story about the event",
  OWN_POST: "Own post about the event",
  REEL: "Promo video or reel",
  PARTICIPANT: "Participant registered with the code",
};

export const AMBASSADOR_LEVELS = [
  {
    id: "ambassador",
    name: "Ambasador",
    minPoints: 300,
    rewards: [
      "Official Ambassador Bingo Muzical shirt",
      "Free ticket to the event",
      "Personalized digital thank-you",
    ],
  },
  {
    id: "promoter",
    name: "Promotor",
    minPoints: 100,
    rewards: [
      "Personalized Bingo Muzical bag",
      "Free bingo card",
      "Mention on the event page among active ambassadors",
    ],
  },
  {
    id: "supporter",
    name: "Susținător",
    minPoints: 50,
    rewards: ["Bingo Muzical magnet", "Free raffle ticket"],
  },
] as const;

export type AmbassadorLevel = (typeof AMBASSADOR_LEVELS)[number];

export function isSocialActionType(value: string): value is SocialActionType {
  return (SOCIAL_ACTION_TYPES as readonly string[]).includes(value);
}

export function pointsForAction(type: AmbassadorActionType): number {
  return AMBASSADOR_POINTS[type];
}

export function approvedScore(
  actions: { status: string; points: number }[],
): number {
  return actions
    .filter((action) => action.status === "APPROVED")
    .reduce((sum, action) => sum + action.points, 0);
}

export function pendingScore(
  actions: { status: string; type: AmbassadorActionType }[],
): number {
  return actions
    .filter((action) => action.status === "PENDING")
    .reduce((sum, action) => sum + pointsForAction(action.type), 0);
}

export function ambassadorLevel(points: number): AmbassadorLevel | null {
  return AMBASSADOR_LEVELS.find((level) => points >= level.minPoints) ?? null;
}

export type RankingEntry = {
  id: string;
  name: string;
  code: string | null;
  points: number;
};

export function rankAmbassadors<T extends RankingEntry>(entries: T[]) {
  return [...entries]
    .sort((left, right) => {
      if (right.points !== left.points) return right.points - left.points;
      const byName = left.name.localeCompare(right.name, "ro");
      if (byName !== 0) return byName;
      return left.id.localeCompare(right.id);
    })
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export function nextAmbassadorLevel(points: number): AmbassadorLevel | null {
  const upcoming = [...AMBASSADOR_LEVELS]
    .reverse()
    .find((level) => points < level.minPoints);
  return upcoming ?? null;
}

export function normalizeAmbassadorCode(value: string): string {
  return value.trim().toUpperCase();
}

export function isValidAmbassadorCode(value: string): boolean {
  return /^[A-Z0-9]{3,20}$/.test(value);
}
