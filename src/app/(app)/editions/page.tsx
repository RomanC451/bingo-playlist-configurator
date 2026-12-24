"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, BookOpen, Calendar, Plus, Users } from "lucide-react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClassName } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessageFromBody } from "@/lib/api-errors";
import { formatEditionDate, translateEditionMessage } from "@/lib/i18n/editions";
import { fill } from "@/lib/i18n/locale";
import { readJsonResponse } from "@/lib/read-json-response";

type EditionListItem = {
  id: string;
  number: number;
  name: string;
  eventDate: string | null;
  sourceFileName: string | null;
  sourceUploadedAt: string | null;
};

export default function EditionsPage() {
  const router = useRouter();
  const { locale, copy } = useLocale();
  const [editions, setEditions] = useState<EditionListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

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

  return (
    <div>
      <Breadcrumb className="mb-4" items={[{ label: copy.editions }]} />
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-pretty text-2xl font-semibold tracking-tight sm:text-3xl">{copy.editions}</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground sm:text-base">
            {copy.editionsIntro}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Link
            href="/editions/participants"
            className={buttonClassName({
              variant: "outline",
              className: "h-10 whitespace-nowrap px-4",
            })}
          >
            <Users className="size-4" aria-hidden="true" />
            {copy.allParticipants}
          </Link>
          <Button
            type="button"
            className="h-10 whitespace-nowrap bg-red-600 px-4 text-white hover:bg-red-700"
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="size-4" aria-hidden="true" />
            {copy.createEdition}
          </Button>
        </div>
      </header>

      {error && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {translateEditionMessage(locale, error)}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : editions.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-12 text-center shadow-sm">
          <div className="mb-3 flex size-11 items-center justify-center rounded-xl bg-secondary text-foreground">
            <BookOpen className="size-5" aria-hidden="true" />
          </div>
          <p className="font-medium">{copy.noEditionsYet}</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            {copy.noEditionsBody}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {editions.map((edition) => {
            const imported = Boolean(edition.sourceFileName);
            return (
              <li key={edition.id}>
                <Link href={`/editions/${edition.id}`} className="block">
                  <Card className="transition-colors hover:border-primary/40">
                    <CardHeader className="flex-row items-center gap-3 space-y-0 sm:gap-4">
                      <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-sm font-semibold text-primary">
                        {edition.number}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <CardTitle className="truncate text-base sm:text-lg">{edition.name}</CardTitle>
                          <Badge
                            className={
                              imported
                                ? "bg-primary/15 text-primary hover:bg-primary/15"
                                : "bg-secondary text-muted-foreground hover:bg-secondary"
                            }
                          >
                            {imported ? copy.imported : copy.noFile}
                          </Badge>
                        </div>
                        <CardDescription className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span>{fill(copy.editionNumber, { number: edition.number })}</span>
                          {edition.eventDate && (
                            <span className="inline-flex items-center gap-1.5">
                              <Calendar className="size-3.5" aria-hidden="true" />
                              {formatEditionDate(locale, edition.eventDate)}
                            </span>
                          )}
                        </CardDescription>
                      </div>
                      <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </CardHeader>
                  </Card>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <CreateEditionDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(id) => router.push(`/editions/${id}`)}
      />
    </div>
  );
}

function CreateEditionDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const titleId = "create-edition-title";
  const { locale, copy } = useLocale();
  const [name, setName] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const closeDialog = useCallback(() => {
    if (creating) return;
    setName("");
    setEventDate("");
    setError(null);
    onClose();
  }, [creating, onClose]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeDialog();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, closeDialog]);

  async function createEdition(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || !eventDate) {
      setError("Enter an edition name and the date it took place.");
      return;
    }
    setCreating(true);
    setError(null);
    try {
      const response = await fetch("/api/editions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed, eventDate }),
      });
      const body = await readJsonResponse<{ edition?: { id: string }; error?: string }>(response);
      if (!response.ok || !body.edition) {
        setError(errorMessageFromBody(body, "Could not create the edition."));
        return;
      }
      onCreated(body.edition.id);
    } catch {
      setError("Could not create the edition.");
    } finally {
      setCreating(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="presentation">
      <button
        type="button"
        aria-label={copy.closeDialog}
        className="absolute inset-0 bg-black/60"
        disabled={creating}
        onClick={closeDialog}
      />
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onSubmit={(event) => void createEdition(event)}
        className="relative w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-xl"
      >
        <h2 id={titleId} className="text-lg font-semibold">
          {copy.newEdition}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {copy.newEditionBody}
        </p>

        <div className="mt-5 space-y-4">
          <label className="block text-sm font-medium" htmlFor="edition-name">
            {copy.name}
            <Input
              id="edition-name"
              autoFocus
              className="mt-1.5"
              placeholder="Ediția 1"
              maxLength={120}
              value={name}
              disabled={creating}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label className="block text-sm font-medium" htmlFor="edition-date">
            {copy.eventDate}
            <Input
              id="edition-date"
              className="mt-1.5 dark:[color-scheme:dark]"
              type="date"
              value={eventDate}
              disabled={creating}
              onChange={(event) => setEventDate(event.target.value)}
              required
            />
          </label>
        </div>

        {error && <p className="mt-3 text-sm text-red-600">{translateEditionMessage(locale, error)}</p>}

        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={creating} onClick={closeDialog}>
            {copy.cancel}
          </Button>
          <Button
            type="submit"
            disabled={creating || !name.trim() || !eventDate}
            className="bg-red-600 text-white hover:bg-red-700"
          >
            {creating ? copy.creating : copy.createEdition}
          </Button>
        </div>
      </form>
    </div>
  );
}
