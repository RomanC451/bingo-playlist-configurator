"use client";

import { useSyncExternalStore } from "react";
import { guestStorageKey } from "@/lib/clip-guess-shared";

function subscribeGuestId(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

function readGuestId(shareToken: string | null) {
  if (!shareToken) return null;
  const key = guestStorageKey(shareToken);
  let id = localStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(key, id);
  }
  return id;
}

export function useClipGuessGuestId(shareToken: string | null) {
  return useSyncExternalStore(
    subscribeGuestId,
    () => readGuestId(shareToken),
    () => null,
  );
}
