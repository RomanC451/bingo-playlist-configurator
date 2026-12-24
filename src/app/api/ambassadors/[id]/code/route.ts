import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { internalError } from "@/lib/api-errors";
import { requireAmbassadorOrganizer } from "@/lib/ambassadors/organizer";
import { isValidAmbassadorCode, normalizeAmbassadorCode } from "@/lib/ambassadors/scoring";
import { prisma } from "@/lib/db";

type RouteContext = { params: Promise<{ id: string }> };

const codeSchema = z.object({
  code: z.string(),
});

export async function POST(request: Request, context: RouteContext) {
  const { error } = await requireAmbassadorOrganizer();
  if (error) return error;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return internalError("Enter a code.", 400);
  }

  const parsed = codeSchema.safeParse(body);
  if (!parsed.success) return internalError("Enter a code.", 400);

  const code = normalizeAmbassadorCode(parsed.data.code);
  if (!isValidAmbassadorCode(code)) {
    return internalError("Use 3 to 20 letters or numbers, for example MARIA10.", 400);
  }

  try {
    const ambassador = await prisma.ambassador.findUnique({
      where: { id },
      select: { id: true, status: true },
    });
    if (!ambassador) return internalError("Ambassador not found.", 404);
    if (ambassador.status !== "APPROVED") {
      return internalError("Confirm the signup before changing the code.", 409);
    }

    await prisma.ambassador.update({
      where: { id },
      data: { code },
    });
    return NextResponse.json({ code });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return internalError("That code is already taken.", 409);
    }
    console.error(err);
    return internalError("Could not save the code.");
  }
}
