import type { AmbassadorActionType } from "@/lib/ambassadors/scoring";

export type PushEvent =
  | { kind: "activitySubmitted"; ambassadorName: string; actionType: AmbassadorActionType }
  | { kind: "ambassadorSignedUp"; ambassadorName: string }
  | {
      kind: "checkpointReached";
      ambassadorId: string;
      ambassadorName: string;
      levelName: string;
      points: number;
    }
  | {
      kind: "activityApproved";
      ambassadorId: string;
      actionType: AmbassadorActionType;
      points: number;
    };

export type PushRecipient = { to: "organizers" } | { to: "ambassador"; ambassadorId: string };

export function recipientsFor(event: PushEvent): PushRecipient[] {
  switch (event.kind) {
    case "activitySubmitted":
    case "ambassadorSignedUp":
      return [{ to: "organizers" }];
    case "checkpointReached":
      return [{ to: "organizers" }, { to: "ambassador", ambassadorId: event.ambassadorId }];
    case "activityApproved":
      return [{ to: "ambassador", ambassadorId: event.ambassadorId }];
  }
}

type Checkpoint = { name: string; points: number } | null;

/** Events for an organizer review of one ambassador action. */
export function actionReviewEvents(input: {
  ambassador: { id: string; name: string };
  action: { type: AmbassadorActionType; previousStatus: string };
  nextStatus: "APPROVED" | "REJECTED";
  points: number;
  checkpoint: Checkpoint;
}): PushEvent[] {
  const events: PushEvent[] = [];
  if (input.nextStatus === "APPROVED" && input.action.previousStatus !== "APPROVED") {
    events.push({
      kind: "activityApproved",
      ambassadorId: input.ambassador.id,
      actionType: input.action.type,
      points: input.points,
    });
  }
  return [...events, ...checkpointEvents(input.ambassador, input.checkpoint)];
}

/** Events for an organizer crediting a participant registration (created already approved). */
export function participantCreditEvents(input: {
  ambassador: { id: string; name: string };
  points: number;
  checkpoint: Checkpoint;
}): PushEvent[] {
  return [
    {
      kind: "activityApproved",
      ambassadorId: input.ambassador.id,
      actionType: "PARTICIPANT",
      points: input.points,
    },
    ...checkpointEvents(input.ambassador, input.checkpoint),
  ];
}

function checkpointEvents(ambassador: { id: string; name: string }, checkpoint: Checkpoint): PushEvent[] {
  if (!checkpoint) return [];
  return [
    {
      kind: "checkpointReached",
      ambassadorId: ambassador.id,
      ambassadorName: ambassador.name,
      levelName: checkpoint.name,
      points: checkpoint.points,
    },
  ];
}
