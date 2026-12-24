"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import {
  guestReviewIdStorageKey,
  guestReviewNameStorageKey,
} from "@/lib/guest-review-shared";

const GUEST_REVIEW_EVENT = "guest-review-identity-changed";

function subscribeGuestReview(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(GUEST_REVIEW_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(GUEST_REVIEW_EVENT, onStoreChange);
  };
}

function readGuestId(shareToken: string | null) {
  if (!shareToken) return null;
  const idKey = guestReviewIdStorageKey(shareToken);
  let id = localStorage.getItem(idKey);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(idKey, id);
  }
  return id;
}

function readGuestName(shareToken: string | null) {
  if (!shareToken) return "";
  return localStorage.getItem(guestReviewNameStorageKey(shareToken)) ?? "";
}

export function useGuestReviewIdentity(shareToken: string | null) {
  const guestId = useSyncExternalStore(
    subscribeGuestReview,
    () => readGuestId(shareToken),
    () => null,
  );
  const storedName = useSyncExternalStore(
    subscribeGuestReview,
    () => readGuestName(shareToken),
    () => "",
  );
  const [draftName, setDraftName] = useState<string | null>(null);
  const [tokenSeen, setTokenSeen] = useState(shareToken);

  if (tokenSeen !== shareToken) {
    setTokenSeen(shareToken);
    setDraftName(null);
  }

  const guestName = draftName ?? storedName;

  const setGuestName = useCallback(
    (name: string) => {
      setDraftName(name);
      if (!shareToken) return;
      const nameKey = guestReviewNameStorageKey(shareToken);
      const trimmed = name.trim();
      if (trimmed) {
        localStorage.setItem(nameKey, trimmed);
      } else {
        localStorage.removeItem(nameKey);
      }
      window.dispatchEvent(new Event(GUEST_REVIEW_EVENT));
    },
    [shareToken],
  );

  return { guestId, guestName, setGuestName };
}
