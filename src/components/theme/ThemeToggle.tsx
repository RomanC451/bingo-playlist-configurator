"use client";

import { Moon, Sun } from "lucide-react";
import { readTheme, writeTheme } from "@/lib/theme";

export function ThemeToggle() {
  function toggleTheme() {
    writeTheme(readTheme() === "dark" ? "light" : "dark");
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="inline-flex size-10 items-center justify-center rounded-lg border border-border bg-background text-foreground hover:bg-secondary"
    >
      <Sun className="hidden size-4 dark:block" aria-hidden="true" />
      <Moon className="size-4 dark:hidden" aria-hidden="true" />
      <span className="sr-only dark:hidden">Use dark theme</span>
      <span className="sr-only hidden dark:inline">Use light theme</span>
    </button>
  );
}
