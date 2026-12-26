"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { editionCopy, type EditionCopy } from "@/lib/i18n/editions";
import { localeCookie, parseLocale, type Locale } from "@/lib/i18n/locale";

type LocaleContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  copy: EditionCopy;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({
  initialLocale,
  children,
}: {
  initialLocale: Locale;
  children: React.ReactNode;
}) {
  const [locale, setLocaleState] = useState<Locale>(parseLocale(initialLocale));
  const pathname = usePathname();
  const ambassadorApp = pathname.startsWith("/ambassador");

  useEffect(() => {
    if (ambassadorApp) {
      document.documentElement.lang = "ro";
      return;
    }
    document.documentElement.lang = locale;
    document.cookie = localeCookie(locale);
  }, [ambassadorApp, locale]);

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      setLocale: (next) => setLocaleState(parseLocale(next)),
      copy: editionCopy[locale],
    }),
    [locale],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const value = useContext(LocaleContext);
  if (!value) {
    return {
      locale: parseLocale(undefined),
      setLocale: () => {},
      copy: editionCopy.en,
    };
  }
  return value;
}
