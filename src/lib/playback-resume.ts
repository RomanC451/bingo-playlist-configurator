/** Ignore a save that is already at the clip end so play does not finish immediately. */
const END_SLACK_MS = 400;

export type PlaybackClipBounds = {
  id: string;
  startMs: number;
  endMs: number;
};

export type PlaybackResume = {
  clipId: string;
  progressMs: number;
};

export type SavedPlaybackResume = {
  clipId: string | null;
  progressMs: number | null;
};

/**
 * Pick the song and position to restore. A missing or deleted clip resumes nothing.
 * A position outside the current clip range keeps the song and starts at the clip start.
 */
export function resolvePlaybackResume(
  clips: PlaybackClipBounds[],
  saved: SavedPlaybackResume | null,
): PlaybackResume | null {
  if (!saved?.clipId) return null;
  const clip = clips.find((item) => item.id === saved.clipId);
  if (!clip) return null;

  const progress = saved.progressMs == null ? null : Math.round(saved.progressMs);
  if (
    progress == null ||
    progress < clip.startMs ||
    progress >= clip.endMs - END_SLACK_MS
  ) {
    return { clipId: clip.id, progressMs: clip.startMs };
  }

  return { clipId: clip.id, progressMs: progress };
}

/** Position to pass to the player. Falls back to the clip start when the save is unusable. */
export function playbackStartMs(
  startMs: number,
  endMs: number,
  savedProgressMs: number | null,
): number {
  if (savedProgressMs == null) return startMs;
  const progress = Math.round(savedProgressMs);
  if (progress <= startMs || progress >= endMs) return startMs;
  return progress;
}
