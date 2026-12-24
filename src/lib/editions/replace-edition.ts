import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { ParsedEditionWorkbook } from "./parse-edition";

function decimalOrNull(value: number | null): Prisma.Decimal | null {
  if (value == null) return null;
  return new Prisma.Decimal(value.toFixed(2));
}

export async function replaceEditionRows(input: {
  editionId: string;
  userId: string;
  fileKey: string;
  fileName: string;
  parsed: ParsedEditionWorkbook;
}) {
  const { editionId, userId, fileKey, fileName, parsed } = input;
  await prisma.$transaction(async (tx) => {
    await tx.ambassadorAction.updateMany({
      where: { editionId, type: "PARTICIPANT", status: "APPROVED" },
      data: {
        status: "REJECTED",
        points: 0,
        participantId: null,
        reviewNote: "The edition workbook was replaced, so this registration credit was removed.",
        reviewedAt: new Date(),
      },
    });
    await tx.bingoEditionParticipant.deleteMany({ where: { editionId } });
    await tx.bingoEditionExpense.deleteMany({ where: { editionId } });
    await tx.bingoEditionIncome.deleteMany({ where: { editionId } });
    await tx.bingoEditionSponsorship.deleteMany({ where: { editionId } });

    if (parsed.participants.length > 0) {
      await tx.bingoEditionParticipant.createMany({
        data: parsed.participants.map((row) => ({
          editionId,
          sourceRow: row.sourceRow,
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
          opAmount: decimalOrNull(row.opAmount),
          cashAmount: decimalOrNull(row.cashAmount),
        })),
      });
    }

    if (parsed.expenses.length > 0) {
      await tx.bingoEditionExpense.createMany({
        data: parsed.expenses.map((row) => ({
          editionId,
          sourceRow: row.sourceRow,
          name: row.name,
          amount: decimalOrNull(row.amount),
        })),
      });
    }

    if (parsed.incomes.length > 0) {
      await tx.bingoEditionIncome.createMany({
        data: parsed.incomes.map((row) => ({
          editionId,
          sourceRow: row.sourceRow,
          name: row.name,
          opAmount: decimalOrNull(row.opAmount),
          cashAmount: decimalOrNull(row.cashAmount),
        })),
      });
    }

    if (parsed.sponsorships.length > 0) {
      await tx.bingoEditionSponsorship.createMany({
        data: parsed.sponsorships.map((row) => ({
          editionId,
          sourceRow: row.sourceRow,
          name: row.name,
          amount: decimalOrNull(row.amount),
        })),
      });
    }

    await tx.bingoEdition.update({
      where: { id: editionId },
      data: {
        sourceFileKey: fileKey,
        sourceFileName: fileName,
        sourceUploadedAt: new Date(),
        uploadedByUserId: userId,
      },
    });
  });
}
