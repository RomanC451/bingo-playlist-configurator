import { createHmac, randomBytes, timingSafeEqual } from "crypto";

const STATE_TTL_MS = 10 * 60 * 1000;
export const AMBASSADOR_GOOGLE_STATE_COOKIE = "bingo_ambassador_google";
export const AMBASSADOR_GOOGLE_CALLBACK_PATH = "/api/ambassador/google/callback";
export const ORGANIZER_GOOGLE_CALLBACK_PATH = "/api/auth/callback/google";

export type GoogleAmbassadorProfile = {
  email: string;
  emailVerified: boolean;
  name: string | null;
};

export type GoogleSignInDecision =
  | { kind: "reject"; reason: "unverified" | "missing-email" }
  | { kind: "sign-in"; email: string }
  | { kind: "create"; email: string; name: string };

type ExistingAmbassador = { id: string; status: string } | null;

export function googleAuthConfigured(env: NodeJS.Dict<string> = process.env) {
  return Boolean(env.AUTH_GOOGLE_ID?.trim() && env.AUTH_GOOGLE_SECRET?.trim());
}

export function ambassadorGoogleRedirectUri(origin: string) {
  return `${origin.replace(/\/$/, "")}${AMBASSADOR_GOOGLE_CALLBACK_PATH}`;
}

export function requestOrigin(request: Request) {
  const url = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const host = forwardedHost?.split(",")[0]?.trim();
  if (!host) return url.origin;
  const protocol = (
    request.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "")
  )
    .split(",")[0]
    ?.trim();
  if (!protocol) return url.origin;
  return `${protocol}://${host}`;
}

function secret() {
  const value = process.env.AUTH_SECRET?.trim();
  if (!value) throw new Error("AUTH_SECRET must be set");
  return value;
}

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function createAmbassadorGoogleState(redirectUri: string, now = Date.now()) {
  const payload = Buffer.from(
    JSON.stringify({
      purpose: "ambassador-google",
      redirectUri,
      expires: now + STATE_TTL_MS,
      nonce: randomBytes(16).toString("hex"),
    }),
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function readAmbassadorGoogleState(state: string, now = Date.now()) {
  const dotIndex = state.lastIndexOf(".");
  if (dotIndex === -1) return null;
  const payload = state.slice(0, dotIndex);
  const signature = state.slice(dotIndex + 1);
  const expected = sign(payload);
  try {
    const left = Buffer.from(signature);
    const right = Buffer.from(expected);
    if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  } catch {
    return null;
  }

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as {
      purpose?: string;
      redirectUri?: string;
      expires?: number;
      nonce?: string;
    };
    if (
      data.purpose !== "ambassador-google" ||
      !data.redirectUri ||
      !data.expires ||
      !data.nonce ||
      now > data.expires
    ) {
      return null;
    }
    return { redirectUri: data.redirectUri, nonce: data.nonce };
  } catch {
    return null;
  }
}

export function googleAuthorizationUrl(input: {
  clientId: string;
  redirectUri: string;
  state: string;
}) {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", input.clientId);
  url.searchParams.set("redirect_uri", input.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", input.state);
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

export function normalizeGoogleEmail(email: string | null | undefined) {
  const value = email?.trim().toLowerCase() ?? "";
  return value.includes("@") ? value : null;
}

export function googleDisplayName(name: string | null | undefined, email: string) {
  const trimmed = name?.trim();
  if (trimmed) return trimmed.slice(0, 100);
  return email.split("@")[0]?.slice(0, 100) || "Ambassador";
}

/**
 * Existing ambassadors of any stored status sign in.
 * An unknown verified email creates an account. Unverified Google emails do not.
 */
export function decideGoogleAmbassadorSignIn(input: {
  email: string | null | undefined;
  emailVerified: boolean;
  existing: ExistingAmbassador;
}): GoogleSignInDecision {
  const email = normalizeGoogleEmail(input.email);
  if (!email) return { kind: "reject", reason: "missing-email" };
  if (!input.emailVerified) return { kind: "reject", reason: "unverified" };
  if (input.existing) return { kind: "sign-in", email };
  return { kind: "create", email, name: googleDisplayName(null, email) };
}

export async function exchangeGoogleCode(input: {
  code: string;
  redirectUri: string;
  clientId: string;
  clientSecret: string;
  fetchImpl?: typeof fetch;
}): Promise<GoogleAmbassadorProfile> {
  const fetchImpl = input.fetchImpl ?? fetch;
  const tokenResponse = await fetchImpl("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: input.code,
      client_id: input.clientId,
      client_secret: input.clientSecret,
      redirect_uri: input.redirectUri,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenResponse.ok) throw new Error("Google token exchange failed");
  const tokenBody = (await tokenResponse.json()) as { access_token?: string };
  if (!tokenBody.access_token) throw new Error("Google token exchange failed");

  const profileResponse = await fetchImpl("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${tokenBody.access_token}` },
  });
  if (!profileResponse.ok) throw new Error("Google profile lookup failed");
  const profile = (await profileResponse.json()) as {
    email?: string;
    email_verified?: boolean | string;
    name?: string;
  };
  return {
    email: profile.email ?? "",
    emailVerified: profile.email_verified === true || profile.email_verified === "true",
    name: profile.name ?? null,
  };
}
