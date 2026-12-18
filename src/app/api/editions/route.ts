import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { internalError } from "@/lib/api-errors";
import { requireAuth } from "@/lib/api-auth";
import { prisma } from "@/lib/db";

const createEditionSchema = z.object({
  name: z.string().trim().min(1).max(120),
});

export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const editions = await prisma.bingoEdition.findMany({
      orderBy: { number: "desc" },
      select: {
        id: true,
        number: true,
        name: true,
        sourceFileName: true,
        sourceUploadedAt: true,
      },
    });
    return NextResponse.json({ editions });
  } catch (err) {
    console.error(err);
    return internalError("Could not load editions.");
  }
}

export async function POST(request: Request) {
  const { error } = await requireAuth();
  if (error) return error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return internalError("Edition name is required.", 400);
  }

  const parsed = createEditionSchema.safeParse(body);
  if (!parsed.success) {
    return internalError("Enter an edition name.", 400);
  }

  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const edition = await prisma.$transaction(async (tx) => {
          const latest = await tx.bingoEdition.aggregate({ _max: { number: true } });
          const number = (latest._max.number ?? 0) + 1;
          return tx.bingoEdition.create({
            data: { number, name: parsed.data.name },
            select: { id: true, number: true, name: true },
          });
        });
        return NextResponse.json({ edition }, { status: 201 });
      } catch (err) {
        const retry =
          attempt < 2 &&
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === "P2002";
        if (!retry) throw err;
      }
    }
    return internalError("Could not create the edition.");
  } catch (err) {
    console.error(err);
    return internalError("Could not create the edition.");
  }
}
