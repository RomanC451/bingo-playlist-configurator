import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AMBASSADOR_ROUTES, AMBASSADOR_TABS, ambassadorTabForPath } from "./routes.ts";

describe("ambassador routes", () => {
  it("gives every tab its own path under /ambassador", () => {
    const paths = AMBASSADOR_TABS.map((tab) => AMBASSADOR_ROUTES[tab]);
    assert.deepEqual(paths, ["/ambassador/overview", "/ambassador/ranking", "/ambassador/rules"]);
    assert.equal(new Set(Object.values(AMBASSADOR_ROUTES)).size, Object.values(AMBASSADOR_ROUTES).length);
  });

  it("reads the open tab from the path", () => {
    assert.equal(ambassadorTabForPath("/ambassador/overview"), "overview");
    assert.equal(ambassadorTabForPath("/ambassador/ranking"), "ranking");
    assert.equal(ambassadorTabForPath("/ambassador/rules/"), "rules");
    assert.equal(ambassadorTabForPath("/ambassador/unknown"), "overview");
  });
});
