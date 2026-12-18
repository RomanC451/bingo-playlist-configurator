import { prisma } from "@/lib/db";
import { buildImportSummary, type ImportSummary } from "./summary";

export async function editionImportSummary(editionId: string, editionNumber: number): Promise<ImportSummary> {
  const [current, earlier] = await Promise.all([
    prisma.bingoEditionParticipant.findMany({
      where: { editionId },
      orderBy: { sourceRow: "asc" },
      select: { name: true },
    }),
    prisma.bingoEditionParticipant.findMany({
      where: { edition: { number: { lt: editionNumber } } },
      select: { name: true },
    }),
  ]);

  return buildImportSummary(
    current.map((row) => row.name),
    earlier.map((row) => row.name),
  );
}
