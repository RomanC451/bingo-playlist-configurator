import { NextResponse } from "next/server";
import { z } from "zod";
import { internalError } from "@/lib/api-errors";
import { requireAuth } from "@/lib/api-auth";
import { resolvePlaybackResume } from "@/lib/playback-resume";
import {
  clearPlaybackResume,
  readPlaybackResume,
  savePlaybackResume,
} from "@/lib/playback-resume-store";
import { attachPlaybackRanges } from "@/lib/track-summaries";
import { prisma } from "@/lib/db";
import { hasUploadedAudio } from "@/lib/uploaded-audio";
import { requireSessionAccess, teamAccessResponse } from "@/lib/team-auth";

const resumeSchema = z.object({
  clipId: z.string().min(1),
  progressMs: z.number().int().min(0).max(24 * 60 * 60 * 1000),
});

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

  const userId = session!.user!.id;

  try {
    await requireSessionAccess(sessionId, userId);
    const [bingoSessionWithClips, saved] = await Promise.all([
      loadSessionWithPlaybackClips(sessionId),
      readPlaybackResume(userId, sessionId),
    ]);
    if (!bingoSessionWithClips) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    return NextResponse.json({
      session: bingoSessionWithClips,
      resume: resolvePlaybackResume(bingoSessionWithClips.trackClips, saved),
    });
  } catch (err) {
    const response = teamAccessResponse(err);
    if (response) return response;
    return internalError("Failed to load playback");
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const { session, error } = await requireAuth();
  if (error) return error;

  const { sessionId } = await context.params;
  const userId = session!.user!.id;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const parsed = resumeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  try {
    const saved = await savePlaybackResume(userId, sessionId, parsed.data);
    if (!saved) {
      return NextResponse.json({ error: "Track not found" }, { status: 404 });
    }
    return NextResponse.json({ resume: parsed.data });
  } catch (err) {
    const response = teamAccessResponse(err);
    if (response) return response;
    return internalError("Failed to save playback");
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { session, error } = await requireAuth();
  if (error) return error;

  const { sessionId } = await context.params;

  try {
    await clearPlaybackResume(session!.user!.id, sessionId);
    return NextResponse.json({ resume: null });
  } catch (err) {
    const response = teamAccessResponse(err);
    if (response) return response;
    return internalError("Failed to reset playback");
  }
}
