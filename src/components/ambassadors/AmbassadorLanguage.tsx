"use client";

import { useLocale } from "@/components/i18n/LocaleProvider";
import { ambassadorCopy } from "@/lib/ambassadors/copy";

export function useAmbassadorLanguage() {
  const { locale } = useLocale();
  return { lang: locale, copy: ambassadorCopy[locale] };
}

export function AmbassadorHeaderTitle() {
  const { copy } = useAmbassadorLanguage();
  return (
    <span className="text-sm font-semibold tracking-[0.14em] uppercase text-[#ffe14a]">
      {copy.header}
    </span>
  );
}
