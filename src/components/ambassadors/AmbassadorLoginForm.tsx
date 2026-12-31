"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAmbassadorLanguage } from "@/components/ambassadors/AmbassadorLanguage";
import { Button, buttonClassName } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessageFromBody } from "@/lib/api-errors";
import { translateAmbassadorError } from "@/lib/ambassadors/copy";
import { AMBASSADOR_ROUTES } from "@/lib/ambassadors/routes";
import { readJsonResponse } from "@/lib/read-json-response";

export function AmbassadorLoginForm({
  googleEnabled,
  googleError,
  defaultEmail = "",
  defaultPassword = "",
}: {
  googleEnabled: boolean;
  googleError: boolean;
  defaultEmail?: string;
  defaultPassword?: string;
}) {
  const router = useRouter();
  const { lang, copy } = useAmbassadorLanguage();
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState(defaultPassword);
  const [error, setError] = useState<string | null>(googleError ? copy.googleSignInFailed : null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/ambassador/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const body = await readJsonResponse<{ error?: string }>(response);
      if (!response.ok) {
        setError(translateAmbassadorError(errorMessageFromBody(body, copy.signInFailed), lang));
        return;
      }
      // Replace the login entry so browser Back from the account does not reopen the sign-in form.
      router.replace(AMBASSADOR_ROUTES.overview);
      router.refresh();
    } catch {
      setError(copy.signInFailed);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-[#e4d8c4] bg-[#fffaf1] p-8">
      <h1 className="text-2xl font-semibold">{copy.signInTitle}</h1>
      <p className="mt-2 text-sm text-zinc-500">{copy.signInLead}</p>
      {googleEnabled ? (
        <div className="mt-6 space-y-4">
          <a
            href="/api/ambassador/google"
            className={buttonClassName({
              variant: "outline",
              className: "w-full bg-white",
            })}
          >
            {copy.continueWithGoogle}
          </a>
          <p className="text-center text-sm text-zinc-500">{copy.orContinue}</p>
        </div>
      ) : null}
      <form onSubmit={(event) => void onSubmit(event)} className={googleEnabled ? "space-y-4" : "mt-6 space-y-4"}>
        <label className="block space-y-2 text-sm font-medium">
          {copy.email}
          <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" />
        </label>
        <label className="block space-y-2 text-sm font-medium">
          {copy.password}
          <Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="current-password" />
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? copy.signingIn : copy.signIn}
        </Button>
      </form>
      <p className="mt-4 text-center text-sm text-zinc-500">{copy.forgotPassword}</p>
      <p className="mt-4 text-center text-sm text-zinc-500">
        {copy.noAccount}{" "}
        <Link href={AMBASSADOR_ROUTES.register} className="font-medium text-[#d4146a]">
          {copy.createAccount}
        </Link>
      </p>
    </div>
  );
}
