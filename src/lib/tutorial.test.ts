import assert from "node:assert/strict";
import { before, beforeEach, describe, it } from "node:test";

class MemoryStorage {
  private data = new Map<string, string>();
  get length() {
    return this.data.size;
  }
  key(index: number) {
    return [...this.data.keys()][index] ?? null;
  }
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
const events: string[] = [];

Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
Object.defineProperty(globalThis, "window", {
  value: {
    dispatchEvent(event: { type: string }) {
      events.push(event.type);
      return true;
    },
  },
  configurable: true,
});
Object.defineProperty(globalThis, "CustomEvent", {
  value: class {
    type: string;
    constructor(type: string) {
      this.type = type;
    }
  },
  configurable: true,
});

let isTutorialCompleted: typeof import("./tutorial.ts").isTutorialCompleted;
let markTutorialCompleted: typeof import("./tutorial.ts").markTutorialCompleted;
let resetAllTutorialCompletions: typeof import("./tutorial.ts").resetAllTutorialCompletions;
let resetTutorialCompletion: typeof import("./tutorial.ts").resetTutorialCompletion;

describe("tutorial completion", () => {
  before(async () => {
    const tutorial = await import("./tutorial.ts");
    isTutorialCompleted = tutorial.isTutorialCompleted;
    markTutorialCompleted = tutorial.markTutorialCompleted;
    resetAllTutorialCompletions = tutorial.resetAllTutorialCompletions;
    resetTutorialCompletion = tutorial.resetTutorialCompletion;
  });

  beforeEach(() => {
    storage.clear();
    events.length = 0;
  });

  it("reads, writes, and resets completion in local storage", () => {
    assert.equal(isTutorialCompleted("dashboard"), false);
    markTutorialCompleted("dashboard");
    assert.equal(isTutorialCompleted("dashboard"), true);
    assert.deepEqual(events, ["tutorial-completed"]);

    resetTutorialCompletion("dashboard");
    assert.equal(isTutorialCompleted("dashboard"), false);
  });

  it("treats the old clip-voting key as clip-reactions completion", () => {
    storage.setItem("tutorial-completed:clip-voting", "true");
    assert.equal(isTutorialCompleted("clip-reactions"), true);
    assert.equal(isTutorialCompleted("dashboard"), false);
  });

  it("clears every tutorial key", () => {
    markTutorialCompleted("dashboard");
    markTutorialCompleted("teams");
    storage.setItem("unrelated", "keep");
    resetAllTutorialCompletions();
    assert.equal(isTutorialCompleted("dashboard"), false);
    assert.equal(isTutorialCompleted("teams"), false);
    assert.equal(storage.getItem("unrelated"), "keep");
  });
});
