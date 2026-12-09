"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSimulatedPlaybackProgress } from "@/hooks/useSimulatedPlaybackProgress";
import { useRecordSessionWork } from "@/hooks/useRecordSessionWork";
import { PlaybackPageSkeleton } from "@/components/page-skeletons";
import { useDelayedLoading } from "@/hooks/useDelayedLoading";
import { useClipPlayback } from "@/hooks/useClipPlayback";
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
  sessionId: string;
}

const AUTO_NEXT_KEY = "playback-auto-next";
const TRACK_FADE_MS = 600;

export function PlaybackControls({ sessionId }: PlaybackControlsProps) {
  useRecordSessionWork(sessionId);
  const [session, setSession] = useState<BingoSession | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [initialized, setInitialized] = useState(false);
  const { loading, begin, end } = useDelayedLoading();
  const [error, setError] = useState<string | null>(null);
  const [autoNext, setAutoNext] = useState(false);
  const autoAdvanceRef = useRef(false);
  const autoNextRef = useRef(false);
  const clipsRef = useRef<TrackClip[]>([]);
  const currentIndexRef = useRef(0);

  const loadSession = useCallback(async () => {
    begin();
    try {
      const res = await fetch(`/api/playback/${sessionId}`);
      const json = await readJsonResponse<{ session?: BingoSession; error?: string }>(res);
      if (!res.ok || !json.session) {
        setError(json.error ?? "Failed to load playback");
        setSession(null);
        return;
      }
      setSession(json.session);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
      setSession(null);
    } finally {
      setInitialized(true);
      end();
    }
  }, [begin, end, sessionId]);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  useEffect(() => {
    setAutoNext(window.localStorage.getItem(AUTO_NEXT_KEY) === "1");
  }, []);

  const clips = session?.trackClips ?? [];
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
  }, []);

  const clipPlayback = useClipPlayback({
    clipId: currentClip?.id ?? null,
    hasUploadedAudio: currentClip?.hasUploadedAudio ?? false,
    sessionId,
    audioRevision: currentClip?.audioRevision ?? null,
    onClipEnded: advanceToNext,
  });
  clipPlaybackRef.current = clipPlayback;
  const playback = useSimulatedPlaybackProgress(clipPlayback.playback);

  const clipDuration = currentClip ? currentClip.endMs - currentClip.startMs : 1;
  const isCurrentTrack = playback != null && currentClip != null && playback.item?.id === currentClip.id;
  const progressInClip =
    isCurrentTrack && playback.progress_ms != null
      ? Math.min(Math.max(0, playback.progress_ms - currentClip.startMs), clipDuration)
      : 0;
  const progressPct = Math.min(100, (progressInClip / clipDuration) * 100);
  const isClipPlaying = isCurrentTrack && !!playback?.is_playing;
  const missingAudio = currentClip != null && !currentClip.hasUploadedAudio;
  const actionLoading = clipPlayback.actionLoading;
  const nextClip = clips[currentIndex + 1] ?? null;
  autoNextRef.current = autoNext;
  clipsRef.current = clips;
  currentIndexRef.current = currentIndex;

  useEffect(() => {
    if (!nextClip?.hasUploadedAudio) return;
    clipPlayback.preloadClip(nextClip.id, nextClip.audioRevision);
  }, [clipPlayback, nextClip]);

  useEffect(() => {
    if (!autoNext || autoAdvanceRef.current || actionLoading) return;
    if (!currentClip || !nextClip) return;
    const remaining = clipDuration - progressInClip;
    const reachedEnd =
      !isClipPlaying && isCurrentTrack && progressInClip >= Math.max(0, clipDuration - 250);
    if (!reachedEnd && (!isClipPlaying || remaining > TRACK_FADE_MS)) return;
    advanceToNext(currentClip.id);
  }, [
    actionLoading,
    advanceToNext,
    autoNext,
    clipDuration,
    currentClip,
    isClipPlaying,
    isCurrentTrack,
    nextClip,
    progressInClip,
  ]);

  async function playCurrent(clip: TrackClip, resume: boolean) {
    if (!clip.hasUploadedAudio) {
      await clipPlayback.pause();
      setError(`Upload audio for "${clip.trackName}" before playing it.`);
      return;
    }
    setError(null);
    try {
      if (resume) {
        await clipPlayback.playOrResumeClip(clip.id, clip.startMs, clip.endMs);
      } else {
        await clipPlayback.playClip(clip.id, clip.startMs, clip.endMs);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Playback failed");
    }
  }

  async function togglePlayPause() {
    if (!currentClip || actionLoading) return;
    if (isClipPlaying) {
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
    setCurrentIndex(prev);
    await playCurrent(clips[prev], false);
  }

  if (!initialized) {
    if (loading) return <PlaybackPageSkeleton />;
    return null;
  }

  if (!session) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
        {error ?? "Unable to load session"}
      </div>
    );
  }

  if (clips.length === 0) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-800">
        This session has no tracks.{" "}
        <Link href={`/sessions/${sessionId}/edit`} className="underline">
          Edit session
        </Link>
      </div>
    );
  }

  const visibleError = error ?? clipPlayback.error;

  return (
    <div className="space-y-6">
      {missingAudio && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
          <p className="font-medium">This track has no uploaded audio</p>
          <p className="mt-1 text-sm">
            Upload the song on the{" "}
            <Link href={`/sessions/${sessionId}/edit`} className="underline">
              session editor
            </Link>{" "}
            before playing it.
          </p>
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
          <label className="ml-auto inline-flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-300">
            <input
              type="checkbox"
              className="size-4 accent-emerald-600"
              checked={autoNext}
              onChange={(event) => {
                const checked = event.target.checked;
                setAutoNext(checked);
                window.localStorage.setItem(AUTO_NEXT_KEY, checked ? "1" : "0");
              }}
            />
            Auto next
          </label>
        </div>
      </div>

      <Link href={`/sessions/${sessionId}/edit`} className="text-sm text-emerald-600 hover:underline">
        Back to editor
      </Link>
    </div>
  );
}
