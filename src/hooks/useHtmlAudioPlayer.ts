"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  getSharedPlaybackVolume,
  registerHtmlAudioElement,
  setSharedPlaybackVolume,
} from "@/lib/playback-volume";
import { settlePlay, shouldAutoFinishClip } from "@/lib/clip-auto-advance";
import type { ClipPlaybackState } from "@/lib/playback-state";

type ClipBounds = {
  startMs: number;
  endMs: number;
};

type PreloadCache = {
  clipId: string;
  streamUrl: string;
  blobUrl: string | null;
  abort: AbortController;
};

let sharedAudio: HTMLAudioElement | null = null;
let preloadCache: PreloadCache | null = null;
const audioElements = new Set<HTMLAudioElement>();

function createAudioElement() {
  const audio = new Audio();
  audio.preload = "auto";
  audio.volume = getSharedPlaybackVolume();
  audioElements.add(audio);
  return audio;
}

function stopAllHtmlAudio() {
  for (const audio of audioElements) {
    audio.pause();
  }
}

function getSharedAudio() {
  if (typeof window === "undefined") {
    return null;
  }

  if (!sharedAudio) {
    sharedAudio = createAudioElement();
    registerHtmlAudioElement(sharedAudio);
  }

  return sharedAudio;
}

function isPlayInterrupted(err: unknown) {
  if (err instanceof DOMException && err.name === "AbortError") return true;
  return err instanceof Error && err.message.includes("interrupted by a call to pause");
}

function fadeVolumeDown(audio: HTMLAudioElement, baseVolume: number, fadeMs: number) {
  if (fadeMs <= 0) {
    audio.volume = 0;
    return Promise.resolve();
  }

  return new Promise<void>((resolve) => {
    const started = Date.now();
    const step = () => {
      const t = Math.min(1, (Date.now() - started) / fadeMs);
      audio.volume = baseVolume * (1 - t);
      if (t < 1) setTimeout(step, 50);
      else resolve();
    };
    setTimeout(step, 50);
  });
}

function revokeBlobUrl(url: string | null | undefined) {
  if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
}

function assignAudioSrc(audio: HTMLAudioElement, nextSrc: string) {
  revokeBlobUrl(audio.src);
  audio.src = nextSrc;
}

function subscribeClientReady() {
  return () => {};
}

function getClientReadySnapshot() {
  return true;
}

function getServerReadySnapshot() {
  return false;
}

/** Warm the next file without a second audio element. Android pauses the
 *  playing element when another one loads. */
function preloadStream(clipId: string, streamUrl: string) {
  if (!clipId || !streamUrl) return;
  if (preloadCache?.clipId === clipId && preloadCache.streamUrl === streamUrl) return;

  preloadCache?.abort.abort();
  if (preloadCache?.blobUrl && sharedAudio?.src !== preloadCache.blobUrl) {
    revokeBlobUrl(preloadCache.blobUrl);
  }

  const abort = new AbortController();
  const entry: PreloadCache = { clipId, streamUrl, blobUrl: null, abort };
  preloadCache = entry;
  void fetch(streamUrl, { signal: abort.signal })
    .then((response) => {
      if (!response.ok) throw new Error("Failed to preload audio");
      return response.blob();
    })
    .then((blob) => {
      if (preloadCache !== entry) return;
      entry.blobUrl = URL.createObjectURL(blob);
    })
    .catch(() => {
      // Aborted, or the network failed. Playback uses the stream URL instead.
    });
}

function takePreloadSrc(clipId: string): string | null {
  const entry = preloadCache;
  if (!entry || entry.clipId !== clipId) return null;
  preloadCache = null;
  if (entry.blobUrl) return entry.blobUrl;
  entry.abort.abort();
  return null;
}

type HtmlAudioPlayerOptions = {
  getStreamUrl: (clipId: string) => string;
  getStreamHeaders?: () => HeadersInit | undefined;
  enabled?: boolean;
  /** Clip currently shown. A revision change while this stays the same means the file was replaced. */
  clipId?: string | null;
  /** When this changes for the same clip (e.g. after reupload), drop the cached audio element source. */
  audioRevision?: string | null;
  /** Fired when the current clip reaches its end, or the file ends first. */
  onClipEnded?: (clipId: string) => void;
};

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Failed to load uploaded audio")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

export function useHtmlAudioPlayer({
  getStreamUrl,
  getStreamHeaders,
  enabled = true,
  clipId = null,
  audioRevision = null,
  onClipEnded,
}: HtmlAudioPlayerOptions) {
  const [playback, setPlayback] = useState<ClipPlaybackState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [volume, setVolumeState] = useState(getSharedPlaybackVolume());
  const clientReady = useSyncExternalStore(
    subscribeClientReady,
    getClientReadySnapshot,
    getServerReadySnapshot,
  );

  const clipBoundsRef = useRef<ClipBounds | null>(null);
  const lastPlayContextRef = useRef<{ clipId: string; startMs: number; endMs: number } | null>(
    null,
  );
  const clipEndPauseRequested = useRef(false);
  const playbackGeneration = useRef(0);
  const activeClipIdRef = useRef<string | null>(null);
  const loadedClipIdRef = useRef<string | null>(null);
  const getStreamUrlRef = useRef(getStreamUrl);
  const getStreamHeadersRef = useRef(getStreamHeaders);
  const detachListenersRef = useRef<(() => void) | null>(null);
  const crossfadeActiveRef = useRef(false);
  const playbackArmedRef = useRef(false);
  const playbackAnchorRef = useRef({ progressMs: 0, wallClockMs: 0 });
  const pollPlaybackRef = useRef<() => void>(() => {});
  const onClipEndedRef = useRef(onClipEnded);
  const activeLoadRef = useRef<{
    clipId: string;
    promise: Promise<HTMLAudioElement>;
  } | null>(null);

  useEffect(() => {
    onClipEndedRef.current = onClipEnded;
    getStreamUrlRef.current = getStreamUrl;
    getStreamHeadersRef.current = getStreamHeaders;
  }, [getStreamHeaders, getStreamUrl, onClipEnded]);

  const bindSharedAudio = useCallback((audio: HTMLAudioElement) => {
    detachListenersRef.current?.();
    registerHtmlAudioElement(audio);

    const syncPlayback = () => {
      if (crossfadeActiveRef.current) return;
      const activeClipId = activeClipIdRef.current;
      if (!activeClipId) {
        setPlayback(null);
        return;
      }

      setPlayback({
        is_playing: !audio.paused && !audio.ended,
        progress_ms: Number.isFinite(audio.currentTime)
          ? Math.round(audio.currentTime * 1000)
          : null,
        item: { id: activeClipId },
      });
    };

    const finishClip = () => {
      if (crossfadeActiveRef.current || clipEndPauseRequested.current || !playbackArmedRef.current) {
        return;
      }
      const finishedId = activeClipIdRef.current;
      clipEndPauseRequested.current = true;
      playbackArmedRef.current = false;
      try {
        audio.pause();
        const bounds = clipBoundsRef.current;
        if (bounds && Number.isFinite(audio.duration)) {
          const target = Math.min(audio.duration, bounds.endMs / 1000);
          if (Number.isFinite(target)) audio.currentTime = target;
        }
      } catch {
        // Seeking at the end throws on some Android files. Still move on.
      }
      syncPlayback();
      if (finishedId) onClipEndedRef.current?.(finishedId);
    };

    const maybeFinish = () => {
      if (crossfadeActiveRef.current || !playbackArmedRef.current) return;
      const bounds = clipBoundsRef.current;
      if (!bounds) return;
      const progressMs = Number.isFinite(audio.currentTime) ? Math.round(audio.currentTime * 1000) : 0;
      const durationMs = Number.isFinite(audio.duration) ? Math.round(audio.duration * 1000) : null;
      const overdue =
        playbackAnchorRef.current.progressMs + (Date.now() - playbackAnchorRef.current.wallClockMs) >=
        bounds.endMs + 400;
      if (
        !shouldAutoFinishClip({
          progressMs,
          startMs: bounds.startMs,
          endMs: bounds.endMs,
          durationMs,
          paused: audio.paused || audio.ended,
          ended: audio.ended,
          userPaused: clipEndPauseRequested.current,
          overdue,
        })
      ) {
        return;
      }
      finishClip();
    };

    const noteAnchor = () => {
      if (!Number.isFinite(audio.currentTime)) return;
      const progressMs = Math.round(audio.currentTime * 1000);
      if (Math.abs(progressMs - playbackAnchorRef.current.progressMs) <= 20) return;
      playbackAnchorRef.current = { progressMs, wallClockMs: Date.now() };
    };

    pollPlaybackRef.current = maybeFinish;

    const onTimeUpdate = () => {
      if (crossfadeActiveRef.current) return;
      syncPlayback();
      if (!audio.paused) noteAnchor();
      maybeFinish();
    };

    const onPlay = () => {
      noteAnchor();
      syncPlayback();
    };
    const onPause = () => {
      syncPlayback();
      maybeFinish();
    };
    const onEnded = () => {
      if (crossfadeActiveRef.current) return;
      maybeFinish();
    };
    const onError = () => {
      if (crossfadeActiveRef.current) return;
      setError("Failed to play uploaded audio");
      syncPlayback();
    };

    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);

    detachListenersRef.current = () => {
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
    };
  }, []);

  const previousAudioRevisionRef = useRef<string | null | undefined>(undefined);
  const previousClipIdRef = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const previousRevision = previousAudioRevisionRef.current;
    const previousClipId = previousClipIdRef.current;
    previousAudioRevisionRef.current = audioRevision;
    previousClipIdRef.current = clipId;
    if (previousRevision === undefined || previousRevision === audioRevision) {
      return;
    }
    if (previousClipId !== clipId) {
      return;
    }

    playbackGeneration.current += 1;
    loadedClipIdRef.current = null;
    activeLoadRef.current = null;
    lastPlayContextRef.current = null;
    activeClipIdRef.current = null;
    clipBoundsRef.current = null;
    clipEndPauseRequested.current = true;
    playbackArmedRef.current = false;

    const audio = sharedAudio;
    if (audio) {
      audio.pause();
      if (audio.src.startsWith("blob:")) {
        URL.revokeObjectURL(audio.src);
      }
      audio.removeAttribute("src");
      audio.load();
    }
    setPlayback(null);
    setError(null);
  }, [audioRevision, clipId]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const audio = getSharedAudio();
    if (!audio) return;
    bindSharedAudio(audio);

    return () => {
      detachListenersRef.current?.();
      detachListenersRef.current = null;
    };
  }, [bindSharedAudio, enabled]);

  useEffect(() => {
    return () => {
      clipEndPauseRequested.current = true;
      playbackArmedRef.current = false;
      playbackGeneration.current += 1;
      preloadCache?.abort.abort();
      stopAllHtmlAudio();
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => pollPlaybackRef.current(), 200);
    return () => window.clearInterval(timer);
  }, []);

  const preloadClip = useCallback((clipId: string, streamUrl: string) => {
    if (!clipId || !streamUrl || typeof window === "undefined") return;
    if (getStreamHeadersRef.current?.()) return;
    if (loadedClipIdRef.current === clipId && sharedAudio?.src) return;
    preloadStream(clipId, streamUrl);
  }, []);

  const ensureLoaded = useCallback(async (clipId: string) => {
    const audio = getSharedAudio();
    if (!audio) {
      throw new Error("Audio playback is not available");
    }

    if (loadedClipIdRef.current === clipId && audio.src) {
      return audio;
    }

    const inFlight = activeLoadRef.current;
    if (inFlight?.clipId === clipId) {
      return inFlight.promise;
    }

    const loadPromise = (async () => {
      const streamUrl = getStreamUrlRef.current(clipId);
      const headers = getStreamHeadersRef.current?.();

      if (headers) {
        const response = await fetch(streamUrl, { headers });
        if (!response.ok) {
          throw new Error("Failed to load uploaded audio");
        }
        const blob = await response.blob();
        assignAudioSrc(audio, URL.createObjectURL(blob));
      } else {
        const preloaded = takePreloadSrc(clipId);
        const nextSrc = preloaded ?? streamUrl;
        if (audio.src !== nextSrc) assignAudioSrc(audio, nextSrc);
      }

      await withTimeout(
        new Promise<void>((resolve, reject) => {
          const onLoaded = () => {
            cleanup();
            resolve();
          };
          const onLoadError = () => {
            cleanup();
            reject(new Error("Failed to load uploaded audio"));
          };
          const cleanup = () => {
            audio.removeEventListener("loadedmetadata", onLoaded);
            audio.removeEventListener("error", onLoadError);
          };
          audio.addEventListener("loadedmetadata", onLoaded, { once: true });
          audio.addEventListener("error", onLoadError, { once: true });
          audio.load();
        }),
        8000,
      );

      loadedClipIdRef.current = clipId;
      return audio;
    })();

    activeLoadRef.current = { clipId, promise: loadPromise };

    try {
      return await loadPromise;
    } finally {
      if (activeLoadRef.current?.promise === loadPromise) {
        activeLoadRef.current = null;
      }
    }
  }, []);

  const playClip = useCallback(
    async (clipId: string, startMs: number, endMs: number) => {
      const generation = ++playbackGeneration.current;
      playbackArmedRef.current = false;
      clipEndPauseRequested.current = true;
      clipBoundsRef.current = { startMs, endMs };
      activeClipIdRef.current = clipId;

      setActionLoading(true);
      setError(null);

      try {
        const audio = await ensureLoaded(clipId);
        if (generation !== playbackGeneration.current) return;

        audio.volume = getSharedPlaybackVolume();
        audio.currentTime = startMs / 1000;
        lastPlayContextRef.current = { clipId, startMs, endMs };
        await settlePlay(audio.play(), () => audio.paused, 1500);
        if (generation !== playbackGeneration.current) return;

        clipEndPauseRequested.current = false;
        playbackArmedRef.current = true;
        playbackAnchorRef.current = { progressMs: startMs, wallClockMs: Date.now() };
        setPlayback({
          is_playing: true,
          progress_ms: startMs,
          item: { id: clipId },
        });
      } catch (err) {
        if (generation !== playbackGeneration.current || isPlayInterrupted(err)) return;
        const message = err instanceof Error ? err.message : "Playback failed";
        setError(message);
        throw err;
      } finally {
        if (generation === playbackGeneration.current) {
          setActionLoading(false);
        }
      }
    },
    [ensureLoaded],
  );

  const crossfadeToClip = useCallback(
    async (clipId: string, streamUrl: string, startMs: number, endMs: number, fadeMs: number) => {
      const generation = ++playbackGeneration.current;
      clipEndPauseRequested.current = true;
      playbackArmedRef.current = false;
      crossfadeActiveRef.current = true;
      setActionLoading(true);
      setError(null);

      try {
        preloadClip(clipId, streamUrl);
        const audio = sharedAudio;
        const baseVolume = getSharedPlaybackVolume();
        if (audio && !audio.paused && fadeMs > 0) {
          await withTimeout(fadeVolumeDown(audio, baseVolume, Math.min(fadeMs, 250)), 1000).catch(
            () => {},
          );
        }
        if (generation !== playbackGeneration.current) return;
        if (audio) audio.volume = baseVolume;
        crossfadeActiveRef.current = false;
        await playClip(clipId, startMs, endMs);
      } catch (err) {
        if (generation !== playbackGeneration.current || isPlayInterrupted(err)) return;
        const message = err instanceof Error ? err.message : "Playback failed";
        setError(message);
        throw err;
      } finally {
        crossfadeActiveRef.current = false;
        if (sharedAudio) sharedAudio.volume = getSharedPlaybackVolume();
        if (playbackGeneration.current === generation) setActionLoading(false);
      }
    },
    [playClip, preloadClip],
  );

  const pause = useCallback(async () => {
    playbackGeneration.current += 1;
    clipEndPauseRequested.current = true;
    playbackArmedRef.current = false;
    setActionLoading(true);
    try {
      sharedAudio?.pause();
      setPlayback((prev) => (prev ? { ...prev, is_playing: false } : prev));
    } finally {
      setActionLoading(false);
    }
  }, []);

  const stop = useCallback(async () => {
    playbackGeneration.current += 1;
    clipEndPauseRequested.current = true;
    playbackArmedRef.current = false;
    lastPlayContextRef.current = null;
    activeClipIdRef.current = null;
    clipBoundsRef.current = null;
    setActionLoading(true);
    try {
      sharedAudio?.pause();
      setPlayback(null);
    } finally {
      setActionLoading(false);
    }
  }, []);

  const resume = useCallback(async () => {
    if (!sharedAudio) return;
    playbackArmedRef.current = false;
    clipEndPauseRequested.current = true;
    setActionLoading(true);
    setError(null);
    try {
      await settlePlay(sharedAudio.play(), () => sharedAudio!.paused, 1500);
      const progressMs = Math.round(sharedAudio.currentTime * 1000);
      clipEndPauseRequested.current = false;
      playbackArmedRef.current = true;
      playbackAnchorRef.current = { progressMs, wallClockMs: Date.now() };
      setPlayback((prev) =>
        prev
          ? { ...prev, is_playing: true, progress_ms: progressMs }
          : prev,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Playback failed");
    } finally {
      setActionLoading(false);
    }
  }, []);

  const playOrResumeClip = useCallback(
    async (clipId: string, startMs: number, endMs: number) => {
      const audio = getSharedAudio();
      const lastContext = lastPlayContextRef.current;
      const canResume =
        audio &&
        activeClipIdRef.current === clipId &&
        loadedClipIdRef.current === clipId &&
        lastContext?.clipId === clipId &&
        lastContext.startMs === startMs &&
        lastContext.endMs === endMs &&
        audio.paused &&
        Number.isFinite(audio.currentTime);

      if (canResume) {
        const progressMs = Math.round(audio.currentTime * 1000);
        if (progressMs >= startMs && progressMs < endMs) {
          clipBoundsRef.current = { startMs, endMs };
          clipEndPauseRequested.current = false;
          await resume();
          return;
        }
      }

      await playClip(clipId, startMs, endMs);
    },
    [playClip, resume],
  );

  const restartClip = useCallback(
    async (clipId: string, startMs: number, endMs: number) => {
      await playClip(clipId, startMs, endMs);
    },
    [playClip],
  );

  const seekClip = useCallback(
    async (clipId: string, positionMs: number, startMs: number, endMs: number) => {
      const clampedMs = Math.max(startMs, Math.min(endMs, Math.round(positionMs)));

      setActionLoading(true);
      setError(null);

      try {
        const audio = await ensureLoaded(clipId);

        playbackGeneration.current += 1;
        playbackArmedRef.current = false;
        clipEndPauseRequested.current = true;
        clipBoundsRef.current = { startMs, endMs };
        activeClipIdRef.current = clipId;
        lastPlayContextRef.current = { clipId, startMs, endMs };
        audio.currentTime = clampedMs / 1000;

        if (clampedMs >= endMs) {
          audio.pause();
          setPlayback({
            is_playing: false,
            progress_ms: clampedMs,
            item: { id: clipId },
          });
        } else {
          await settlePlay(audio.play(), () => audio.paused, 1500);
          clipEndPauseRequested.current = false;
          playbackArmedRef.current = true;
          playbackAnchorRef.current = { progressMs: clampedMs, wallClockMs: Date.now() };
          setPlayback({
            is_playing: true,
            progress_ms: clampedMs,
            item: { id: clipId },
          });
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "Seek failed";
        setError(message);
        throw err;
      } finally {
        setActionLoading(false);
      }
    },
    [ensureLoaded],
  );

  const setVolume = useCallback((nextVolume: number) => {
    setVolumeState(setSharedPlaybackVolume(nextVolume));
  }, []);

  return {
    playback,
    setPlayback,
    error,
    actionLoading,
    playClip,
    preloadClip,
    crossfadeToClip,
    playOrResumeClip,
    pause,
    stop,
    resume,
    restartClip,
    seekClip,
    volume,
    setVolume,
    ready: enabled && clientReady,
    source: "upload" as const,
  };
}
