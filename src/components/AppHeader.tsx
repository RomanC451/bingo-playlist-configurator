"use client";

import { EditionLanguageSwitch } from "@/components/editions/EditionLanguageSwitch";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

interface AppHeaderProps {
  onMenuClick: () => void;
}

export function AppHeader({ onMenuClick }: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95">
      <div className="flex items-center gap-3 px-4 py-2.5 sm:px-6 lg:justify-end lg:px-8">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open menu"
          className="rounded-lg border border-zinc-300 p-2 hover:bg-zinc-50 lg:hidden dark:border-zinc-700 dark:hover:bg-zinc-900"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
            <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
        <span className="min-w-0 truncate font-semibold text-emerald-600 lg:hidden">Bingo Playlist Configurator</span>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <ThemeToggle />
          <EditionLanguageSwitch />
        </div>
      </div>
    </header>
  );
}
