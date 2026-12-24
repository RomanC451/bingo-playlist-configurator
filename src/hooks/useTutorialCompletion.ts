"use client";

import { useSyncExternalStore } from "react";
import { isTutorialCompleted } from "@/lib/tutorial";

const STORAGE_PREFIX = "tutorial-completed:";
const SERVER_COMPLETION_KEY = "__ssr__";

function subscribeTutorialCompletion(onStoreChange: () => void) {
  window.addEventListener("tutorial-completed", onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener("tutorial-completed", onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function getTutorialCompletionKey(): string {
  const keys: string[] = [];
  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index);
    if (!key?.startsWith(STORAGE_PREFIX)) continue;
    if (localStorage.getItem(key) === "true") keys.push(key);
  }
  keys.sort();
  return keys.join("|");
}

/** Matches the server render, where unfinished tours are treated as completed. */
export function useTutorialCompletionKey(): string {
  return useSyncExternalStore(
    subscribeTutorialCompletion,
    getTutorialCompletionKey,
    () => SERVER_COMPLETION_KEY,
  );
}

export function useTutorialCompleted(tutorialId: string): boolean {
  return useSyncExternalStore(
    subscribeTutorialCompletion,
    () => isTutorialCompleted(tutorialId),
    () => true,
  );
}

export function isServerTutorialCompletion(completionKey: string): boolean {
  return completionKey === SERVER_COMPLETION_KEY;
}
