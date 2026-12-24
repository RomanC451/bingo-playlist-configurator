import bcrypt from "bcryptjs";
import { prisma } from "../../src/lib/db";
import { ensurePersonalTeam } from "../../src/lib/team-bootstrap";

export const E2E_USER = {
  name: "E2E Test User",
  email: "e2e@test.local",
  password: "testpassword123",
};

export async function seedE2eUser() {
  const passwordHash = await bcrypt.hash(E2E_USER.password, 12);

  const user = await prisma.user.upsert({
    where: { email: E2E_USER.email },
    create: {
      name: E2E_USER.name,
      email: E2E_USER.email,
      passwordHash,
    },
    update: {
      name: E2E_USER.name,
      passwordHash,
    },
  });

  const teamId = await ensurePersonalTeam(user.id);
  await prisma.user.update({
    where: { id: user.id },
    data: { activeTeamId: teamId },
  });
}

export async function cleanupE2eUser() {
  await prisma.user.deleteMany({
    where: { email: E2E_USER.email },
  });
}

const E2E_PLAYLIST_ID = "e2ePlaybackPlaylist01";

export async function seedE2ePlaybackSession() {
  await seedE2eUser();

  const user = await prisma.user.findUniqueOrThrow({
    where: { email: E2E_USER.email },
    select: { id: true },
  });
  const membership = await prisma.teamMember.findFirstOrThrow({
    where: { userId: user.id },
    select: { teamId: true },
  });

  await prisma.bingoSession.deleteMany({
    where: { userId: user.id, spotifyPlaylistId: E2E_PLAYLIST_ID },
  });

  const uploadedAt = new Date("2026-12-09T10:00:00.000Z");

  return prisma.bingoSession.create({
    data: {
      userId: user.id,
      teamId: membership.teamId,
      name: "E2E Playback",
      spotifyPlaylistId: E2E_PLAYLIST_ID,
      trackClips: {
        create: [
          {
            position: 0,
            spotifyTrackId: "e2e-track-no-audio",
            trackName: "No Audio",
            artistName: "Test Artist",
            durationMs: 180000,
            startMs: 0,
            endMs: 30000,
          },
          {
            position: 1,
            spotifyTrackId: "e2e-track-uploaded",
            trackName: "Uploaded Song",
            artistName: "Test Artist",
            durationMs: 180000,
            startMs: 0,
            endMs: 30000,
            uploadedAudioKey: "sessions/e2e/tracks/uploaded.mp3",
            uploadedAudioMimeType: "audio/mpeg",
            uploadedAudioSizeBytes: 128000,
            uploadedAudioDurationMs: 180000,
            uploadedAudioUploadedAt: uploadedAt,
            proposal: {
              create: {
                versions: {
                  create: {
                    startMs: 5000,
                    endMs: 9000,
                    createdByUserId: user.id,
                  },
                },
              },
            },
          },
        ],
      },
    },
    select: {
      id: true,
      name: true,
      trackClips: {
        orderBy: { position: "asc" },
        select: { id: true, trackName: true },
      },
    },
  });
}

export async function enableE2eShareLinks(sessionId: string) {
  return prisma.bingoSession.update({
    where: { id: sessionId },
    data: {
      guessShareEnabled: true,
      guessShareToken: `e2e-guess-${sessionId}`,
      reviewShareEnabled: true,
      reviewShareToken: `e2e-review-${sessionId}`,
      playbackShareEnabled: true,
      playbackShareToken: `e2e-play-${sessionId}`,
    },
    select: {
      id: true,
      name: true,
      guessShareToken: true,
      reviewShareToken: true,
      playbackShareToken: true,
    },
  });
}
