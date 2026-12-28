import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkpointRank, newlyReachedCheckpoint } from "./checkpoints.ts";

describe("ambassador checkpoints", () => {
  it("ranks checkpoints from Supporter to Ambassador", () => {
    assert.equal(checkpointRank(null), 0);
    assert.equal(checkpointRank("supporter"), 1);
    assert.equal(checkpointRank("promoter"), 2);
    assert.equal(checkpointRank("ambassador"), 3);
  });

  it("announces Supporter, Promoter, and Ambassador when each is first crossed", () => {
    assert.equal(newlyReachedCheckpoint({ pointsBefore: 45, pointsAfter: 50, recorded: null }).reached?.id, "supporter");
    assert.equal(
      newlyReachedCheckpoint({ pointsBefore: 95, pointsAfter: 110, recorded: "supporter" }).reached?.id,
      "promoter",
    );
    assert.equal(
      newlyReachedCheckpoint({ pointsBefore: 290, pointsAfter: 310, recorded: "promoter" }).reached?.id,
      "ambassador",
    );
  });

  it("records the checkpoint it announces", () => {
    assert.deepEqual(newlyReachedCheckpoint({ pointsBefore: 45, pointsAfter: 55, recorded: null }).record, "supporter");
  });

  it("announces only the highest checkpoint when one change skips a level", () => {
    const result = newlyReachedCheckpoint({ pointsBefore: 40, pointsAfter: 120, recorded: null });
    assert.equal(result.reached?.id, "promoter");
    assert.equal(result.record, "promoter");
  });

  it("stays quiet on later points changes inside the same checkpoint", () => {
    const result = newlyReachedCheckpoint({ pointsBefore: 55, pointsAfter: 75, recorded: "supporter" });
    assert.equal(result.reached, null);
    assert.equal(result.record, "supporter");
  });

  it("stays quiet below the first checkpoint", () => {
    const result = newlyReachedCheckpoint({ pointsBefore: 10, pointsAfter: 25, recorded: null });
    assert.equal(result.reached, null);
    assert.equal(result.record, null);
  });

  it("does not announce a checkpoint again after points drop and come back", () => {
    const drop = newlyReachedCheckpoint({ pointsBefore: 105, pointsAfter: 90, recorded: "promoter" });
    assert.equal(drop.reached, null);
    assert.equal(drop.record, "promoter");

    const back = newlyReachedCheckpoint({ pointsBefore: 90, pointsAfter: 105, recorded: drop.record });
    assert.equal(back.reached, null);
  });

  it("does not announce a checkpoint an ambassador held before checkpoints were recorded", () => {
    const result = newlyReachedCheckpoint({ pointsBefore: 120, pointsAfter: 135, recorded: null });
    assert.equal(result.reached, null);
    assert.equal(result.record, "promoter");
  });

  it("does not announce when points only fall", () => {
    const result = newlyReachedCheckpoint({ pointsBefore: 60, pointsAfter: 40, recorded: "supporter" });
    assert.equal(result.reached, null);
    assert.equal(result.record, "supporter");
  });
});
