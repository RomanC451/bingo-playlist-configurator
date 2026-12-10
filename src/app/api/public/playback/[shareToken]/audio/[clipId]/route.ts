import { NextResponse } from "next/server";
import { PlaybackShareError, resolvePlaybackShareSession } from "@/lib/public-playback";
import { prisma } from "@/lib/db";
import { hasUploadedAudio } from "@/lib/uploaded-audio";
import { streamUploadedAudioResponse } from "@/lib/uploaded-audio-stream";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ shareToken: string; clipId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { shareToken, clipId } = await context.params;

  try {
    const bingoSession = await resolvePlaybackShareSession(shareToken);

    const clip = await prisma.trackClip.findFirst({
      where: { id: clipId, sessionId: bingoSession.id },
      select: { uploadedAudioKey: true },
    });

    if (!clip || !hasUploadedAudio(clip)) {
      return NextResponse.json({ error: "Uploaded audio not found" }, { status: 404 });
    }

    return streamUploadedAudioResponse(clip.uploadedAudioKey!, request);
  } catch (err) {
    if (err instanceof PlaybackShareError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    throw err;
  }
}
