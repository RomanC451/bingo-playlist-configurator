"use client";

import { useCallback, useEffect, useRef } from "react";

export type PlaybackSnapshot = {
  clipId: string;
  progressMs: number;
  playing: boolean;
};

export function usePlaybackProgressSync(
  sessionId: string,
  options?: { enabled?: boolean },
) {
  const enabled = options?.enabled ?? true;
  const snapshotRef = useRef<PlaybackSnapshot | null>(null);
  const lastSavedRef = useRef<{ clipId: string; progressMs: number } | null>(null);
  const saveRequestRef = useRef<AbortController | null>(null);

  const noteSaved = useCallback((clipId: string, progressMs: number) => {
    lastSavedRef.current = { clipId, progressMs: Math.max(0, Math.round(progressMs)) };
  }, []);

  const replaceSaveRequest = useCallback(() => {
    saveRequestRef.current?.abort();
    const controller = new AbortController();
    saveRequestRef.current = controller;
    return controller;
  }, []);

  const flush = useCallback(
    (override?: PlaybackSnapshot) => {
      if (override) snapshotRef.current = override;
      if (!enabled) return;
      const snap = snapshotRef.current;
      if (!snap) return;

      const progressMs = Math.max(0, Math.round(snap.progressMs));
      const last = lastSavedRef.current;
      if (last && last.clipId === snap.clipId && last.progressMs === progressMs) return;

      lastSavedRef.current = { clipId: snap.clipId, progressMs };
      const controller = replaceSaveRequest();
      void fetch(`/api/playback/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clipId: snap.clipId, progressMs }),
        keepalive: true,
        signal: controller.signal,
      }).catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (
          lastSavedRef.current?.clipId === snap.clipId &&
          lastSavedRef.current.progressMs === progressMs
        ) {
          lastSavedRef.current = last;
        }
      });
    },
    [enabled, replaceSaveRequest, sessionId],
  );

  const clearSaved = useCallback(async () => {
    if (!enabled) return;
    const controller = replaceSaveRequest();
    const response = await fetch(`/api/playback/${sessionId}`, {
      method: "DELETE",
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error("Failed to reset playback");
    }
  }, [enabled, replaceSaveRequest, sessionId]);

  useEffect(() => {
    if (!enabled) return;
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
  }, [enabled, flush]);

  return { snapshotRef, flush, noteSaved, clearSaved };
}
