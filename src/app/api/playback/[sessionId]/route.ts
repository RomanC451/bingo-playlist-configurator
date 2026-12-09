import { NextResponse } from "next/server";
import { internalError } from "@/lib/api-errors";
import { requireAuth } from "@/lib/api-auth";
import { attachPlaybackRanges } from "@/lib/track-summaries";
import { prisma } from "@/lib/db";
import { hasUploadedAudio } from "@/lib/uploaded-audio";
import { requireSessionAccess, teamAccessResponse } from "@/lib/team-auth";

type RouteContext = { params: Promise<{ sessionId: string }> };

async function loadSessionWithPlaybackClips(sessionId: string) {
  const bingoSession = await prisma.bingoSession.findUnique({
    where: { id: sessionId },
    include: {
      trackClips: {
        orderBy: { position: "asc" },
        include: {
          proposal: {
            include: {
              versions: {
                include: { createdBy: { select: { name: true, email: true } } },
                orderBy: { createdAt: "desc" },
              },
            },
          },
        },
      },
    },
  });

  if (!bingoSession) return null;

  const enrichedClips = attachPlaybackRanges(bingoSession.trackClips);

  return {
    id: bingoSession.id,
    name: bingoSession.name,
    trackClips: enrichedClips.map((clip) => ({
      id: clip.id,
      spotifyTrackId: clip.spotifyTrackId,
      trackName: clip.trackName,
      artistName: clip.artistName,
      albumArtUrl: clip.albumArtUrl,
      durationMs: clip.durationMs,
      position: clip.position,
      startMs: clip.playbackStartMs,
      endMs: clip.playbackEndMs,
      playbackRange: clip.playbackRange,
      hasUploadedAudio: hasUploadedAudio(clip),
      audioRevision: clip.uploadedAudioUploadedAt?.toISOString() ?? null,
    })),
  };
}

export async function GET(_request: Request, context: RouteContext) {
  const { session, error } = await requireAuth();
  if (error) return error;

  const { sessionId } = await context.params;

  try {
    await requireSessionAccess(sessionId, session!.user!.id);
    const bingoSessionWithClips = await loadSessionWithPlaybackClips(sessionId);
    if (!bingoSessionWithClips) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    return NextResponse.json({ session: bingoSessionWithClips });
  } catch (err) {
    const response = teamAccessResponse(err);
    if (response) return response;
    return internalError("Failed to load playback");
  }
}
