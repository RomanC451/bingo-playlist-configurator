export const LOCALE_COOKIE = "app-locale";

export const locales = ["en", "ro"] as const;

export type Locale = (typeof locales)[number];

export function parseLocale(value: string | undefined | null): Locale {
  return value === "ro" ? "ro" : "en";
}

export function localeCookie(locale: Locale) {
  return `${LOCALE_COOKIE}=${parseLocale(locale)};path=/;max-age=31536000;SameSite=Lax`;
}

export function fill(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    values[key] == null ? "" : String(values[key]),
  );
}
