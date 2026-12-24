import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseLocale } from "../i18n/locale.ts";
import {
  ambassadorActionLabel,
  ambassadorCopy,
  ambassadorLevelName,
  ambassadorReward,
  formatAmbassadorPoints,
  translateAmbassadorError,
} from "./copy.ts";

describe("ambassador copy", () => {
  it("uses the shared language parser", () => {
    assert.equal(parseLocale(undefined), "en");
    assert.equal(parseLocale("de"), "en");
    assert.equal(parseLocale("ro"), "ro");
    assert.equal(ambassadorCopy.en.signInTitle, "Ambassador sign in");
    assert.equal(ambassadorCopy.ro.signInTitle, "Autentificare ambasador");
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
