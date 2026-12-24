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

export function LanguageSwitch() {
  const { locale, setLocale, copy } = useLocale();

  return (
    <div
      role="group"
      aria-label={copy.language}
      className="inline-flex h-10 shrink-0 rounded-lg border border-border bg-background p-0.5"
    >
      {locales.map((code) => {
        const selected = locale === code;
        return (
          <button
            key={code}
            type="button"
            aria-pressed={selected}
            aria-label={names[code]}
            className={cn(
              "rounded-md px-2.5 text-xs font-medium transition-colors",
              selected
                ? "bg-secondary text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
            onClick={() => setLocale(code)}
          >
            {labels[code]}
          </button>
        );
      })}
    </div>
  );
}
