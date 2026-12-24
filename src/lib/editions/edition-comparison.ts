import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { EditionFigures } from "./comparison";
import { editionImportSummary } from "./edition-summary";
import type { ImportSummary } from "./summary";

function asDecimal(value: Prisma.Decimal | null | undefined) {
  return value ?? new Prisma.Decimal(0);
}

function money(value: Prisma.Decimal) {
  return value.toFixed(2);
}

async function figuresFor(
  editionId: string,
  editionNumber: number,
  summary?: ImportSummary,
): Promise<EditionFigures> {
  const [participants, expenses, incomes, sponsorships, resolvedSummary] = await Promise.all([
    prisma.bingoEditionParticipant.aggregate({
      where: { editionId },
      _sum: { headcount: true, opAmount: true, cashAmount: true },
    }),
    prisma.bingoEditionExpense.aggregate({
      where: { editionId },
      _sum: { amount: true },
    }),
    prisma.bingoEditionIncome.aggregate({
      where: { editionId },
      _sum: { opAmount: true, cashAmount: true },
    }),
    prisma.bingoEditionSponsorship.aggregate({
      where: { editionId },
      _sum: { amount: true },
    }),
    summary ?? editionImportSummary(editionId, editionNumber),
  ]);

  const totalIncome = asDecimal(participants._sum.opAmount)
    .plus(asDecimal(participants._sum.cashAmount))
    .plus(asDecimal(incomes._sum.opAmount))
    .plus(asDecimal(incomes._sum.cashAmount));

  return {
    formRespondents: resolvedSummary.formRespondents,
    headcount: participants._sum.headcount ?? 0,
    newFormRespondents: resolvedSummary.newFormRespondents.length,
    totalIncome: money(totalIncome),
    totalExpenses: money(asDecimal(expenses._sum.amount)),
    totalSponsorships: money(asDecimal(sponsorships._sum.amount)),
  };
}

export async function editionComparison(editionId: string, editionNumber: number, currentSummary: ImportSummary) {
  const [current, previous] = await Promise.all([
    figuresFor(editionId, editionNumber, currentSummary),
    prisma.bingoEdition.findFirst({
      where: { number: { lt: editionNumber } },
      orderBy: { number: "desc" },
      select: { id: true, number: true, name: true, sourceFileKey: true },
    }),
  ]);

  const previousFigures = previous?.sourceFileKey
    ? await figuresFor(previous.id, previous.number)
    : null;

  return {
    previous: previous
      ? {
          id: previous.id,
          number: previous.number,
          name: previous.name,
          hasFile: Boolean(previous.sourceFileKey),
        }
      : null,
    current,
    previousFigures,
  };
}
