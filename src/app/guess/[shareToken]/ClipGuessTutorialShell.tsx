"use client";

import { SessionProvider } from "next-auth/react";
import { TutorialProvider } from "@/components/tutorial/TutorialProvider";

export function ClipGuessTutorialShell({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SessionProvider>
      <TutorialProvider>{children}</TutorialProvider>
    </SessionProvider>
  );
}
