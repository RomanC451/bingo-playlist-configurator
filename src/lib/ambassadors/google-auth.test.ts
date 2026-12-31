import assert from "node:assert/strict";
import { before, describe, it } from "node:test";

process.env.AUTH_SECRET = "test-ambassador-google-secret";

let googleAuth: typeof import("./google-auth.ts");

before(async () => {
  googleAuth = await import("./google-auth.ts");
});

describe("ambassador google sign-in", () => {
  it("signs in an approved ambassador", () => {
    assert.deepEqual(
      googleAuth.decideGoogleAmbassadorSignIn({
        email: "Maria@Example.com",
        emailVerified: true,
        existing: { id: "amb_approved", status: "APPROVED" },
      }),
      { kind: "sign-in", email: "maria@example.com" },
    );
  });

  it("signs in a pending ambassador", () => {
    assert.deepEqual(
      googleAuth.decideGoogleAmbassadorSignIn({
        email: "pending@example.com",
        emailVerified: true,
        existing: { id: "amb_pending", status: "PENDING" },
      }),
      { kind: "sign-in", email: "pending@example.com" },
    );
  });

  it("signs in a rejected ambassador", () => {
    assert.deepEqual(
      googleAuth.decideGoogleAmbassadorSignIn({
        email: "rejected@example.com",
        emailVerified: true,
        existing: { id: "amb_rejected", status: "REJECTED" },
      }),
      { kind: "sign-in", email: "rejected@example.com" },
    );
  });

  it("creates an ambassador when the verified email is unknown", () => {
    assert.deepEqual(
      googleAuth.decideGoogleAmbassadorSignIn({
        email: "new@example.com",
        emailVerified: true,
        existing: null,
      }),
      { kind: "create", email: "new@example.com", name: "new" },
    );
  });

  it("rejects an unverified Google email", () => {
    assert.deepEqual(
      googleAuth.decideGoogleAmbassadorSignIn({
        email: "new@example.com",
        emailVerified: false,
        existing: null,
      }),
      { kind: "reject", reason: "unverified" },
    );
  });

  it("hides Google sign-in when the shared client keys are missing", () => {
    assert.equal(googleAuth.googleAuthConfigured({}), false);
    assert.equal(
      googleAuth.googleAuthConfigured({ AUTH_GOOGLE_ID: "id", AUTH_GOOGLE_SECRET: "" }),
      false,
    );
    assert.equal(
      googleAuth.googleAuthConfigured({ AUTH_GOOGLE_ID: "id", AUTH_GOOGLE_SECRET: "secret" }),
      true,
    );
  });

  it("keeps the ambassador callback separate from the organizer callback", () => {
    assert.equal(googleAuth.AMBASSADOR_GOOGLE_CALLBACK_PATH, "/api/ambassador/google/callback");
    assert.equal(googleAuth.ORGANIZER_GOOGLE_CALLBACK_PATH, "/api/auth/callback/google");
    assert.notEqual(
      googleAuth.AMBASSADOR_GOOGLE_CALLBACK_PATH,
      googleAuth.ORGANIZER_GOOGLE_CALLBACK_PATH,
    );
    assert.equal(
      googleAuth.ambassadorGoogleRedirectUri("http://127.0.0.1:3000"),
      "http://127.0.0.1:3000/api/ambassador/google/callback",
    );
  });

  it("accepts a freshly signed ambassador state and rejects a tampered one", () => {
    const state = googleAuth.createAmbassadorGoogleState(
      "http://127.0.0.1:3000/api/ambassador/google/callback",
      1_000,
    );
    assert.deepEqual(googleAuth.readAmbassadorGoogleState(state, 1_000), {
      redirectUri: "http://127.0.0.1:3000/api/ambassador/google/callback",
      nonce: googleAuth.readAmbassadorGoogleState(state, 1_000)?.nonce,
    });
    assert.equal(googleAuth.readAmbassadorGoogleState(`${state}x`, 1_000), null);
    assert.equal(googleAuth.readAmbassadorGoogleState(state, 1_000 + 11 * 60 * 1000), null);
  });
});
