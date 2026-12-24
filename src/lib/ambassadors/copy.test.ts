import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ambassadorActionLabel,
  ambassadorCopy,
  ambassadorLevelName,
  ambassadorReward,
  formatAmbassadorPoints,
  parseAmbassadorLang,
  translateAmbassadorError,
} from "./copy.ts";

describe("ambassador copy", () => {
  it("keeps English as the default language", () => {
    assert.equal(parseAmbassadorLang(undefined), "en");
    assert.equal(parseAmbassadorLang("de"), "en");
    assert.equal(parseAmbassadorLang("ro"), "ro");
  });

  it("formats Romanian points with the right ending", () => {
    assert.equal(formatAmbassadorPoints(1, "ro"), "1 punct");
    assert.equal(formatAmbassadorPoints(5, "ro"), "5 puncte");
    assert.equal(formatAmbassadorPoints(20, "ro"), "20 de puncte");
    assert.equal(formatAmbassadorPoints(0, "en"), "0 points");
  });

  it("shows Romanian level names, actions, rewards, and errors", () => {
    assert.equal(ambassadorLevelName("Ambasador", "ro"), "Ambasador");
    assert.equal(ambassadorLevelName("Ambasador", "en"), "Ambassador");
    assert.equal(ambassadorCopy.ro.youAre("Ambasador"), "Ești Ambasador.");
    assert.equal(ambassadorActionLabel("OWN_POST", "ro", "Own post about the event"), "Postare proprie despre eveniment");
    assert.equal(ambassadorReward("Free raffle ticket", "ro"), "Bilet gratuit la tombolă");
    assert.equal(translateAmbassadorError("Invalid email or password.", "ro"), "Email sau parolă greșită.");
    assert.equal(translateAmbassadorError("Invalid email or password.", "en"), "Invalid email or password.");
  });
});
