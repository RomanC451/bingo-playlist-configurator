import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { internalError } from "@/lib/api-errors";
import { setAmbassadorSession } from "@/lib/ambassadors/session";
import { prisma } from "@/lib/db";
import { notifyAfterResponse } from "@/lib/push/send";

const registerSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(200),
  password: z.string().min(8).max(128),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return internalError("Enter your name, email, and password.", 400);
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return internalError("Enter your name, a valid email, and a password of at least 8 characters.", 400);
  }

  const email = parsed.data.email.toLowerCase();

  try {
    const existing = await prisma.ambassador.findUnique({ where: { email } });
    if (existing?.status === "REJECTED") {
      return internalError("That email was not confirmed. Sign in to request access again.", 409);
    }
    if (existing) {
      return internalError("That email is already registered.", 409);
    }

    const ambassador = await prisma.ambassador.create({
      data: {
        name: parsed.data.name,
        email,
        passwordHash: await bcrypt.hash(parsed.data.password, 12),
      },
      select: { id: true, name: true, sessionVersion: true },
    });
    await setAmbassadorSession(ambassador.id, ambassador.sessionVersion);
    notifyAfterResponse([{ kind: "ambassadorSignedUp", ambassadorName: ambassador.name }]);
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (err) {
    console.error(err);
    return internalError("Could not create the ambassador account.");
  }
}
