import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  AMBASSADOR_GOOGLE_STATE_COOKIE,
  ambassadorGoogleRedirectUri,
  createAmbassadorGoogleState,
  googleAuthConfigured,
  googleAuthorizationUrl,
  requestOrigin,
} from "@/lib/ambassadors/google-auth";
import { AMBASSADOR_ROUTES } from "@/lib/ambassadors/routes";

export async function GET(request: Request) {
  const loginUrl = new URL(AMBASSADOR_ROUTES.login, request.url);
  if (!googleAuthConfigured()) {
    loginUrl.searchParams.set("error", "google");
    return NextResponse.redirect(loginUrl);
  }

  const origin = requestOrigin(request);
  const redirectUri = ambassadorGoogleRedirectUri(origin);
  const state = createAmbassadorGoogleState(redirectUri);
  const store = await cookies();
  store.set(AMBASSADOR_GOOGLE_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 10 * 60,
  });

  return NextResponse.redirect(
    googleAuthorizationUrl({
      clientId: process.env.AUTH_GOOGLE_ID!.trim(),
      redirectUri,
      state,
    }),
  );
}
