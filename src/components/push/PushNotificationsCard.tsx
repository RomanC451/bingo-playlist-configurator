"use client";

import { Bell, BellOff } from "lucide-react";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import type { PushToggleCopy } from "@/lib/push/copy";
import { cn } from "@/lib/utils";

type Theme = {
  card: string;
  hint: string;
  enable: string;
  disable: string;
};

const THEMES: Record<"organizer" | "ambassador", Theme> = {
  organizer: {
    card: "rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950",
    hint: "text-zinc-500",
    enable: "bg-emerald-600 text-white hover:bg-emerald-700",
    disable: "border border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900",
  },
  ambassador: {
    card: "rounded-[22px] border border-[#e4d3b4] bg-[#fffaf1] p-4",
    hint: "text-[#5c564c]",
    enable: "bg-[#d4146a] text-white hover:bg-[#b80f5b]",
    disable: "border border-[#e4d3b4] text-[#3f3a33] hover:bg-[#f6efe2]",
  },
};

export function PushNotificationsCard({
  apiPath,
  locale,
  copy,
  theme,
  className,
}: {
  apiPath: string;
  locale: string;
  copy: PushToggleCopy;
  theme: "organizer" | "ambassador";
  className?: string;
}) {
  const { state, busy, failed, enable, disable } = usePushNotifications(apiPath, locale);
  const styles = THEMES[theme];
  if (state === "loading" || state === "hidden") return null;

  const hint =
    state === "on"
      ? copy.onHint
      : state === "denied"
        ? copy.denied
        : state === "unsupported"
          ? copy.unsupported
          : copy.offHint;

  return (
    <section
      aria-label={copy.title}
      data-testid="push-notifications"
      className={cn(styles.card, "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between", className)}
    >
      <div className="flex items-start gap-3">
        {state === "on" ? (
          <Bell className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        ) : (
          <BellOff className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        )}
        <div>
          <h2 className="text-sm font-semibold">{copy.title}</h2>
          <p className={cn("mt-0.5 text-sm", styles.hint)}>{hint}</p>
          {failed && <p className="mt-1 text-sm text-red-600">{copy.failed}</p>}
        </div>
      </div>
      {state === "off" && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void enable()}
          className={cn("min-h-10 shrink-0 rounded-full px-4 text-sm font-semibold disabled:opacity-60", styles.enable)}
        >
          {copy.enable}
        </button>
      )}
      {state === "on" && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void disable()}
          className={cn("min-h-10 shrink-0 rounded-full px-4 text-sm font-semibold disabled:opacity-60", styles.disable)}
        >
          {copy.disable}
        </button>
      )}
    </section>
  );
}
