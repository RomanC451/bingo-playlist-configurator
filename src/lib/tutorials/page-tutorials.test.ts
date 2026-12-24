import assert from "node:assert/strict";
import { before, beforeEach, describe, it } from "node:test";

class MemoryStorage {
  private data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, String(value));
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  clear() {
    this.data.clear();
  }
}

const storage = new MemoryStorage();
Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
Object.defineProperty(globalThis, "window", { value: globalThis, configurable: true });

let getPageTutorialAttention: typeof import("./page-tutorials.ts").getPageTutorialAttention;
let getTutorialsForPath: typeof import("./page-tutorials.ts").getTutorialsForPath;
let getTutorialCategoriesForUser: typeof import("./tutorial-categories.ts").getTutorialCategoriesForUser;

describe("page tutorials", () => {
  before(async () => {
    const pageTutorials = await import("./page-tutorials.ts");
    const categories = await import("./tutorial-categories.ts");
    getPageTutorialAttention = pageTutorials.getPageTutorialAttention;
    getTutorialsForPath = pageTutorials.getTutorialsForPath;
    getTutorialCategoriesForUser = categories.getTutorialCategoriesForUser;
  });

  beforeEach(() => {
    storage.clear();
  });

  it("maps routes to the tours for that page", () => {
    assert.deepEqual(getTutorialsForPath("/dashboard"), ["dashboard"]);
    assert.deepEqual(getTutorialsForPath("/sessions"), ["sessions-list", "spotify-connect"]);
    assert.deepEqual(getTutorialsForPath("/sessions/abc/play"), ["play-session"]);
    assert.deepEqual(getTutorialsForPath("/help"), []);
    assert.deepEqual(getTutorialsForPath("/unknown"), []);
  });

  it("hides admin tours from members and pings an unfinished page tour", () => {
    const memberCategories = getTutorialCategoriesForUser(false);
    const adminCategories = getTutorialCategoriesForUser(true);
    assert.equal(
      memberCategories.some((category) => category.tutorialIds.includes("spotify-connect")),
      false,
    );
    assert.equal(
      adminCategories.some((category) => category.tutorialIds.includes("spotify-connect")),
      true,
    );

    const attention = getPageTutorialAttention("/dashboard", memberCategories, false);
    assert.equal(attention.shouldPing, true);
    assert.equal(attention.pingTutorialId, "dashboard");

    storage.setItem("tutorial-completed:dashboard", "true");
    const done = getPageTutorialAttention("/dashboard", memberCategories, false);
    assert.equal(done.shouldPing, false);
    assert.equal(done.pingTutorialId, null);
  });
});
