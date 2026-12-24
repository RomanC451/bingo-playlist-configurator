import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { internalError } from "@/lib/api-errors";
import { setAmbassadorSession } from "@/lib/ambassadors/session";
import { prisma } from "@/lib/db";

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
    if (existing && existing.status !== "REJECTED") {
      return internalError("That email is already registered.", 409);
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const ambassador = existing
      ? await prisma.ambassador.update({
          where: { id: existing.id },
          data: {
            name: parsed.data.name,
            passwordHash,
            status: "PENDING",
            reviewNote: null,
            reviewedAt: null,
            reviewedByUserId: null,
          },
          select: { id: true },
        })
      : await prisma.ambassador.create({
          data: {
            name: parsed.data.name,
            email,
            passwordHash,
          },
          select: { id: true },
        });
    await setAmbassadorSession(ambassador.id);
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (err) {
    console.error(err);
    return internalError("Could not create the ambassador account.");
  }
}
