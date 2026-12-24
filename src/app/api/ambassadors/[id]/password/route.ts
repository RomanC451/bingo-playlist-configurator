import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { internalError } from "@/lib/api-errors";
import { requireAmbassadorOrganizer } from "@/lib/ambassadors/organizer";
import { prisma } from "@/lib/db";

type RouteContext = { params: Promise<{ id: string }> };

const passwordSchema = z.object({
  password: z.string().min(8).max(128),
});

export async function POST(request: Request, context: RouteContext) {
  const { error } = await requireAmbassadorOrganizer();
  if (error) return error;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return internalError("Enter a new password.", 400);
  }

  const parsed = passwordSchema.safeParse(body);
  if (!parsed.success) return internalError("Enter a new password of at least 8 characters.", 400);

  try {
    const ambassador = await prisma.ambassador.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!ambassador) return internalError("Ambassador not found.", 404);

    await prisma.ambassador.update({
      where: { id },
      data: {
        passwordHash: await bcrypt.hash(parsed.data.password, 12),
        sessionVersion: { increment: 1 },
      },
    });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error(err);
    return internalError("Could not reset the password.");
  }
}
