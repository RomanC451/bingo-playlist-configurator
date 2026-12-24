import assert from "node:assert/strict";
import { before, describe, it } from "node:test";

process.env.AUTH_SECRET = "test-ambassador-secret";

let createAmbassadorSessionValue: typeof import("./session.ts").createAmbassadorSessionValue;
let readAmbassadorSessionValue: typeof import("./session.ts").readAmbassadorSessionValue;

before(async () => {
  const session = await import("./session.ts");
  createAmbassadorSessionValue = session.createAmbassadorSessionValue;
  readAmbassadorSessionValue = session.readAmbassadorSessionValue;
});

describe("ambassador session", () => {
  it("reads a signed session and rejects a tampered one", () => {
    const value = createAmbassadorSessionValue("amb_1", 2, 1_000);
    assert.deepEqual(readAmbassadorSessionValue(value, 1_000), {
      ambassadorId: "amb_1",
      sessionVersion: 2,
    });
    assert.equal(readAmbassadorSessionValue(`${value}x`, 1_000), null);
    assert.equal(readAmbassadorSessionValue(value, Date.now() + 40 * 24 * 60 * 60 * 1000), null);
    assert.equal(readAmbassadorSessionValue(undefined, 1_000), null);
    assert.equal(readAmbassadorSessionValue("amb_1.1000.2", 1_000), null);
    assert.equal(readAmbassadorSessionValue(createAmbassadorSessionValue("amb_1", -1, 1_000), 1_000), null);
  });
});
