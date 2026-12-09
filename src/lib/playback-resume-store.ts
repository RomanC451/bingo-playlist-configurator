import { prisma } from "@/lib/db";
import type { PlaybackResume } from "@/lib/playback-resume";
import { requireSessionAccess } from "@/lib/team-auth";

export async function readPlaybackResume(
  userId: string,
  sessionId: string,
): Promise<{ clipId: string | null; progressMs: number | null } | null> {
  const activity = await prisma.sessionUserActivity.findUnique({
    where: { userId_sessionId: { userId, sessionId } },
    select: { playbackClipId: true, playbackProgressMs: true },
  });
  if (!activity) return null;
  return { clipId: activity.playbackClipId, progressMs: activity.playbackProgressMs };
}

export async function savePlaybackResume(
  userId: string,
  sessionId: string,
  resume: PlaybackResume,
): Promise<boolean> {
  await requireSessionAccess(sessionId, userId);

  const clip = await prisma.trackClip.findFirst({
    where: { id: resume.clipId, sessionId },
    select: { id: true },
  });
  if (!clip) return false;

  await prisma.sessionUserActivity.upsert({
    where: { userId_sessionId: { userId, sessionId } },
    create: {
      userId,
      sessionId,
      playbackClipId: resume.clipId,
      playbackProgressMs: resume.progressMs,
    },
    update: {
      playbackClipId: resume.clipId,
      playbackProgressMs: resume.progressMs,
    },
  });

  return true;
}

export async function clearPlaybackResume(userId: string, sessionId: string) {
  await requireSessionAccess(sessionId, userId);
  await prisma.sessionUserActivity.updateMany({
    where: { userId, sessionId },
    data: { playbackClipId: null, playbackProgressMs: null },
  });
}
