import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { pushConfig } from "./config.ts";
import { canClaimSubscription, isAllowedPushEndpoint, parsePushSubscription } from "./subscription.ts";

describe("push config", () => {
  const keys = { VAPID_PUBLIC_KEY: "pub", VAPID_PRIVATE_KEY: "priv", VAPID_SUBJECT: "mailto:team@example.com" };

  it("is off when any VAPID variable is missing", () => {
    assert.equal(pushConfig({}), null);
    assert.equal(pushConfig({ ...keys, VAPID_PRIVATE_KEY: "" }), null);
    assert.equal(pushConfig({ ...keys, VAPID_SUBJECT: undefined }), null);
  });

  it("needs a mailto or https subject", () => {
    assert.equal(pushConfig({ ...keys, VAPID_SUBJECT: "team@example.com" }), null);
    assert.deepEqual(pushConfig({ ...keys, VAPID_SUBJECT: "https://bingo.example.com" }), {
      publicKey: "pub",
      privateKey: "priv",
      subject: "https://bingo.example.com",
    });
  });
});

describe("push subscription input", () => {
  it("accepts public HTTPS push services", () => {
    assert.equal(isAllowedPushEndpoint("https://fcm.googleapis.com/fcm/send/abc"), true);
    assert.equal(isAllowedPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/abc"), true);
    assert.equal(isAllowedPushEndpoint("https://web.push.apple.com/abc"), true);
  });

  it("rejects endpoints that would make the server call private hosts", () => {
    assert.equal(isAllowedPushEndpoint("http://fcm.googleapis.com/fcm/send/abc"), false);
    assert.equal(isAllowedPushEndpoint("https://127.0.0.1/push"), false);
    assert.equal(isAllowedPushEndpoint("https://169.254.169.254/latest"), false);
    assert.equal(isAllowedPushEndpoint("https://[::1]/push"), false);
    assert.equal(isAllowedPushEndpoint("https://localhost/push"), false);
    assert.equal(isAllowedPushEndpoint("https://db.internal/push"), false);
    assert.equal(isAllowedPushEndpoint("https://user:pass@push.example.com/x"), false);
    assert.equal(isAllowedPushEndpoint("not a url"), false);
  });

  it("parses a browser subscription", () => {
    const parsed = parsePushSubscription({
      subscription: { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { p256dh: "k", auth: "a" } },
      locale: "ro",
      sync: true,
    });
    assert.equal(parsed?.subscription.endpoint, "https://fcm.googleapis.com/fcm/send/abc");
    assert.equal(parsed?.sync, true);
    assert.equal(parsePushSubscription({ subscription: { endpoint: "https://fcm.googleapis.com/x" } }), null);
  });
});

describe("push subscription ownership", () => {
  const organizer = { userId: "user-1", ambassadorId: null };
  const ambassador = { userId: null, ambassadorId: "amb-1" };

  it("claims a new or unowned browser subscription", () => {
    assert.equal(canClaimSubscription(null, organizer, false), true);
    assert.equal(canClaimSubscription({ userId: null, ambassadorId: null }, organizer, false), true);
  });

  it("re-syncs a subscription the same account already owns", () => {
    assert.equal(canClaimSubscription(organizer, organizer, false), true);
  });

  it("does not take over another account's subscription on page load", () => {
    assert.equal(canClaimSubscription(ambassador, organizer, false), false);
    assert.equal(canClaimSubscription({ userId: "user-2", ambassadorId: null }, organizer, false), false);
  });

  it("takes over when the person turns notifications on", () => {
    assert.equal(canClaimSubscription(ambassador, organizer, true), true);
  });
});
