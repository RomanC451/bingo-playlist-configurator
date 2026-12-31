"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAmbassadorLanguage } from "@/components/ambassadors/AmbassadorLanguage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessageFromBody } from "@/lib/api-errors";
import { translateAmbassadorError } from "@/lib/ambassadors/copy";
import { AMBASSADOR_ROUTES } from "@/lib/ambassadors/routes";
import { readJsonResponse } from "@/lib/read-json-response";

export function AmbassadorRegisterForm() {
  const router = useRouter();
  const { lang, copy } = useAmbassadorLanguage();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/ambassador/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const body = await readJsonResponse<{ error?: string }>(response);
      if (!response.ok) {
        setError(translateAmbassadorError(errorMessageFromBody(body, copy.createFailed), lang));
        return;
      }
      router.replace(AMBASSADOR_ROUTES.overview);
      router.refresh();
    } catch {
      setError(copy.createFailed);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-[#e4d8c4] bg-[#fffaf1] p-8">
      <h1 className="text-2xl font-semibold">{copy.registerTitle}</h1>
      <p className="mt-2 text-sm text-zinc-500">{copy.registerLead}</p>
      <form onSubmit={(event) => void onSubmit(event)} className="mt-6 space-y-4">
        <label className="block space-y-2 text-sm font-medium">
          {copy.name}
          <Input value={name} onChange={(event) => setName(event.target.value)} required autoComplete="name" />
        </label>
        <label className="block space-y-2 text-sm font-medium">
          {copy.email}
          <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" />
        </label>
        <label className="block space-y-2 text-sm font-medium">
          {copy.password}
          <Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} autoComplete="new-password" />
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? copy.sending : copy.createAccount}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-zinc-500">
        {copy.alreadyRegistered}{" "}
        <Link href={AMBASSADOR_ROUTES.login} className="font-medium text-[#d4146a]">
          {copy.signIn}
        </Link>
      </p>
    </div>
  );
}
