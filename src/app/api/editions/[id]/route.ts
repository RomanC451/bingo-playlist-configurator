import { NextResponse } from "next/server";
import { z } from "zod";
import { internalError } from "@/lib/api-errors";
import { requireAuth } from "@/lib/api-auth";
import { editionComparison } from "@/lib/editions/edition-comparison";
import { editionImportSummary } from "@/lib/editions/edition-summary";
import { prisma } from "@/lib/db";
import { deleteAudioObject } from "@/lib/s3-audio";

type RouteContext = { params: Promise<{ id: string }> };

function money(value: { toFixed: (digits: number) => string } | null) {
  return value == null ? null : value.toFixed(2);
}

function dateOnly(value: Date | null) {
  if (!value) return null;
  const year = value.getUTCFullYear();
  const month = String(value.getUTCMonth() + 1).padStart(2, "0");
  const day = String(value.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export async function GET(_request: Request, context: RouteContext) {
  const { error } = await requireAuth();
  if (error) return error;

  const { id } = await context.params;

  try {
    const edition = await prisma.bingoEdition.findUnique({
      where: { id },
      select: {
        id: true,
        number: true,
        name: true,
        eventDate: true,
        sourceFileName: true,
        sourceUploadedAt: true,
        sourceFileKey: true,
        participants: {
          orderBy: { sourceRow: "asc" },
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
            headcount: true,
            ageBand: true,
            gdpr: true,
            newsCote: true,
            whatsapp: true,
            surprise: true,
            paymentStatus: true,
            opAmount: true,
            cashAmount: true,
          },
        },
        expenses: {
          orderBy: { sourceRow: "asc" },
          select: { id: true, name: true, amount: true },
        },
        incomes: {
          orderBy: { sourceRow: "asc" },
          select: { id: true, name: true, opAmount: true, cashAmount: true },
        },
        sponsorships: {
          orderBy: { sourceRow: "asc" },
          select: { id: true, name: true, amount: true },
        },
      },
    });
    if (!edition) return internalError("Edition not found.", 404);

    const summary = edition.sourceFileKey
      ? await editionImportSummary(edition.id, edition.number)
      : null;
    const comparison = summary
      ? await editionComparison(edition.id, edition.number, summary)
      : null;

    return NextResponse.json({
      edition: {
        id: edition.id,
        number: edition.number,
        name: edition.name,
        eventDate: dateOnly(edition.eventDate),
        sourceFileName: edition.sourceFileName,
        sourceUploadedAt: edition.sourceUploadedAt?.toISOString() ?? null,
        hasFile: Boolean(edition.sourceFileKey),
        summary,
        comparison,
        participants: edition.participants.map((row) => ({
          id: row.id,
          name: row.name,
          phone: row.phone,
          email: row.email,
          headcount: row.headcount,
          ageBand: row.ageBand,
          gdpr: row.gdpr,
          newsCote: row.newsCote,
          whatsapp: row.whatsapp,
          surprise: row.surprise,
          paymentStatus: row.paymentStatus,
          opAmount: money(row.opAmount),
          cashAmount: money(row.cashAmount),
        })),
        expenses: edition.expenses.map((row) => ({
          id: row.id,
          name: row.name,
          amount: money(row.amount),
        })),
        incomes: edition.incomes.map((row) => ({
          id: row.id,
          name: row.name,
          opAmount: money(row.opAmount),
          cashAmount: money(row.cashAmount),
        })),
        sponsorships: edition.sponsorships.map((row) => ({
          id: row.id,
          name: row.name,
          amount: money(row.amount),
        })),
      },
    });
  } catch (err) {
    console.error(err);
    return internalError("Could not load the edition.");
  }
}

const renameEditionSchema = z.object({
  name: z.string().trim().min(1).max(120),
});

export async function PATCH(request: Request, context: RouteContext) {
  const { error } = await requireAuth();
  if (error) return error;

  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return internalError("Enter an edition name.", 400);
  }

  const parsed = renameEditionSchema.safeParse(body);
  if (!parsed.success) return internalError("Enter an edition name.", 400);

  try {
    const existing = await prisma.bingoEdition.findUnique({ where: { id }, select: { id: true } });
    if (!existing) return internalError("Edition not found.", 404);

    const edition = await prisma.bingoEdition.update({
      where: { id },
      data: { name: parsed.data.name },
      select: { id: true, name: true },
    });
    return NextResponse.json({ edition });
  } catch (err) {
    console.error(err);
    return internalError("Could not rename the edition.");
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { error } = await requireAuth();
  if (error) return error;

  const { id } = await context.params;

  try {
    const edition = await prisma.bingoEdition.findUnique({
      where: { id },
      select: { id: true, sourceFileKey: true },
    });
    if (!edition) return internalError("Edition not found.", 404);

    if (edition.sourceFileKey) {
      await deleteAudioObject(edition.sourceFileKey).catch((deleteError) => {
        console.error(deleteError);
      });
    }

    await prisma.bingoEdition.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(err);
    return internalError("Could not delete the edition.");
  }
}
