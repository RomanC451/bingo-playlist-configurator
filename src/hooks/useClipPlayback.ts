"use client";

import { useCallback, useMemo } from "react";
import {
  publicGuessAudioStreamPath,
  publicPlaybackAudioStreamPath,
  publicReviewAudioStreamPath,
  sessionTrackAudioStreamPath,
} from "@/lib/uploaded-audio";
import { useHtmlAudioPlayer } from "@/hooks/useHtmlAudioPlayer";

export type ClipPlaybackOptions = {
  clipId: string | null;
  hasUploadedAudio: boolean;
  sessionId?: string;
  shareToken?: string | null;
  /** Public guest-review share token (mutually exclusive with ClipGuess shareToken). */
  reviewShareToken?: string | null;
  /** Public live-playback share token. */
  playbackShareToken?: string | null;
  guestId?: string | null;
  /** Cache-bust stream URL / player when uploaded audio is replaced. */
  audioRevision?: string | null;
  /** Fired when the current clip reaches its end, or the file ends first. */
  onClipEnded?: (clipId: string) => void;
};

export function useClipPlayback({
  clipId,
  hasUploadedAudio,
  sessionId,
  shareToken,
  reviewShareToken,
  playbackShareToken,
  guestId,
  audioRevision = null,
  onClipEnded,
}: ClipPlaybackOptions) {
  const useUploadedAudio = hasUploadedAudio && Boolean(clipId);

  const buildStreamUrl = useCallback(
    (targetClipId: string, revision: string | null) => {
      let base: string;
      if (reviewShareToken) {
        base = publicReviewAudioStreamPath(reviewShareToken, targetClipId, guestId);
      } else if (shareToken) {
        base = publicGuessAudioStreamPath(shareToken, targetClipId, guestId);
      } else if (playbackShareToken) {
        base = publicPlaybackAudioStreamPath(playbackShareToken, targetClipId);
      } else if (sessionId) {
        base = sessionTrackAudioStreamPath(sessionId, targetClipId);
      } else {
        throw new Error("Missing stream context");
      }
      if (!revision) return base;
      const separator = base.includes("?") ? "&" : "?";
      return `${base}${separator}v=${encodeURIComponent(revision)}`;
    },
    [guestId, playbackShareToken, reviewShareToken, sessionId, shareToken],
  );

  const getStreamUrl = useCallback(
    (targetClipId: string) => buildStreamUrl(targetClipId, audioRevision),
    [audioRevision, buildStreamUrl],
  );

  const htmlPlayer = useHtmlAudioPlayer({
    getStreamUrl,
    enabled: useUploadedAudio,
    clipId,
    audioRevision,
    onClipEnded,
  });

  const preloadClip = useCallback(
    (targetClipId: string, revision: string | null) => {
      if (!targetClipId) return;
      htmlPlayer.preloadClip(targetClipId, buildStreamUrl(targetClipId, revision));
    },
    [buildStreamUrl, htmlPlayer],
  );

  const crossfadeToClip = useCallback(
    async (
      targetClipId: string,
      revision: string | null,
      startMs: number,
      endMs: number,
      fadeMs: number,
    ) => {
      if (!targetClipId) {
        throw new Error("Upload audio to preview this clip");
      }
      await htmlPlayer.crossfadeToClip(
        targetClipId,
        buildStreamUrl(targetClipId, revision),
        startMs,
        endMs,
        fadeMs,
      );
    },
    [buildStreamUrl, htmlPlayer],
  );

  const playClip = useCallback(
    async (targetClipId: string, startMs: number, endMs: number) => {
      if (!targetClipId) {
        throw new Error("Upload audio to preview this clip");
      }
      await htmlPlayer.playClip(targetClipId, startMs, endMs);
    },
    [htmlPlayer],
  );

  const playOrResumeClip = useCallback(
    async (targetClipId: string, startMs: number, endMs: number) => {
      if (!targetClipId) {
        throw new Error("Upload audio to preview this clip");
      }
      await htmlPlayer.playOrResumeClip(targetClipId, startMs, endMs);
    },
    [htmlPlayer],
  );

  const restartClip = useCallback(
    async (targetClipId: string, startMs: number, endMs: number) => {
      await playClip(targetClipId, startMs, endMs);
    },
    [playClip],
  );

  const seekClip = useCallback(
    async (positionMs: number, startMs: number, endMs: number) => {
      const targetClipId = clipId;
      if (!targetClipId) {
        throw new Error("Upload audio to preview this clip");
      }
      await htmlPlayer.seekClip(targetClipId, positionMs, startMs, endMs);
    },
    [clipId, htmlPlayer],
  );

  return useMemo(
    () => ({
      playback: htmlPlayer.playback,
      setPlayback: htmlPlayer.setPlayback,
      error: htmlPlayer.error,
      actionLoading: htmlPlayer.actionLoading,
      playClip,
      preloadClip,
      crossfadeToClip,
      playOrResumeClip,
      pause: htmlPlayer.pause,
      stop: htmlPlayer.stop,
      resume: htmlPlayer.resume,
      restartClip,
      seekClip,
      volume: htmlPlayer.volume,
      setVolume: htmlPlayer.setVolume,
      ready: useUploadedAudio && htmlPlayer.ready,
      source: "upload" as const,
      usesUploadedAudio: useUploadedAudio,
      htmlPlayer,
    }),
    [
      crossfadeToClip,
      htmlPlayer,
      playClip,
      playOrResumeClip,
      preloadClip,
      restartClip,
      seekClip,
      useUploadedAudio,
    ],
  );
}
