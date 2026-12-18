import { NextResponse } from "next/server";
import { internalError } from "@/lib/api-errors";
import { requireAuth } from "@/lib/api-auth";
import { editionImportSummary } from "@/lib/editions/edition-summary";
import { prisma } from "@/lib/db";

type RouteContext = { params: Promise<{ id: string }> };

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
        sourceFileName: true,
        sourceUploadedAt: true,
        sourceFileKey: true,
      },
    });
    if (!edition) return internalError("Edition not found.", 404);

    const summary = edition.sourceFileKey
      ? await editionImportSummary(edition.id, edition.number)
      : null;

    return NextResponse.json({
      edition: {
        id: edition.id,
        number: edition.number,
        name: edition.name,
        sourceFileName: edition.sourceFileName,
        sourceUploadedAt: edition.sourceUploadedAt?.toISOString() ?? null,
        hasFile: Boolean(edition.sourceFileKey),
        summary,
      },
    });
  } catch (err) {
    console.error(err);
    return internalError("Could not load the edition.");
  }
}
