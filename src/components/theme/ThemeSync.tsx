"use client";

import { useEffect } from "react";
import { applyThemeClass, readTheme } from "@/lib/theme";

export function ThemeSync() {
  useEffect(() => {
    applyThemeClass(readTheme());
  }, []);

  return null;
}
