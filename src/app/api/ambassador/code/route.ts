import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { internalError } from "@/lib/api-errors";
import { isValidAmbassadorCode, normalizeAmbassadorCode } from "@/lib/ambassadors/scoring";
import { currentAmbassadorId } from "@/lib/ambassadors/session";
import { prisma } from "@/lib/db";

const codeSchema = z.object({
  code: z.string(),
});

export async function POST(request: Request) {
  const ambassadorId = await currentAmbassadorId();
  if (!ambassadorId) return internalError("Sign in as an ambassador.", 401);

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
      where: { id: ambassadorId },
      select: { status: true, code: true },
    });
    if (!ambassador) return internalError("Sign in as an ambassador.", 401);
    if (ambassador.status !== "APPROVED") {
      return internalError("Your signup still needs to be confirmed.", 403);
    }
    if (ambassador.code) {
      return internalError("Your ambassador code is already set.", 409);
    }

    const updated = await prisma.ambassador.updateMany({
      where: { id: ambassadorId, code: null },
      data: { code },
    });
    if (updated.count === 0) {
      return internalError("Your ambassador code is already set.", 409);
    }
    return NextResponse.json({ code });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return internalError("That code is already taken.", 409);
    }
    console.error(err);
    return internalError("Could not save the code.");
  }
}
