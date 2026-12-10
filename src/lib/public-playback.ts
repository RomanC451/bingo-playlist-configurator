import { randomBytes } from "crypto";
import { prisma } from "@/lib/db";
import { attachPlaybackRanges } from "@/lib/track-summaries";
import { hasUploadedAudio } from "@/lib/uploaded-audio";

export function generatePlaybackShareToken() {
  return randomBytes(24).toString("base64url");
}

export class PlaybackShareError extends Error {
  constructor(
    message: string,
    public status: 403 | 404 = 404,
  ) {
    super(message);
    this.name = "PlaybackShareError";
  }
}

const trackClipInclude = {
  proposal: {
    include: {
      versions: {
        include: { createdBy: { select: { name: true, email: true } } },
        orderBy: { createdAt: "desc" as const },
      },
    },
  },
} as const;

export async function resolvePlaybackShareSession(shareToken: string) {
  const bingoSession = await prisma.bingoSession.findUnique({
    where: { playbackShareToken: shareToken },
    select: {
      id: true,
      name: true,
      teamId: true,
      playbackShareEnabled: true,
      playbackShareToken: true,
      trackClips: {
        orderBy: { position: "asc" },
        include: trackClipInclude,
      },
    },
  });

  if (!bingoSession || !bingoSession.playbackShareEnabled || !bingoSession.playbackShareToken) {
    throw new PlaybackShareError("Playback link not found or disabled", 404);
  }

  if (!bingoSession.teamId) {
    throw new PlaybackShareError("Session has no team for playback", 403);
  }

  return bingoSession;
}

export function mapPublicPlaybackSession(
  bingoSession: Awaited<ReturnType<typeof resolvePlaybackShareSession>>,
) {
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
