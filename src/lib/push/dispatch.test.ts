import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { planDeliveries, type PushDirectory, type StoredPushSubscription } from "./dispatch.ts";
import type { PushEvent } from "./events.ts";

function sub(endpoint: string, locale = "en"): StoredPushSubscription {
  return { endpoint, p256dh: "p", auth: "a", locale };
}

function directory(overrides: Partial<PushDirectory> = {}) {
  const calls = { organizerUserIds: 0, users: [] as string[][], ambassadors: [] as string[] };
  const value: PushDirectory = {
    organizerUserIds: async () => {
      calls.organizerUserIds += 1;
      return ["org-en", "org-ro"];
    },
    subscriptionsForUsers: async (userIds) => {
      calls.users.push(userIds);
      return [sub("https://push.example.com/org-en", "en"), sub("https://push.example.com/org-ro", "ro")];
    },
    subscriptionsForAmbassador: async (ambassadorId) => {
      calls.ambassadors.push(ambassadorId);
      return [sub(`https://push.example.com/${ambassadorId}`, "ro")];
    },
    ...overrides,
  };
  return { value, calls };
}

const checkpoint: PushEvent = {
  kind: "checkpointReached",
  ambassadorId: "amb-1",
  ambassadorName: "Maria",
  levelName: "Promotor",
  points: 105,
};

describe("push delivery planning", () => {
  it("sends a new activity to every organizer in their own locale", async () => {
    const { value, calls } = directory();
    const deliveries = await planDeliveries(
      [{ kind: "activitySubmitted", ambassadorName: "Maria", actionType: "REEL" }],
      value,
    );
    assert.deepEqual(calls.users, [["org-en", "org-ro"]]);
    assert.deepEqual(calls.ambassadors, []);
    assert.deepEqual(
      deliveries.map((delivery) => [delivery.subscription.endpoint, delivery.message.title]),
      [
        ["https://push.example.com/org-en", "New activity to review"],
        ["https://push.example.com/org-ro", "Activitate nouă de verificat"],
      ],
    );
  });

  it("sends a new signup to organizers only", async () => {
    const { value, calls } = directory();
    const deliveries = await planDeliveries([{ kind: "ambassadorSignedUp", ambassadorName: "Ion" }], value);
    assert.equal(deliveries.length, 2);
    assert.deepEqual(calls.ambassadors, []);
    assert.match(deliveries[0].message.body, /Ion/);
  });

  it("sends an approval to that ambassador only, in Romanian", async () => {
    const { value, calls } = directory();
    const deliveries = await planDeliveries(
      [{ kind: "activityApproved", ambassadorId: "amb-1", actionType: "OWN_POST", points: 15 }],
      value,
    );
    assert.equal(calls.organizerUserIds, 0);
    assert.deepEqual(calls.ambassadors, ["amb-1"]);
    assert.deepEqual(deliveries, [
      {
        subscription: sub("https://push.example.com/amb-1", "ro"),
        message: {
          title: "Activitate aprobată",
          body: "Postare proprie despre eveniment: +15 puncte",
          url: "/ambassador/overview",
          tag: "ambassador-approved",
        },
      },
    ]);
  });

  it("sends a checkpoint to organizers and to the ambassador", async () => {
    const { value } = directory();
    const deliveries = await planDeliveries([checkpoint], value);
    assert.deepEqual(
      deliveries.map((delivery) => [delivery.subscription.endpoint, delivery.message.title]),
      [
        ["https://push.example.com/org-en", "Maria reached Promoter"],
        ["https://push.example.com/org-ro", "Maria a ajuns Promotor"],
        ["https://push.example.com/amb-1", "Felicitări! Ai ajuns Promotor"],
      ],
    );
  });

  it("looks up organizers once for several events", async () => {
    const { value, calls } = directory();
    await planDeliveries(
      [
        { kind: "ambassadorSignedUp", ambassadorName: "Ion" },
        { kind: "activitySubmitted", ambassadorName: "Maria", actionType: "REEL" },
        checkpoint,
      ],
      value,
    );
    assert.equal(calls.organizerUserIds, 1);
    assert.equal(calls.users.length, 1);
  });

  it("sends nothing to organizers when there are none", async () => {
    const { value, calls } = directory({ organizerUserIds: async () => [] });
    const deliveries = await planDeliveries([{ kind: "ambassadorSignedUp", ambassadorName: "Ion" }], value);
    assert.deepEqual(deliveries, []);
    assert.deepEqual(calls.users, []);
  });

  it("sends nothing when there are no events", async () => {
    const { value, calls } = directory();
    assert.deepEqual(await planDeliveries([], value), []);
    assert.equal(calls.organizerUserIds, 0);
  });
});
