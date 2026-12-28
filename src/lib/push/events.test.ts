import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { actionReviewEvents, participantCreditEvents, recipientsFor, type PushEvent } from "./events.ts";

const ambassador = { id: "amb-1", name: "Maria" };

describe("push recipients", () => {
  it("sends submissions and signups to organizers only", () => {
    assert.deepEqual(
      recipientsFor({ kind: "activitySubmitted", ambassadorName: "Maria", actionType: "REEL" }),
      [{ to: "organizers" }],
    );
    assert.deepEqual(recipientsFor({ kind: "ambassadorSignedUp", ambassadorName: "Maria" }), [
      { to: "organizers" },
    ]);
  });

  it("sends a checkpoint to organizers and to the ambassador", () => {
    assert.deepEqual(
      recipientsFor({
        kind: "checkpointReached",
        ambassadorId: "amb-1",
        ambassadorName: "Maria",
        levelName: "Promotor",
        points: 100,
      }),
      [{ to: "organizers" }, { to: "ambassador", ambassadorId: "amb-1" }],
    );
  });

  it("sends an approval to that ambassador only", () => {
    assert.deepEqual(
      recipientsFor({ kind: "activityApproved", ambassadorId: "amb-1", actionType: "REEL", points: 20 }),
      [{ to: "ambassador", ambassadorId: "amb-1" }],
    );
  });
});

describe("action review events", () => {
  it("notifies an approval of a pending action", () => {
    const events = actionReviewEvents({
      ambassador,
      action: { type: "OWN_POST", previousStatus: "PENDING" },
      nextStatus: "APPROVED",
      points: 15,
      checkpoint: null,
    });
    assert.deepEqual(events, [
      { kind: "activityApproved", ambassadorId: "amb-1", actionType: "OWN_POST", points: 15 },
    ]);
  });

  it("notifies an approval of a previously rejected action", () => {
    const events = actionReviewEvents({
      ambassador,
      action: { type: "OWN_POST", previousStatus: "REJECTED" },
      nextStatus: "APPROVED",
      points: 15,
      checkpoint: null,
    });
    assert.equal(events.length, 1);
  });

  it("does not notify a rejection", () => {
    const events = actionReviewEvents({
      ambassador,
      action: { type: "OWN_POST", previousStatus: "PENDING" },
      nextStatus: "REJECTED",
      points: 0,
      checkpoint: null,
    });
    assert.deepEqual(events, []);
  });

  it("does not notify approving an action that was already approved", () => {
    const events = actionReviewEvents({
      ambassador,
      action: { type: "OWN_POST", previousStatus: "APPROVED" },
      nextStatus: "APPROVED",
      points: 15,
      checkpoint: null,
    });
    assert.deepEqual(events, []);
  });

  it("adds the checkpoint when the approval reaches one", () => {
    const events = actionReviewEvents({
      ambassador,
      action: { type: "REEL", previousStatus: "PENDING" },
      nextStatus: "APPROVED",
      points: 20,
      checkpoint: { name: "Susținător", points: 50 },
    });
    assert.deepEqual(
      events.map((event: PushEvent) => event.kind),
      ["activityApproved", "checkpointReached"],
    );
    assert.deepEqual(events[1], {
      kind: "checkpointReached",
      ambassadorId: "amb-1",
      ambassadorName: "Maria",
      levelName: "Susținător",
      points: 50,
    });
  });
});

describe("participant credit events", () => {
  it("notifies the ambassador of the approved registration", () => {
    assert.deepEqual(participantCreditEvents({ ambassador, points: 40, checkpoint: null }), [
      { kind: "activityApproved", ambassadorId: "amb-1", actionType: "PARTICIPANT", points: 40 },
    ]);
  });

  it("adds the checkpoint when the credit reaches one", () => {
    const events = participantCreditEvents({
      ambassador,
      points: 40,
      checkpoint: { name: "Promotor", points: 105 },
    });
    assert.equal(events.at(-1)?.kind, "checkpointReached");
  });
});
