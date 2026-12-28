"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAmbassadorLanguage } from "@/components/ambassadors/AmbassadorLanguage";
import { AMBASSADOR_ROUTES } from "@/lib/ambassadors/routes";
import { forgetPushSubscription } from "@/lib/push/browser";

export function AmbassadorLogoutButton() {
  const router = useRouter();
  const { copy } = useAmbassadorLanguage();
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    try {
      await forgetPushSubscription("/api/ambassador/push");
      await fetch("/api/ambassador/logout", { method: "POST" });
      router.replace(AMBASSADOR_ROUTES.login);
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      aria-label={copy.signOut}
      disabled={pending}
      className="ml-auto inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-white hover:bg-white/10 disabled:opacity-60"
      onClick={() => void signOut()}
    >
      <LogOut className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}
