import { NextResponse } from "next/server";
import { internalError } from "@/lib/api-errors";
import { requireAmbassadorOrganizer } from "@/lib/ambassadors/organizer";
import { editionImportSummary } from "@/lib/editions/edition-summary";
import { parseEditionWorkbook } from "@/lib/editions/parse-edition";
import { replaceEditionRows } from "@/lib/editions/replace-edition";
import { prisma } from "@/lib/db";
import { buildUploadedAudioKey } from "@/lib/uploaded-audio";
import { deleteAudioObject, isS3AudioConfigError, putStoredObject } from "@/lib/s3-audio";

type RouteContext = { params: Promise<{ id: string }> };

const MAX_BYTES = 8 * 1024 * 1024;
const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export async function POST(request: Request, context: RouteContext) {
  const { session, error } = await requireAmbassadorOrganizer();
  if (error) return error;

  const { id } = await context.params;
  const userId = session!.user!.id;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return internalError("Upload an Excel file.", 400);
  }

  const file = form.get("file");
  if (!(file instanceof File)) return internalError("Upload an Excel file.", 400);
  const fileName = file.name.trim();
  if (!fileName.toLowerCase().endsWith(".xlsx")) {
    return internalError("Upload an .xlsx file.", 400);
  }
  if (file.size <= 0 || file.size > MAX_BYTES) {
    return internalError("The Excel file must be under 8 MB.", 400);
  }

  const confirm = form.get("confirm") === "true";

  try {
    const edition = await prisma.bingoEdition.findUnique({
      where: { id },
      select: { id: true, number: true, name: true, sourceFileKey: true },
    });
    if (!edition) return internalError("Edition not found.", 404);

    const bytes = new Uint8Array(await file.arrayBuffer());
    const parsed = parseEditionWorkbook(bytes);
    if (parsed.problems.length > 0) {
      return NextResponse.json(
        {
          error: "The Excel file has problems. Nothing was saved.",
          source: "internal",
          problems: parsed.problems,
        },
        { status: 400 },
      );
    }

    if (edition.sourceFileKey && !confirm) {
      return NextResponse.json(
        {
          error: `Replace the Excel file for edition ${edition.number}, ${edition.name}?`,
          source: "internal",
          requiresConfirmation: true,
        },
        { status: 409 },
      );
    }

    const fileKey = buildUploadedAudioKey(edition.id, String(Date.now()), "xlsx");
    await putStoredObject(fileKey, bytes, XLSX_TYPE);

    try {
      await replaceEditionRows({
        editionId: edition.id,
        userId,
        fileKey,
        fileName,
        parsed,
      });
    } catch (replaceError) {
      await deleteAudioObject(fileKey).catch(() => undefined);
      throw replaceError;
    }

    if (edition.sourceFileKey && edition.sourceFileKey !== fileKey) {
      await deleteAudioObject(edition.sourceFileKey).catch((deleteError) => {
        console.error(deleteError);
      });
    }

    const summary = await editionImportSummary(edition.id, edition.number);
    return NextResponse.json({
      edition: {
        id: edition.id,
        number: edition.number,
        name: edition.name,
        sourceFileName: fileName,
        sourceUploadedAt: new Date().toISOString(),
        hasFile: true,
        summary,
      },
    });
  } catch (err) {
    console.error(err);
    if (isS3AudioConfigError(err)) {
      return internalError("File storage is not configured.", 500);
    }
    return internalError("Could not import the Excel file.");
  }
}
