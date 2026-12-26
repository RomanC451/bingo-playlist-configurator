"use client";

import { ambassadorCopy } from "@/lib/ambassadors/copy";

export function useAmbassadorLanguage() {
  return { lang: "ro" as const, copy: ambassadorCopy.ro };
}

export function AmbassadorHeaderTitle() {
  const { copy } = useAmbassadorLanguage();
  return (
    <span className="text-sm font-semibold tracking-[0.14em] uppercase text-[#ffe14a]">
      {copy.header}
    </span>
  );
}
