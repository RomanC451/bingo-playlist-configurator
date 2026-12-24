"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useSimulatedPlaybackProgress } from "@/hooks/useSimulatedPlaybackProgress";
import { useRecordSessionWork } from "@/hooks/useRecordSessionWork";
import { PlaybackPageSkeleton } from "@/components/page-skeletons";
import { useDelayedLoading } from "@/hooks/useDelayedLoading";
import { useClipPlayback } from "@/hooks/useClipPlayback";
import { usePlaybackProgressSync } from "@/hooks/usePlaybackProgressSync";
import { playbackStartMs, type PlaybackResume } from "@/lib/playback-resume";
import { msToLabel } from "@/lib/waveform";
import { readJsonResponse } from "@/lib/read-json-response";

interface TrackClip {
  id: string;
  spotifyTrackId: string;
  trackName: string;
  artistName: string;
  albumArtUrl: string | null;
  durationMs: number;
  position: number;
  startMs: number;
  endMs: number;
  hasUploadedAudio: boolean;
  audioRevision: string | null;
  playbackRange?: {
    source: "saved" | "default";
    editorName?: string;
  };
}

interface BingoSession {
  id: string;
  name: string;
  trackClips: TrackClip[];
}

interface PlaybackControlsProps {
  sessionId?: string;
  /** Public share token. Guests hear every clip with auto-next and no account. */
  publicShareToken?: string;
}

const AUTO_NEXT_KEY = "playback-auto-next";
const AUTO_NEXT_EVENT = "playback-auto-next-changed";

function subscribeAutoNext(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(AUTO_NEXT_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(AUTO_NEXT_EVENT, onStoreChange);
  };
}

function getAutoNextSnapshot() {
  return window.localStorage.getItem(AUTO_NEXT_KEY) === "1";
}

function getAutoNextServerSnapshot() {
  return false;
}
const TRACK_FADE_MS = 600;

export function PlaybackControls({ sessionId, publicShareToken }: PlaybackControlsProps) {
  const isPublic = Boolean(publicShareToken);
  useRecordSessionWork(isPublic ? undefined : sessionId);
  const [session, setSession] = useState<BingoSession | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [initialized, setInitialized] = useState(false);
  const [started, setStarted] = useState(!isPublic);
  const { loading, begin, end } = useDelayedLoading();
  const [error, setError] = useState<string | null>(null);
  const autoAdvanceRef = useRef(false);
  const autoNextRef = useRef(isPublic);
  const clipsRef = useRef<TrackClip[]>([]);
  const currentIndexRef = useRef(0);
  const pendingResumeRef = useRef<PlaybackResume | null>(null);
  const [pendingResume, setPendingResume] = useState<PlaybackResume | null>(null);
  const { snapshotRef, flush, noteSaved, clearSaved } = usePlaybackProgressSync(
    sessionId ?? "",
    { enabled: !isPublic },
  );

  const loadSession = useCallback(async () => {
    begin();
    try {
      const endpoint = publicShareToken
        ? `/api/public/playback/${encodeURIComponent(publicShareToken)}`
        : `/api/playback/${sessionId}`;
      const res = await fetch(endpoint);
      const json = await readJsonResponse<{
        session?: BingoSession;
        resume?: PlaybackResume | null;
        error?: string;
      }>(res);
      if (!res.ok || !json.session) {
        setError(json.error ?? "Failed to load playback");
        setSession(null);
        return;
      }
      setSession(json.session);
      setError(null);

      const clips = json.session.trackClips;
      const resume = json.resume ?? null;
      const resumeIndex = resume ? clips.findIndex((clip) => clip.id === resume.clipId) : -1;
      if (resume && resumeIndex >= 0) {
        currentIndexRef.current = resumeIndex;
        setCurrentIndex(resumeIndex);
        noteSaved(resume.clipId, resume.progressMs);
        const clip = clips[resumeIndex];
        if (resume.progressMs > clip.startMs && resume.progressMs < clip.endMs) {
          pendingResumeRef.current = resume;
          setPendingResume(resume);
        } else {
          pendingResumeRef.current = null;
          setPendingResume(null);
        }
      } else if (clips[0]) {
        noteSaved(clips[0].id, clips[0].startMs);
        pendingResumeRef.current = null;
        setPendingResume(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
      setSession(null);
    } finally {
      setInitialized(true);
      end();
    }
  }, [begin, end, noteSaved, publicShareToken, sessionId]);

  useEffect(() => {
    void (async () => {
      await loadSession();
    })();
  }, [loadSession]);

  const storedAutoNext = useSyncExternalStore(
    subscribeAutoNext,
    getAutoNextSnapshot,
    getAutoNextServerSnapshot,
  );
  const [autoNextOverride, setAutoNextOverride] = useState<boolean | null>(null);
  const autoNext = isPublic || (autoNextOverride ?? storedAutoNext);

  const clips = useMemo(() => session?.trackClips ?? [], [session?.trackClips]);
  const currentClip = clips[currentIndex];
  const clipPlaybackRef = useRef<ReturnType<typeof useClipPlayback> | null>(null);

  const advanceToNext = useCallback((fromClipId?: string) => {
    const player = clipPlaybackRef.current;
    if (!player || !autoNextRef.current || autoAdvanceRef.current) return;
    const list = clipsRef.current;
    const index = currentIndexRef.current;
    const current = list[index];
    if (fromClipId && current && current.id !== fromClipId) return;
    const upcoming = list[index + 1];
    if (!upcoming) return;

    autoAdvanceRef.current = true;
    currentIndexRef.current = index + 1;
    setCurrentIndex(index + 1);
    pendingResumeRef.current = null;
    setPendingResume(null);
    flush({ clipId: upcoming.id, progressMs: upcoming.startMs, playing: true });
    void (async () => {
      try {
        if (!upcoming.hasUploadedAudio) {
          await player.pause();
          setError(`Upload audio for "${upcoming.trackName}" before playing it.`);
          return;
        }
        setError(null);
        await player.crossfadeToClip(
          upcoming.id,
          upcoming.audioRevision,
          upcoming.startMs,
          upcoming.endMs,
          TRACK_FADE_MS,
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : "Playback failed");
      } finally {
        autoAdvanceRef.current = false;
      }
    })();
  }, [flush]);

  const clipPlayback = useClipPlayback({
    clipId: currentClip?.id ?? null,
    hasUploadedAudio: currentClip?.hasUploadedAudio ?? false,
    sessionId: isPublic ? undefined : sessionId,
    playbackShareToken: publicShareToken,
    audioRevision: currentClip?.audioRevision ?? null,
    onClipEnded: advanceToNext,
  });
  const playback = useSimulatedPlaybackProgress(clipPlayback.playback);

  const clipDuration = currentClip ? currentClip.endMs - currentClip.startMs : 1;
  const isCurrentTrack = playback != null && currentClip != null && playback.item?.id === currentClip.id;
  const savedProgressMs =
    pendingResume && currentClip && pendingResume.clipId === currentClip.id
      ? pendingResume.progressMs
      : null;
  const displayedProgressMs =
    isCurrentTrack && playback.progress_ms != null ? playback.progress_ms : savedProgressMs;
  const progressInClip =
    currentClip && displayedProgressMs != null
      ? Math.min(Math.max(0, displayedProgressMs - currentClip.startMs), clipDuration)
      : 0;

  useEffect(() => {
    snapshotRef.current = currentClip
      ? {
          clipId: currentClip.id,
          progressMs: displayedProgressMs ?? currentClip.startMs,
          playing: isCurrentTrack && !!playback?.is_playing,
        }
      : null;
  }, [currentClip, displayedProgressMs, isCurrentTrack, playback?.is_playing, snapshotRef]);
  const progressPct = Math.min(100, (progressInClip / clipDuration) * 100);
  const isClipPlaying = isCurrentTrack && !!playback?.is_playing;
  const missingAudio = currentClip != null && !currentClip.hasUploadedAudio;
  const actionLoading = clipPlayback.actionLoading;
  const nextClip = clips[currentIndex + 1] ?? null;

  useEffect(() => {
    clipPlaybackRef.current = clipPlayback;
    autoNextRef.current = autoNext;
    clipsRef.current = clips;
    if (!autoAdvanceRef.current) currentIndexRef.current = currentIndex;
  }, [autoNext, clipPlayback, clips, currentIndex]);

  useEffect(() => {
    if (!nextClip?.hasUploadedAudio) return;
    clipPlayback.preloadClip(nextClip.id, nextClip.audioRevision);
  }, [clipPlayback, nextClip]);

  useEffect(() => {
    if (!autoNext || autoAdvanceRef.current) return;
    if (!currentClip || !nextClip || !isClipPlaying) return;
    const remaining = clipDuration - progressInClip;
    if (remaining > TRACK_FADE_MS) return;
    advanceToNext(currentClip.id);
  }, [
    advanceToNext,
    autoNext,
    clipDuration,
    currentClip,
    isClipPlaying,
    nextClip,
    progressInClip,
  ]);

  async function playCurrent(clip: TrackClip, resume: boolean) {
    if (pendingResumeRef.current && pendingResumeRef.current.clipId !== clip.id) {
      pendingResumeRef.current = null;
      setPendingResume(null);
    }
    const pending =
      pendingResumeRef.current?.clipId === clip.id ? pendingResumeRef.current.progressMs : null;
    const startAt = playbackStartMs(clip.startMs, clip.endMs, pending);
    flush({ clipId: clip.id, progressMs: startAt, playing: true });

    if (!clip.hasUploadedAudio) {
      await clipPlayback.pause();
      setError(`Upload audio for "${clip.trackName}" before playing it.`);
      return;
    }
    setError(null);
    try {
      if (startAt !== clip.startMs) {
        await clipPlayback.seekClip(startAt, clip.startMs, clip.endMs);
      } else if (resume) {
        await clipPlayback.playOrResumeClip(clip.id, clip.startMs, clip.endMs);
      } else {
        await clipPlayback.playClip(clip.id, clip.startMs, clip.endMs);
      }
      if (pendingResumeRef.current?.clipId === clip.id) {
        pendingResumeRef.current = null;
        setPendingResume(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Playback failed");
    }
  }

  async function togglePlayPause() {
    if (!currentClip || actionLoading) return;
    if (isClipPlaying) {
      flush();
      await clipPlayback.pause();
      return;
    }
    await playCurrent(currentClip, true);
  }

  async function goNext() {
    if (currentIndex >= clips.length - 1 || actionLoading || autoAdvanceRef.current) return;
    const next = currentIndex + 1;
    const clip = clips[next];
    currentIndexRef.current = next;
    setCurrentIndex(next);
    pendingResumeRef.current = null;
    setPendingResume(null);
    flush({ clipId: clip.id, progressMs: clip.startMs, playing: true });
    if (autoNext && clip.hasUploadedAudio) {
      autoAdvanceRef.current = true;
      setError(null);
      try {
        await clipPlayback.crossfadeToClip(
          clip.id,
          clip.audioRevision,
          clip.startMs,
          clip.endMs,
          TRACK_FADE_MS,
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : "Playback failed");
      } finally {
        autoAdvanceRef.current = false;
      }
      return;
    }
    await playCurrent(clip, false);
  }

  async function goBack() {
    if (currentIndex <= 0 || actionLoading) return;
    const prev = currentIndex - 1;
    currentIndexRef.current = prev;
    setCurrentIndex(prev);
    await playCurrent(clips[prev], false);
  }

  async function resetSession() {
    const first = clips[0];
    if (!first || actionLoading) return;
    pendingResumeRef.current = null;
    setPendingResume(null);
    currentIndexRef.current = 0;
    setCurrentIndex(0);
    noteSaved(first.id, first.startMs);
    snapshotRef.current = { clipId: first.id, progressMs: first.startMs, playing: false };
    setError(null);
    try {
      await clipPlayback.stop();
      await clearSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset playback");
    }
  }

  const atSessionStart =
    currentIndex === 0 && !isClipPlaying && progressInClip < 1000;

  if (!initialized) {
    if (loading) return <PlaybackPageSkeleton />;
    return null;
  }

  if (!session) {
    const message = (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
        {error ?? "Unable to load session"}
      </div>
    );
    if (!isPublic) return message;
    return <div className="mx-auto w-full max-w-lg px-4 py-16">{message}</div>;
  }

  if (clips.length === 0) {
    const message = (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-800">
        This session has no tracks.
        {isPublic || !sessionId ? null : (
          <>
            {" "}
            <Link href={`/sessions/${sessionId}/edit`} className="underline">
              Edit session
            </Link>
          </>
        )}
      </div>
    );
    if (!isPublic) return message;
    return <div className="mx-auto w-full max-w-lg px-4 py-16">{message}</div>;
  }

  if (isPublic && !started) {
    const clip = clips[currentIndex] ?? clips[0];
    return (
      <div className="mx-auto flex min-h-[70vh] w-full max-w-lg items-center px-4 py-12">
        <div className="w-full rounded-2xl border border-border/80 bg-card p-8 text-center shadow-sm shadow-emerald-950/5 dark:shadow-none">
          <h1 className="text-2xl font-semibold tracking-tight">{session.name}</h1>
          <button
            type="button"
            onClick={() => {
              setStarted(true);
              if (clip) void playCurrent(clip, false);
            }}
            className="mt-8 w-full rounded-lg bg-emerald-600 py-3 text-sm font-medium text-white transition-colors hover:bg-emerald-700"
          >
            Play
          </button>
        </div>
      </div>
    );
  }

  const visibleError = error ?? clipPlayback.error;

  return (
    <div className={isPublic ? "mx-auto w-full max-w-3xl space-y-6 px-4 py-8" : "space-y-6"}>
      {missingAudio && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
          <p className="font-medium">This track has no uploaded audio</p>
          {isPublic || !sessionId ? null : (
            <p className="mt-1 text-sm">
              Upload the song on the{" "}
              <Link href={`/sessions/${sessionId}/edit`} className="underline">
                session editor
              </Link>{" "}
              before playing it.
            </p>
          )}
        </div>
      )}

      {visibleError && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">{visibleError}</div>
      )}

      <div
        key={currentClip.id}
        className={`rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950 ${
          autoNext ? "animate-playback-track-in" : ""
        }`}
        data-tutorial="now-playing"
      >
        <p className="text-sm text-zinc-500">
          Track {currentIndex + 1} of {clips.length}
        </p>
        <h2 className="mt-1 text-2xl font-semibold">{currentClip.trackName}</h2>
        <p className="text-zinc-500">{currentClip.artistName}</p>
        <p className="mt-2 text-sm text-zinc-500">
          Clip: {msToLabel(currentClip.startMs)} – {msToLabel(currentClip.endMs)}
          {currentClip.playbackRange?.source === "saved" && (
            <span className="ml-2 text-emerald-600">
              Saved clip · {currentClip.playbackRange.editorName}
            </span>
          )}
          {currentClip.playbackRange?.source === "default" && (
            <span className="ml-2 text-zinc-400">Default</span>
          )}
        </p>

        <div className="mt-4 h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
          <div className="h-full bg-emerald-500" style={{ width: `${progressPct}%` }} />
        </div>
        <p className="mt-1 text-xs text-zinc-500">
          {msToLabel(progressInClip)} / {msToLabel(clipDuration)} within clip
        </p>

        <div className="mt-6 flex flex-wrap gap-3" data-tutorial="playback-controls">
          <button
            type="button"
            disabled={currentIndex === 0 || actionLoading}
            onClick={() => void goBack()}
            className="rounded-lg border border-zinc-300 px-4 py-2 disabled:opacity-50 dark:border-zinc-700"
          >
            Back
          </button>
          <button
            type="button"
            disabled={actionLoading || missingAudio}
            onClick={() => void togglePlayPause()}
            className="inline-flex min-w-[6.5rem] items-center justify-center rounded-lg bg-emerald-600 px-6 py-2 font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {isClipPlaying ? "Pause" : "Play"}
          </button>
          <button
            type="button"
            disabled={currentIndex >= clips.length - 1 || actionLoading}
            onClick={() => void goNext()}
            className="rounded-lg border border-zinc-300 px-4 py-2 disabled:opacity-50 dark:border-zinc-700"
          >
            Next
          </button>
          <button
            type="button"
            disabled={atSessionStart || actionLoading}
            onClick={() => void resetSession()}
            className="rounded-lg border border-zinc-300 px-4 py-2 disabled:opacity-50 dark:border-zinc-700"
          >
            Reset
          </button>
          {isPublic ? null : (
            <label className="ml-auto inline-flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-300">
              <input
                type="checkbox"
                className="size-4 accent-emerald-600"
                checked={autoNext}
                onChange={(event) => {
                  const checked = event.target.checked;
                  setAutoNextOverride(checked);
                  window.localStorage.setItem(AUTO_NEXT_KEY, checked ? "1" : "0");
                  window.dispatchEvent(new Event(AUTO_NEXT_EVENT));
                }}
              />
              Auto next
            </label>
          )}
        </div>
      </div>

      {isPublic || !sessionId ? null : (
        <Link href={`/sessions/${sessionId}/edit`} className="text-sm text-emerald-600 hover:underline">
          Back to editor
        </Link>
      )}
    </div>
  );
}
