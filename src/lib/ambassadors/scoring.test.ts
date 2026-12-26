import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ambassadorLevel,
  approvedScore,
  isValidAmbassadorCode,
  nextAmbassadorLevel,
  normalizeAmbassadorCode,
  pendingScore,
  pointsForAction,
  rankAmbassadors,
  socialTaskState,
} from "./scoring.ts";

describe("ambassador scoring", () => {
  it("uses the regulament point values", () => {
    assert.equal(pointsForAction("SHARE_POST"), 5);
    assert.equal(pointsForAction("REPOST_STORY"), 5);
    assert.equal(pointsForAction("OWN_STORY"), 15);
    assert.equal(pointsForAction("OWN_POST"), 15);
    assert.equal(pointsForAction("REEL"), 20);
    assert.equal(pointsForAction("PARTICIPANT"), 40);
  });

  it("counts only approved actions toward the score", () => {
    assert.equal(
      approvedScore([
        { status: "APPROVED", points: 15 },
        { status: "PENDING", points: 0 },
        { status: "REJECTED", points: 0 },
        { status: "APPROVED", points: 40 },
      ]),
      55,
    );
  });

  it("shows pending points from the action type", () => {
    assert.equal(
      pendingScore([
        { status: "PENDING", type: "REEL" },
        { status: "APPROVED", type: "SHARE_POST" },
      ]),
      20,
    );
  });

  it("unlocks the regulament reward levels", () => {
    assert.equal(ambassadorLevel(49), null);
    assert.equal(ambassadorLevel(50)?.name, "Susținător");
    assert.equal(ambassadorLevel(100)?.name, "Promotor");
    assert.equal(ambassadorLevel(300)?.name, "Ambasador");
    assert.equal(nextAmbassadorLevel(50)?.name, "Promotor");
    assert.equal(nextAmbassadorLevel(300), null);
  });

  it("marks starter share and original tasks from the submitted actions", () => {
    assert.equal(socialTaskState([], ["SHARE_POST", "REPOST_STORY"]), "todo");
    assert.equal(
      socialTaskState([{ type: "SHARE_POST", status: "PENDING" }], ["SHARE_POST", "REPOST_STORY"]),
      "waiting",
    );
    assert.equal(
      socialTaskState(
        [
          { type: "REPOST_STORY", status: "REJECTED" },
          { type: "OWN_POST", status: "APPROVED" },
        ],
        ["SHARE_POST", "REPOST_STORY"],
      ),
      "rejected",
    );
    assert.equal(
      socialTaskState(
        [
          { type: "OWN_STORY", status: "PENDING" },
          { type: "OWN_POST", status: "APPROVED" },
        ],
        ["OWN_POST", "OWN_STORY"],
      ),
      "done",
    );
  });

  it("orders the ranking by points, then by name", () => {
    assert.deepEqual(
      rankAmbassadors([
        { id: "b", name: "Mihai", code: "MIHAI", points: 40 },
        { id: "a", name: "Ana", code: "ANA", points: 40 },
        { id: "c", name: "Elena", code: "ELENA", points: 120 },
      ]).map((entry) => [entry.rank, entry.name, entry.points]),
      [
        [1, "Elena", 120],
        [2, "Ana", 40],
        [3, "Mihai", 40],
      ],
    );
  });

  it("normalizes and checks ambassador codes", () => {
    assert.equal(normalizeAmbassadorCode(" maria10 "), "MARIA10");
    assert.equal(isValidAmbassadorCode("MARIA10"), true);
    assert.equal(isValidAmbassadorCode("ab"), false);
    assert.equal(isValidAmbassadorCode("MARIA-10"), false);
  });
});
