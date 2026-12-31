import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  AMBASSADOR_GOOGLE_STATE_COOKIE,
  decideGoogleAmbassadorSignIn,
  exchangeGoogleCode,
  googleAuthConfigured,
  googleDisplayName,
  readAmbassadorGoogleState,
} from "@/lib/ambassadors/google-auth";
import { AMBASSADOR_ROUTES } from "@/lib/ambassadors/routes";
import { setAmbassadorSession } from "@/lib/ambassadors/session";
import { prisma } from "@/lib/db";
import { notifyAfterResponse } from "@/lib/push/send";

function loginRedirect(request: Request, error?: string) {
  const url = new URL(AMBASSADOR_ROUTES.login, request.url);
  if (error) url.searchParams.set("error", error);
  return NextResponse.redirect(url);
}

export async function GET(request: Request) {
  const store = await cookies();
  const cookieState = store.get(AMBASSADOR_GOOGLE_STATE_COOKIE)?.value;
  store.delete(AMBASSADOR_GOOGLE_STATE_COOKIE);

  if (!googleAuthConfigured()) return loginRedirect(request, "google");

  const url = new URL(request.url);
  if (url.searchParams.get("error")) return loginRedirect(request, "google");

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const parsedState = state ? readAmbassadorGoogleState(state) : null;
  if (!code || !state || !cookieState || cookieState !== state || !parsedState) {
    return loginRedirect(request, "google");
  }

  try {
    const profile = await exchangeGoogleCode({
      code,
      redirectUri: parsedState.redirectUri,
      clientId: process.env.AUTH_GOOGLE_ID!.trim(),
      clientSecret: process.env.AUTH_GOOGLE_SECRET!.trim(),
    });

    const email = profile.email.trim().toLowerCase();
    const existing = email
      ? await prisma.ambassador.findUnique({
          where: { email },
          select: { id: true, status: true, sessionVersion: true, name: true },
        })
      : null;

    const decision = decideGoogleAmbassadorSignIn({
      email: profile.email,
      emailVerified: profile.emailVerified,
      existing,
    });

    if (decision.kind === "reject") return loginRedirect(request, "google");

    if (decision.kind === "sign-in" && existing) {
      await setAmbassadorSession(existing.id, existing.sessionVersion);
      return NextResponse.redirect(new URL(AMBASSADOR_ROUTES.overview, request.url));
    }

    if (decision.kind !== "create") return loginRedirect(request, "google");

    const name = googleDisplayName(profile.name, decision.email);
    try {
      const created = await prisma.ambassador.create({
        data: {
          name,
          email: decision.email,
          passwordHash: await bcrypt.hash(randomBytes(32).toString("base64url"), 12),
          status: "APPROVED",
        },
        select: { id: true, name: true, sessionVersion: true },
      });
      await setAmbassadorSession(created.id, created.sessionVersion);
      notifyAfterResponse([{ kind: "ambassadorSignedUp", ambassadorName: created.name }]);
      return NextResponse.redirect(new URL(AMBASSADOR_ROUTES.overview, request.url));
    } catch (err) {
      const raced = await prisma.ambassador.findUnique({
        where: { email: decision.email },
        select: { id: true, sessionVersion: true },
      });
      if (!raced) throw err;
      await setAmbassadorSession(raced.id, raced.sessionVersion);
      return NextResponse.redirect(new URL(AMBASSADOR_ROUTES.overview, request.url));
    }
  } catch (err) {
    console.error(err);
    return loginRedirect(request, "google");
  }
}
