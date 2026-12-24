import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { internalError } from "@/lib/api-errors";
import { setAmbassadorSession } from "@/lib/ambassadors/session";
import { prisma } from "@/lib/db";

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return internalError("Enter your email and password.", 400);
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return internalError("Invalid email or password.", 401);

  try {
    const ambassador = await prisma.ambassador.findUnique({
      where: { email: parsed.data.email.toLowerCase() },
    });
    if (!ambassador) return internalError("Invalid email or password.", 401);
    const valid = await bcrypt.compare(parsed.data.password, ambassador.passwordHash);
    if (!valid) return internalError("Invalid email or password.", 401);

    await setAmbassadorSession(ambassador.id, ambassador.sessionVersion);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error(err);
    return internalError("Could not sign in.");
  }
}
