import { NextResponse } from "next/server";
import { internalError } from "@/lib/api-errors";
import { requireAuth } from "@/lib/api-auth";
import { prisma } from "@/lib/db";
import { buildParticipantDirectory } from "@/lib/editions/participant-directory";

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
    const rows = await prisma.bingoEditionParticipant.findMany({
      select: {
        name: true,
        phone: true,
        email: true,
        headcount: true,
        opAmount: true,
        cashAmount: true,
        paymentStatus: true,
        gdpr: true,
        newsCote: true,
        whatsapp: true,
        surprise: true,
        editionId: true,
        edition: { select: { number: true, name: true, eventDate: true } },
      },
    });

    return NextResponse.json({
      participants: buildParticipantDirectory(
        rows.map((row) => ({
          name: row.name,
          phone: row.phone,
          email: row.email,
          opAmount: row.opAmount == null ? null : Number(row.opAmount.toFixed(2)),
          cashAmount: row.cashAmount == null ? null : Number(row.cashAmount.toFixed(2)),
          headcount: row.headcount,
          paymentStatus: row.paymentStatus,
          gdpr: row.gdpr,
          newsCote: row.newsCote,
          whatsapp: row.whatsapp,
          surprise: row.surprise,
          editionId: row.editionId,
          editionNumber: row.edition.number,
          editionName: row.edition.name,
          editionDate: dateOnly(row.edition.eventDate),
        })),
      ),
    });
  } catch (err) {
    console.error(err);
    return internalError("Could not load participants.");
  }
}
