import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { organizerAccess, organizerEmails, organizerRecipients } from "./organizer.ts";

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

  it("notifies every manager of the first team when no allowlist is set", () => {
    assert.deepEqual(
      organizerRecipients({
        allowedEmails: [],
        candidates: [
          { id: "owner", email: "owner@example.com", managesOldestTeam: true },
          { id: "admin", email: "admin@example.com", managesOldestTeam: true },
          { id: "member", email: "member@example.com", managesOldestTeam: false },
        ],
      }),
      ["owner", "admin"],
    );
  });

  it("notifies only allowlisted accounts when an allowlist is set", () => {
    assert.deepEqual(
      organizerRecipients({
        allowedEmails: ["host@example.com"],
        candidates: [
          { id: "host", email: "Host@Example.com", managesOldestTeam: false },
          { id: "owner", email: "owner@example.com", managesOldestTeam: true },
          { id: "no-email", email: null, managesOldestTeam: true },
        ],
      }),
      ["host"],
    );
  });
});
