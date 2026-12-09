"use client";

import { useCallback, useEffect, useRef } from "react";

export type PlaybackSnapshot = {
  clipId: string;
  progressMs: number;
  playing: boolean;
};

export function usePlaybackProgressSync(sessionId: string) {
  const snapshotRef = useRef<PlaybackSnapshot | null>(null);
  const lastSavedRef = useRef<{ clipId: string; progressMs: number } | null>(null);

  const noteSaved = useCallback((clipId: string, progressMs: number) => {
    lastSavedRef.current = { clipId, progressMs: Math.max(0, Math.round(progressMs)) };
  }, []);

  const flush = useCallback(
    (override?: PlaybackSnapshot) => {
      if (override) snapshotRef.current = override;
      const snap = snapshotRef.current;
      if (!snap) return;

      const progressMs = Math.max(0, Math.round(snap.progressMs));
      const last = lastSavedRef.current;
      if (last && last.clipId === snap.clipId && last.progressMs === progressMs) return;

      lastSavedRef.current = { clipId: snap.clipId, progressMs };
      void fetch(`/api/playback/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clipId: snap.clipId, progressMs }),
        keepalive: true,
      }).catch(() => {
        if (
          lastSavedRef.current?.clipId === snap.clipId &&
          lastSavedRef.current.progressMs === progressMs
        ) {
          lastSavedRef.current = last;
        }
      });
    },
    [sessionId],
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      if (snapshotRef.current?.playing) flush();
    }, 5000);

    const onHide = () => flush();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };

    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [flush]);

  return { snapshotRef, flush, noteSaved };
}
