import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { TeamRole } from "@prisma/client";
import { TeamAccessError, isTeamManager, teamAccessResponse } from "./team-auth.ts";

describe("team roles", () => {
  it("treats owners and admins as managers", () => {
    assert.equal(isTeamManager(TeamRole.OWNER), true);
    assert.equal(isTeamManager(TeamRole.ADMIN), true);
    assert.equal(isTeamManager(TeamRole.MEMBER), false);
  });

  it("turns a team access error into a json response", async () => {
    const response = teamAccessResponse(new TeamAccessError("Team admin required", 403));
    assert.equal(response?.status, 403);
    assert.deepEqual(await response?.json(), {
      error: "Team admin required",
      source: "internal",
    });
    assert.equal(teamAccessResponse(new Error("other")), null);
  });
});
