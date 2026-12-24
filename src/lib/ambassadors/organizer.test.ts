import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { organizerAccess, organizerEmails } from "./organizer.ts";

describe("ambassador organizer access", () => {
  it("reads the organizer email allowlist", () => {
    assert.deepEqual(organizerEmails(" Ana@Example.com, ,host@example.com "), [
      "ana@example.com",
      "host@example.com",
    ]);
  });

  it("uses the allowlist when one is configured", () => {
    assert.equal(
      organizerAccess({
        email: "HOST@example.com",
        allowedEmails: ["host@example.com"],
        managesOldestTeam: true,
      }),
      true,
    );
    assert.equal(
      organizerAccess({
        email: "other@example.com",
        allowedEmails: ["host@example.com"],
        managesOldestTeam: true,
      }),
      false,
    );
  });

  it("otherwise allows only a manager of the first team", () => {
    assert.equal(
      organizerAccess({
        email: "owner@example.com",
        allowedEmails: [],
        managesOldestTeam: true,
      }),
      true,
    );
    assert.equal(
      organizerAccess({
        email: "owner@example.com",
        allowedEmails: [],
        managesOldestTeam: false,
      }),
      false,
    );
  });
});
