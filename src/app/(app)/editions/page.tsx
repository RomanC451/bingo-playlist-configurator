"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Button } from "@/components/ui/button";
import { errorMessageFromBody } from "@/lib/api-errors";
import { readJsonResponse } from "@/lib/read-json-response";

type EditionListItem = {
  id: string;
  number: number;
  name: string;
  sourceFileName: string | null;
  sourceUploadedAt: string | null;
};

export default function EditionsPage() {
  const router = useRouter();
  const [editions, setEditions] = useState<EditionListItem[]>([]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadEditions() {
      try {
        const response = await fetch("/api/editions");
        const body = await readJsonResponse<{ editions?: EditionListItem[]; error?: string }>(response);
        if (cancelled) return;
        if (!response.ok) {
          setError(errorMessageFromBody(body, "Could not load editions."));
          return;
        }
        setEditions(body.editions ?? []);
        setError(null);
      } catch {
        if (!cancelled) setError("Could not load editions.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadEditions();
    return () => {
      cancelled = true;
    };
  }, []);

  async function createEdition(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Enter an edition name.");
      return;
    }
    setCreating(true);
    setError(null);
    try {
      const response = await fetch("/api/editions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const body = await readJsonResponse<{ edition?: { id: string }; error?: string }>(response);
      if (!response.ok || !body.edition) {
        setError(errorMessageFromBody(body, "Could not create the edition."));
        return;
      }
      router.push(`/editions/${body.edition.id}`);
    } catch {
      setError("Could not create the edition.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div>
      <Breadcrumb className="mb-4" items={[{ label: "Editions" }]} />
      <h1 className="text-2xl font-semibold">Editions</h1>
      <p className="mt-2 text-sm text-zinc-500">
        Bingo editions in the order they happened. Create the oldest one first.
      </p>

      <form onSubmit={(event) => void createEdition(event)} className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="block min-w-0 flex-1 text-sm">
          <span className="font-medium">New edition name</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={120}
            className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
            placeholder="Ediția 1"
          />
        </label>
        <Button type="submit" disabled={creating}>
          {creating ? "Creating…" : "Create edition"}
        </Button>
      </form>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {loading ? (
        <p className="mt-8 text-sm text-zinc-500">Loading editions…</p>
      ) : editions.length === 0 ? (
        <p className="mt-8 text-sm text-zinc-500">No editions yet.</p>
      ) : (
        <ul className="mt-8 divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950">
          {editions.map((edition) => (
            <li key={edition.id}>
              <Link
                href={`/editions/${edition.id}`}
                className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20"
              >
                <span>
                  <span className="font-medium">Edition {edition.number}</span>
                  <span className="text-zinc-500"> · {edition.name}</span>
                </span>
                <span className="shrink-0 text-sm text-zinc-500">
                  {edition.sourceFileName ? "Excel imported" : "No file yet"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
