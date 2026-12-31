import "server-only";

import { isDevLoginPrefillEnabled } from "@/lib/dev-login-prefill";

export type LoginDefaults = {
  email: string;
  password: string;
};

const EMPTY_LOGIN_DEFAULTS: LoginDefaults = { email: "", password: "" };

/** Matches the organizer account in `e2e/helpers/seed.ts`. */
const DEV_ORGANIZER_LOGIN: LoginDefaults = {
  email: "e2e@test.local",
  password: "testpassword123",
};

/** Matches the first ambassador in `scripts/seed-ambassador-ranking.ts`. */
const DEV_AMBASSADOR_LOGIN: LoginDefaults = {
  email: "ranking-elena@test.local",
  password: "testpassword123",
};

export function organizerLoginDefaults(): LoginDefaults {
  return isDevLoginPrefillEnabled() ? DEV_ORGANIZER_LOGIN : EMPTY_LOGIN_DEFAULTS;
}

export function ambassadorLoginDefaults(): LoginDefaults {
  return isDevLoginPrefillEnabled() ? DEV_AMBASSADOR_LOGIN : EMPTY_LOGIN_DEFAULTS;
}
