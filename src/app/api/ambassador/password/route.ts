import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { internalError } from "@/lib/api-errors";
import { currentAmbassadorId, setAmbassadorSession } from "@/lib/ambassadors/session";
import { prisma } from "@/lib/db";

const passwordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

export async function POST(request: Request) {
  const ambassadorId = await currentAmbassadorId();
  if (!ambassadorId) return internalError("Sign in as an ambassador.", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return internalError("Enter your current password and a new password.", 400);
  }

  const parsed = passwordSchema.safeParse(body);
  if (!parsed.success) {
    return internalError("Enter your current password and a new password of at least 8 characters.", 400);
  }

  try {
    const ambassador = await prisma.ambassador.findUnique({
      where: { id: ambassadorId },
      select: { passwordHash: true },
    });
    if (!ambassador) return internalError("Sign in as an ambassador.", 401);
    const valid = await bcrypt.compare(parsed.data.currentPassword, ambassador.passwordHash);
    if (!valid) return internalError("Current password is incorrect.", 400);

    const updated = await prisma.ambassador.update({
      where: { id: ambassadorId },
      data: {
        passwordHash: await bcrypt.hash(parsed.data.newPassword, 12),
        sessionVersion: { increment: 1 },
      },
      select: { sessionVersion: true },
    });
    await setAmbassadorSession(ambassadorId, updated.sessionVersion);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error(err);
    return internalError("Could not change the password.");
  }
}
