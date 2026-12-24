import { NextResponse } from "next/server";
import { internalError } from "@/lib/api-errors";
import { requireAuth } from "@/lib/api-auth";
import { prisma } from "@/lib/db";
import { getAudioObjectBuffer, isS3AudioConfigError } from "@/lib/s3-audio";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

function attachmentName(filename: string) {
  const safe = filename.replace(/[\r\n"]/g, "").trim() || "edition.xlsx";
  const ascii = safe.replace(/[^\x20-\x7E]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(safe)}`;
}

export async function GET(_request: Request, context: RouteContext) {
  const { error } = await requireAuth();
  if (error) return error;

  const { id } = await context.params;

  try {
    const edition = await prisma.bingoEdition.findUnique({
      where: { id },
      select: { sourceFileName: true, sourceFileKey: true },
    });
    if (!edition?.sourceFileKey) return internalError("Edition not found.", 404);

    const bytes = await getAudioObjectBuffer(edition.sourceFileKey);
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": attachmentName(edition.sourceFileName ?? "edition.xlsx"),
        "Content-Length": String(bytes.length),
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    console.error(err);
    if (isS3AudioConfigError(err)) return internalError(err.message, 503);
    return internalError("Could not download the Excel file.");
  }
}
