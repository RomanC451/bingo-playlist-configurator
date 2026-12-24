import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { internalError } from "@/lib/api-errors";
import { requireAuth } from "@/lib/api-auth";
import { prisma } from "@/lib/db";

const eventDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .transform((value, ctx) => {
    const [yearText, monthText, dayText] = value.split("-");
    const year = Number(yearText);
    const month = Number(monthText);
    const day = Number(dayText);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      ctx.addIssue({ code: "custom", message: "Invalid date" });
      return z.NEVER;
    }
    return date;
  });

const createEditionSchema = z.object({
  name: z.string().trim().min(1).max(120),
  eventDate: eventDateSchema,
});

function dateOnly(value: Date | null) {
  if (!value) return null;
  const year = value.getUTCFullYear();
  const month = String(value.getUTCMonth() + 1).padStart(2, "0");
  const day = String(value.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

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
        eventDate: true,
        sourceFileName: true,
        sourceUploadedAt: true,
      },
    });
    return NextResponse.json({
      editions: editions.map((edition) => ({
        ...edition,
        eventDate: dateOnly(edition.eventDate),
        sourceUploadedAt: edition.sourceUploadedAt?.toISOString() ?? null,
      })),
    });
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
    const missingDate = parsed.error.issues.some((issue) => issue.path[0] === "eventDate");
    const missingName = parsed.error.issues.some((issue) => issue.path[0] === "name");
    if (missingName && missingDate) {
      return internalError("Enter an edition name and the date it took place.", 400);
    }
    if (missingDate) return internalError("Enter the date the edition took place.", 400);
    return internalError("Enter an edition name.", 400);
  }

  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const edition = await prisma.$transaction(async (tx) => {
          const latest = await tx.bingoEdition.aggregate({ _max: { number: true } });
          const number = (latest._max.number ?? 0) + 1;
          return tx.bingoEdition.create({
            data: { number, name: parsed.data.name, eventDate: parsed.data.eventDate },
            select: { id: true, number: true, name: true, eventDate: true },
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
