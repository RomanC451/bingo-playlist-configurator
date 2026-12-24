import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";

export const AMBASSADOR_COOKIE = "bingo_ambassador";
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

function secret() {
  const value = process.env.AUTH_SECRET?.trim();
  if (!value) throw new Error("AUTH_SECRET must be set");
  return value;
}

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function createAmbassadorSessionValue(
  ambassadorId: string,
  sessionVersion: number,
  now = Date.now(),
) {
  const payload = `${ambassadorId}.${now + SESSION_MS}.${sessionVersion}`;
  return `${payload}.${sign(payload)}`;
}

export function readAmbassadorSessionValue(value: string | undefined, now = Date.now()) {
  if (!value) return null;
  const parts = value.split(".");
  if (parts.length !== 4) return null;
  const [ambassadorId, expiresAt, sessionVersion, signature] = parts;
  if (!ambassadorId || !expiresAt || sessionVersion == null || !signature) return null;
  const payload = `${ambassadorId}.${expiresAt}.${sessionVersion}`;
  const expected = sign(payload);
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  const expiry = Number(expiresAt);
  const version = Number(sessionVersion);
  if (!Number.isFinite(expiry) || expiry <= now) return null;
  if (!Number.isInteger(version) || version < 0) return null;
  return { ambassadorId, sessionVersion: version };
}

export async function setAmbassadorSession(ambassadorId: string, sessionVersion: number) {
  const store = await cookies();
  store.set(AMBASSADOR_COOKIE, createAmbassadorSessionValue(ambassadorId, sessionVersion), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MS / 1000,
  });
}

export async function clearAmbassadorSession() {
  const store = await cookies();
  store.delete(AMBASSADOR_COOKIE);
}

export async function currentAmbassadorId() {
  const store = await cookies();
  const session = readAmbassadorSessionValue(store.get(AMBASSADOR_COOKIE)?.value);
  if (!session) return null;

  const ambassador = await prisma.ambassador.findUnique({
    where: { id: session.ambassadorId },
    select: { id: true, sessionVersion: true },
  });
  if (!ambassador || ambassador.sessionVersion !== session.sessionVersion) return null;
  return ambassador.id;
}
