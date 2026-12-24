"use client";

import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { SessionProvider } from "next-auth/react";
import { AppHeader } from "@/components/AppHeader";
import { AppSidebar } from "@/components/AppSidebar";
import { LocaleProvider } from "@/components/i18n/LocaleProvider";
import { TutorialProvider } from "@/components/tutorial/TutorialProvider";
import { Toaster } from "@/components/ui/sonner";
import type { Locale } from "@/lib/i18n/locale";
import { isFullWidthPage, isSplitNavPage } from "@/lib/page-layout";
import { cn } from "@/lib/utils";

const SIDEBAR_COLLAPSED_KEY = "sidebar-collapsed";
const SIDEBAR_COLLAPSED_EVENT = "sidebar-collapsed-changed";

function subscribeSidebarCollapsed(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(SIDEBAR_COLLAPSED_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(SIDEBAR_COLLAPSED_EVENT, onStoreChange);
  };
}

function getSidebarCollapsedSnapshot() {
  return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "true";
}

function getSidebarCollapsedServerSnapshot() {
  return false;
}

export function AppShell({
  initialLocale,
  children,
}: {
  initialLocale: Locale;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const storedCollapsed = useSyncExternalStore(
    subscribeSidebarCollapsed,
    getSidebarCollapsedSnapshot,
    getSidebarCollapsedServerSnapshot,
  );
  const [collapsedOverride, setCollapsedOverride] = useState<boolean | null>(null);
  const collapsed = collapsedOverride ?? storedCollapsed;
  const [pathnameSeen, setPathnameSeen] = useState<string | null>(null);
  const pathname = usePathname();
  const fullWidth = isFullWidthPage(pathname);
  const splitNav = isSplitNavPage(pathname);

  if (pathnameSeen !== pathname) {
    setPathnameSeen(pathname);
    setMobileOpen(false);
  }

  function toggleCollapsed() {
    setCollapsedOverride((value) => {
      const next = !(value ?? storedCollapsed);
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      window.dispatchEvent(new Event(SIDEBAR_COLLAPSED_EVENT));
      return next;
    });
  }

  return (
    <SessionProvider>
      <LocaleProvider initialLocale={initialLocale}>
      <TutorialProvider>
      <Toaster />
      <div className="flex min-h-screen">
        <AppSidebar
          collapsed={collapsed}
          onToggleCollapsed={toggleCollapsed}
          mobileOpen={mobileOpen}
          onMobileClose={() => setMobileOpen(false)}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <AppHeader onMenuClick={() => setMobileOpen(true)} />
          <main className="w-full flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
            <div
              className={cn(
                fullWidth || splitNav ? "w-full" : "mx-auto w-full max-w-5xl",
              )}
            >
              {children}
            </div>
          </main>
        </div>
      </div>
      </TutorialProvider>
      </LocaleProvider>
    </SessionProvider>
  );
}
