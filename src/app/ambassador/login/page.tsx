"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessageFromBody } from "@/lib/api-errors";
import { readJsonResponse } from "@/lib/read-json-response";

export default function AmbassadorLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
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
        setError(errorMessageFromBody(body, "Could not sign in."));
        return;
      }
      router.push("/ambassador");
      router.refresh();
    } catch {
      setError("Could not sign in.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-zinc-200 bg-white p-8 dark:border-zinc-800 dark:bg-zinc-950">
      <h1 className="text-2xl font-semibold">Ambassador sign in</h1>
      <p className="mt-2 text-sm text-zinc-500">Log the actions you do for the event and follow your score.</p>
      <form onSubmit={(event) => void onSubmit(event)} className="mt-6 space-y-4">
        <label className="block space-y-2 text-sm font-medium">
          Email
          <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" />
        </label>
        <label className="block space-y-2 text-sm font-medium">
          Password
          <Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="current-password" />
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <p className="mt-4 text-center text-sm text-zinc-500">
        Forgot your password? Ask the organizing team to reset it, then change it from your ambassador page. If a signup was not confirmed, sign in to request access again.
      </p>
      <p className="mt-4 text-center text-sm text-zinc-500">
        No account?{" "}
        <Link href="/ambassador/register" className="font-medium text-emerald-700 dark:text-emerald-400">
          Request access
        </Link>
      </p>
    </div>
  );
}
