import { NextResponse } from "next/server";
import { internalError } from "@/lib/api-errors";
import { proofConflicts } from "@/lib/ambassadors/duplicates";
import { latestEdition } from "@/lib/ambassadors/queries";
import { normalizeProofUrl, proofImageFromFile } from "@/lib/ambassadors/proof";
import { isSocialActionType } from "@/lib/ambassadors/scoring";
import { currentAmbassadorId } from "@/lib/ambassadors/session";
import { proofHash } from "@/lib/ambassadors/proof-hash";
import { prisma } from "@/lib/db";
import { notifyAfterResponse } from "@/lib/push/send";

export async function POST(request: Request) {
  const ambassadorId = await currentAmbassadorId();
  if (!ambassadorId) return internalError("Sign in as an ambassador.", 401);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return internalError("Choose an activity and upload a screenshot.", 400);
  }

  const type = String(form.get("type") ?? "");
  if (!isSocialActionType(type)) return internalError("Choose an activity from the list.", 400);

  const file = form.get("proof");
  if (!(file instanceof File)) return internalError("Upload a screenshot of the action.", 400);
  const proofCheck = proofImageFromFile(file);
  if (proofCheck.error) return internalError(proofCheck.error, 400);

  const proofUrl = normalizeProofUrl(String(form.get("proofUrl") ?? ""));
  if (proofUrl.error) return internalError(proofUrl.error, 400);

  const note = String(form.get("note") ?? "").trim();
  if (note.length > 500) return internalError("Keep the note under 500 characters.", 400);

  try {
    const ambassador = await prisma.ambassador.findUnique({
      where: { id: ambassadorId },
      select: { name: true, status: true, code: true },
    });
    if (!ambassador) return internalError("Sign in as an ambassador.", 401);
    if (ambassador.status !== "APPROVED" || !ambassador.code) {
      return internalError("Confirm your signup and choose a code before adding an action.", 403);
    }

    const edition = await latestEdition();
    if (!edition) return internalError("Actions cannot be submitted yet.", 409);

    const bytes = new Uint8Array(await file.arrayBuffer());
    const hash = proofHash(bytes);

    const action = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Ambassador" WHERE id = ${ambassadorId} FOR UPDATE`;
      const existing = await tx.ambassadorAction.findMany({
        where: {
          ambassadorId,
          status: { not: "REJECTED" },
          type: { not: "PARTICIPANT" },
        },
        select: { id: true, proofHash: true, proofUrl: true, proofImage: true },
      });
      if (proofConflicts({ proofHash: hash, proofUrl: proofUrl.url }, existing)) {
        return null;
      }

      return tx.ambassadorAction.create({
        data: {
          ambassadorId,
          editionId: edition.id,
          type,
          proofUrl: proofUrl.url,
          proofImage: Buffer.from(bytes),
          proofMimeType: proofCheck.mimeType,
          proofHash: hash,
          note: note || null,
        },
        select: { id: true },
      });
    });

    if (!action) return internalError("That screenshot or post link was already submitted.", 409);
    notifyAfterResponse([{ kind: "activitySubmitted", ambassadorName: ambassador.name, actionType: type }]);
    return NextResponse.json({ id: action.id }, { status: 201 });
  } catch (err) {
    console.error(err);
    return internalError("Could not save the action.");
  }
}
