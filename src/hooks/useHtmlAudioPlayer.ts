"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getSharedPlaybackVolume,
  registerHtmlAudioElement,
  setSharedPlaybackVolume,
} from "@/lib/playback-volume";
import type { ClipPlaybackState } from "@/lib/playback-state";

type ClipBounds = {
  startMs: number;
  endMs: number;
};

let sharedAudio: HTMLAudioElement | null = null;
let preloadAudio: HTMLAudioElement | null = null;
let preloadClipId: string | null = null;
let preloadUrl: string | null = null;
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

function waitForMetadata(audio: HTMLAudioElement) {
  if (audio.error) {
    return Promise.reject(new Error("Failed to load uploaded audio"));
  }
  if (audio.readyState >= HTMLMediaElement.HAVE_METADATA) {
    return Promise.resolve();
  }

  return new Promise<void>((resolve, reject) => {
    const onLoaded = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("Failed to load uploaded audio"));
    };
    const cleanup = () => {
      audio.removeEventListener("loadedmetadata", onLoaded);
      audio.removeEventListener("error", onError);
    };
    audio.addEventListener("loadedmetadata", onLoaded, { once: true });
    audio.addEventListener("error", onError, { once: true });
  });
}

function isPlayInterrupted(err: unknown) {
  if (err instanceof DOMException && err.name === "AbortError") return true;
  return err instanceof Error && err.message.includes("interrupted by a call to pause");
}

function fadeElementVolumes(
  outgoing: HTMLAudioElement | null,
  incoming: HTMLAudioElement,
  baseVolume: number,
  fadeMs: number,
) {
  if (fadeMs <= 0) {
    incoming.volume = baseVolume;
    if (outgoing) outgoing.volume = 0;
    return Promise.resolve();
  }

  return new Promise<void>((resolve) => {
    const started = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - started) / fadeMs);
      if (outgoing) outgoing.volume = baseVolume * (1 - t);
      incoming.volume = baseVolume * t;
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        resolve();
      }
    };
    requestAnimationFrame(step);
  });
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
    const timer = setTimeout(() => reject(new Error("PRELOAD_TIMEOUT")), ms);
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
  const [ready, setReady] = useState(false);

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
  const onClipEndedRef = useRef(onClipEnded);
  onClipEndedRef.current = onClipEnded;

  getStreamUrlRef.current = getStreamUrl;
  getStreamHeadersRef.current = getStreamHeaders;

  const bindSharedAudio = useCallback((audio: HTMLAudioElement) => {
    detachListenersRef.current?.();
    registerHtmlAudioElement(audio);
    setReady(true);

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
      if (crossfadeActiveRef.current || clipEndPauseRequested.current) return;
      const finishedId = activeClipIdRef.current;
      clipEndPauseRequested.current = true;
      audio.pause();
      const bounds = clipBoundsRef.current;
      if (bounds && Number.isFinite(audio.duration)) {
        audio.currentTime = Math.min(audio.duration, bounds.endMs / 1000);
      }
      syncPlayback();
      if (finishedId) onClipEndedRef.current?.(finishedId);
    };

    const onTimeUpdate = () => {
      if (crossfadeActiveRef.current) return;
      syncPlayback();
      const bounds = clipBoundsRef.current;
      if (!bounds || clipEndPauseRequested.current || audio.paused) {
        return;
      }

      const progressMs = Math.round(audio.currentTime * 1000);
      if (progressMs >= bounds.endMs) finishClip();
    };

    const onPlay = () => syncPlayback();
    const onPause = () => syncPlayback();
    const onEnded = () => {
      if (crossfadeActiveRef.current) return;
      finishClip();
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
      setReady(false);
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
      playbackGeneration.current += 1;
      stopAllHtmlAudio();
    };
  }, []);

  const activeLoadRef = useRef<{
    clipId: string;
    promise: Promise<HTMLAudioElement>;
  } | null>(null);

  const preloadClip = useCallback((clipId: string, streamUrl: string) => {
    if (!clipId || !streamUrl || typeof window === "undefined") return;
    if (getStreamHeadersRef.current?.()) return;
    if (loadedClipIdRef.current === clipId && sharedAudio?.src) return;
    if (
      preloadClipId === clipId &&
      preloadUrl === streamUrl &&
      preloadAudio &&
      !preloadAudio.error
    ) {
      return;
    }

    if (!preloadAudio || preloadAudio === sharedAudio) {
      preloadAudio = createAudioElement();
    }

    preloadAudio.pause();
    preloadAudio.preload = "auto";
    preloadAudio.volume = 0;
    preloadClipId = clipId;
    preloadUrl = streamUrl;
    preloadAudio.src = streamUrl;
    preloadAudio.load();
  }, []);

  const ensureLoaded = useCallback(async (clipId: string) => {
    const playing = getSharedAudio();
    if (!playing) {
      throw new Error("Audio playback is not available");
    }

    if (
      preloadClipId === clipId &&
      preloadAudio &&
      preloadAudio !== playing &&
      !preloadAudio.error
    ) {
      const incoming = preloadAudio;
      const outgoing = sharedAudio;
      preloadAudio = outgoing && outgoing !== incoming ? outgoing : null;
      preloadClipId = null;
      preloadUrl = null;
      if (outgoing && outgoing !== incoming) {
        outgoing.pause();
        outgoing.volume = getSharedPlaybackVolume();
        outgoing.removeAttribute("src");
        outgoing.load();
      }
      sharedAudio = incoming;
      incoming.volume = getSharedPlaybackVolume();
      bindSharedAudio(incoming);
      await waitForMetadata(incoming);
      loadedClipIdRef.current = clipId;
      return incoming;
    }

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
        if (audio.src.startsWith("blob:")) {
          URL.revokeObjectURL(audio.src);
        }
        audio.src = URL.createObjectURL(blob);
      } else {
        if (audio.src.startsWith("blob:")) {
          URL.revokeObjectURL(audio.src);
        }
        audio.src = streamUrl;
      }

      await new Promise<void>((resolve, reject) => {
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
      });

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
  }, [bindSharedAudio]);

  const playClip = useCallback(
    async (clipId: string, startMs: number, endMs: number) => {
      const generation = ++playbackGeneration.current;
      clipEndPauseRequested.current = false;
      clipBoundsRef.current = { startMs, endMs };
      activeClipIdRef.current = clipId;

      setActionLoading(true);
      setError(null);

      try {
        const audio = await ensureLoaded(clipId);
        if (generation !== playbackGeneration.current) return;

        audio.currentTime = startMs / 1000;
        lastPlayContextRef.current = { clipId, startMs, endMs };
        await audio.play();
        if (generation !== playbackGeneration.current) return;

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
      setActionLoading(true);
      setError(null);
      crossfadeActiveRef.current = true;

      try {
        preloadClip(clipId, streamUrl);
        const incoming = preloadAudio;
        if (!incoming || preloadClipId !== clipId || incoming.error) {
          crossfadeActiveRef.current = false;
          await playClip(clipId, startMs, endMs);
          return;
        }

        // Release the preload slot before the first await. Otherwise the effect that
        // preloads the following track pauses this element while play() is starting.
        preloadAudio = null;
        preloadClipId = null;
        preloadUrl = null;

        try {
          await withTimeout(waitForMetadata(incoming), 2000);
        } catch {
          crossfadeActiveRef.current = false;
          await playClip(clipId, startMs, endMs);
          return;
        }
        if (generation !== playbackGeneration.current) {
          crossfadeActiveRef.current = false;
          return;
        }

        const outgoing = sharedAudio && sharedAudio !== incoming ? sharedAudio : null;
        const baseVolume = getSharedPlaybackVolume();
        incoming.currentTime = startMs / 1000;
        incoming.volume = 0;
        try {
          await incoming.play();
        } catch {
          // Android often refuses play() on a second audio element. Continue on the
          // element that already has permission.
          incoming.pause();
          crossfadeActiveRef.current = false;
          await playClip(clipId, startMs, endMs);
          return;
        }
        if (generation !== playbackGeneration.current) {
          crossfadeActiveRef.current = false;
          incoming.pause();
          return;
        }

        activeClipIdRef.current = clipId;
        clipBoundsRef.current = { startMs, endMs };
        setPlayback({
          is_playing: true,
          progress_ms: startMs,
          item: { id: clipId },
        });

        await fadeElementVolumes(outgoing, incoming, baseVolume, fadeMs);
        if (generation !== playbackGeneration.current) {
          crossfadeActiveRef.current = false;
          incoming.pause();
          return;
        }

        if (outgoing) {
          outgoing.pause();
          outgoing.volume = baseVolume;
          outgoing.removeAttribute("src");
          outgoing.load();
          if (!preloadAudio) preloadAudio = outgoing;
        }

        sharedAudio = incoming;
        incoming.volume = baseVolume;
        loadedClipIdRef.current = clipId;
        lastPlayContextRef.current = { clipId, startMs, endMs };
        clipEndPauseRequested.current = false;
        crossfadeActiveRef.current = false;
        bindSharedAudio(incoming);
        setPlayback({
          is_playing: true,
          progress_ms: Math.round(incoming.currentTime * 1000),
          item: { id: clipId },
        });
      } catch (err) {
        if (generation !== playbackGeneration.current || isPlayInterrupted(err)) return;
        crossfadeActiveRef.current = false;
        const message = err instanceof Error ? err.message : "Playback failed";
        setError(message);
        throw err;
      } finally {
        if (generation === playbackGeneration.current) {
          crossfadeActiveRef.current = false;
          setActionLoading(false);
        }
      }
    },
    [bindSharedAudio, playClip, preloadClip],
  );

  const pause = useCallback(async () => {
    playbackGeneration.current += 1;
    clipEndPauseRequested.current = true;
    setActionLoading(true);
    try {
      sharedAudio?.pause();
      setPlayback((prev) => (prev ? { ...prev, is_playing: false } : prev));
    } finally {
      setActionLoading(false);
    }
  }, []);

  const resume = useCallback(async () => {
    if (!sharedAudio) return;
    clipEndPauseRequested.current = false;
    setActionLoading(true);
    setError(null);
    try {
      await sharedAudio.play();
      setPlayback((prev) =>
        prev
          ? { ...prev, is_playing: true, progress_ms: Math.round(sharedAudio!.currentTime * 1000) }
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
        clipBoundsRef.current = { startMs, endMs };
        activeClipIdRef.current = clipId;
        lastPlayContextRef.current = { clipId, startMs, endMs };
        audio.currentTime = clampedMs / 1000;

        if (clampedMs >= endMs) {
          clipEndPauseRequested.current = true;
          audio.pause();
          setPlayback({
            is_playing: false,
            progress_ms: clampedMs,
            item: { id: clipId },
          });
        } else {
          clipEndPauseRequested.current = false;
          await audio.play();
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
    resume,
    restartClip,
    seekClip,
    volume,
    setVolume,
    ready: enabled && ready,
    source: "upload" as const,
  };
}
