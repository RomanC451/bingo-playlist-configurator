"use client";

import { useLocale } from "@/components/i18n/LocaleProvider";
import { locales, type Locale } from "@/lib/i18n/locale";
import { cn } from "@/lib/utils";

const labels: Record<Locale, string> = {
  en: "EN",
  ro: "RO",
};

const names: Record<Locale, string> = {
  en: "English",
  ro: "Română",
};

export function LanguageSwitch({
  appearance = "app",
}: {
  appearance?: "app" | "ambassador";
}) {
  const { locale, setLocale, copy } = useLocale();
  const ambassador = appearance === "ambassador";

  return (
    <div
      role="group"
      aria-label={copy.language}
      className={
        ambassador
          ? "ml-auto flex items-center gap-1"
          : "inline-flex h-10 shrink-0 rounded-lg border border-border bg-background p-0.5"
      }
    >
      {locales.map((code) => {
        const selected = locale === code;
        return (
          <button
            key={code}
            type="button"
            aria-pressed={selected}
            aria-label={names[code]}
            className={
              ambassador
                ? `min-h-11 min-w-11 rounded-full px-3 text-sm font-semibold ${
                    selected ? "bg-[#ffe14a] text-[#141414]" : "text-white"
                  }`
                : cn(
                    "rounded-md px-2.5 text-xs font-medium transition-colors",
                    selected
                      ? "bg-secondary text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )
            }
            onClick={() => setLocale(code)}
          >
            {labels[code]}
          </button>
        );
      })}
    </div>
  );
}
