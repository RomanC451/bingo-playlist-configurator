"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AMBASSADOR_LANG_COOKIE,
  ambassadorCopy,
  parseAmbassadorLang,
  type AmbassadorCopy,
  type AmbassadorLang,
} from "@/lib/ambassadors/copy";

type AmbassadorLanguageValue = {
  lang: AmbassadorLang;
  copy: AmbassadorCopy;
  setLang: (lang: AmbassadorLang) => void;
};

const AmbassadorLanguageContext = createContext<AmbassadorLanguageValue | null>(null);

export function AmbassadorLanguageProvider({
  initialLang,
  children,
}: {
  initialLang: AmbassadorLang;
  children: ReactNode;
}) {
  const [lang, setLangState] = useState<AmbassadorLang>(parseAmbassadorLang(initialLang));

  useEffect(() => {
    const previous = document.documentElement.lang;
    document.documentElement.lang = lang;
    return () => {
      document.documentElement.lang = previous;
    };
  }, [lang]);

  const value = useMemo<AmbassadorLanguageValue>(
    () => ({
      lang,
      copy: ambassadorCopy[lang],
      setLang(next) {
        const parsed = parseAmbassadorLang(next);
        document.cookie = `${AMBASSADOR_LANG_COOKIE}=${parsed}; path=/; max-age=31536000; samesite=lax`;
        setLangState(parsed);
      },
    }),
    [lang],
  );

  return <AmbassadorLanguageContext.Provider value={value}>{children}</AmbassadorLanguageContext.Provider>;
}

export function useAmbassadorLanguage() {
  const value = useContext(AmbassadorLanguageContext);
  if (!value) {
    throw new Error("useAmbassadorLanguage must be used inside AmbassadorLanguageProvider");
  }
  return value;
}

export function AmbassadorHeaderTitle() {
  const { copy } = useAmbassadorLanguage();
  return (
    <span className="text-sm font-semibold tracking-[0.14em] uppercase text-[#ffe14a]">
      {copy.header}
    </span>
  );
}

export function AmbassadorLanguageSwitch() {
  const { lang, copy, setLang } = useAmbassadorLanguage();
  return (
    <div className="ml-auto flex items-center gap-1" role="group" aria-label={copy.language}>
      <button
        type="button"
        className={`min-h-11 min-w-11 rounded-full px-3 text-sm font-semibold ${
          lang === "en" ? "bg-[#ffe14a] text-[#141414]" : "text-white"
        }`}
        aria-pressed={lang === "en"}
        aria-label={copy.english}
        onClick={() => setLang("en")}
      >
        EN
      </button>
      <button
        type="button"
        className={`min-h-11 min-w-11 rounded-full px-3 text-sm font-semibold ${
          lang === "ro" ? "bg-[#ffe14a] text-[#141414]" : "text-white"
        }`}
        aria-pressed={lang === "ro"}
        aria-label={copy.romanian}
        onClick={() => setLang("ro")}
      >
        RO
      </button>
    </div>
  );
}
