export type ClipFinishProbe = {
  progressMs: number;
  startMs: number;
  endMs: number;
  /** File length, when the browser knows it. */
  durationMs: number | null;
  paused: boolean;
  ended: boolean;
  /** True when this app paused the clip. A browser stall leaves this false. */
  userPaused: boolean;
  /** Wall clock has passed the clip end while currentTime stopped moving. */
  overdue: boolean;
};

/**
 * Android Chrome often pauses at the end of a file without firing `ended`,
 * and its `timeupdate` events can skip the last part of a clip.
 */
export function shouldAutoFinishClip(input: ClipFinishProbe): boolean {
  if (input.userPaused) return false;
  if (input.progressMs >= input.endMs - 40) return true;

  const playedMs = input.progressMs - input.startMs;
  if (input.ended && playedMs > 150) return true;

  const fileEndMs = input.durationMs;
  if (
    fileEndMs != null &&
    fileEndMs > input.startMs + 150 &&
    input.progressMs >= fileEndMs - 250 &&
    input.endMs >= fileEndMs - 250
  ) {
    return true;
  }

  const remainingMs = input.endMs - input.progressMs;
  if ((input.paused || input.overdue) && playedMs > 200 && remainingMs <= 2500 && remainingMs >= -500) {
    return true;
  }

  return false;
}

/** Resolves a play() promise that Android sometimes never settles. */
export function settlePlay(
  playPromise: Promise<void>,
  isPaused: () => boolean,
  ms: number,
): Promise<void> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (error?: unknown) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error === undefined) resolve();
      else reject(error);
    };

    const timer = setTimeout(() => {
      if (!isPaused()) finish();
      else finish(new Error("PLAY_TIMEOUT"));
    }, ms);

    playPromise.then(
      () => finish(),
      (error: unknown) => finish(error),
    );
  });
}
