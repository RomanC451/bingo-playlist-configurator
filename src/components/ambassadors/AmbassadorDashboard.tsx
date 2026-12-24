"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessageFromBody } from "@/lib/api-errors";
import {
  AMBASSADOR_ACTION_LABELS,
  ORIGINAL_TASK_TYPES,
  SHARE_TASK_TYPES,
  SOCIAL_ACTION_TYPES,
  pointsForAction,
  socialTaskState,
  type SocialActionType,
  type StarterTaskState,
} from "@/lib/ambassadors/scoring";
import { readJsonResponse } from "@/lib/read-json-response";

type Dashboard = {
  ambassador: {
    name: string;
    code: string | null;
    status: "PENDING" | "APPROVED" | "REJECTED";
    reviewNote: string | null;
  };
  points: number;
  pendingPoints: number;
  level: { name: string; rewards: string[] } | null;
  nextLevel: { name: string; minPoints: number } | null;
  actions: {
    id: string;
    type: string;
    label: string;
    status: string;
    points: number;
    proofUrl: string | null;
    hasProof: boolean;
    participantName: string | null;
    note: string | null;
    reviewNote: string | null;
    createdAt: string;
  }[];
};

const TASK_STATE_LABEL: Record<StarterTaskState, string> = {
  todo: "To do",
  waiting: "Waiting",
  done: "Done",
  rejected: "Try again",
};

export function AmbassadorDashboard() {
  const router = useRouter();
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [codeDialogOpen, setCodeDialogOpen] = useState(false);
  const [activityDialogOpen, setActivityDialogOpen] = useState(false);

  async function load() {
    const response = await fetch("/api/ambassador/me");
    if (response.status === 401) {
      router.push("/ambassador/login");
      return;
    }
    const body = await readJsonResponse<Dashboard & { error?: string }>(response);
    if (!response.ok) {
      setError(errorMessageFromBody(body, "Could not load your score."));
      return;
    }
    setDashboard(body);
    setError(null);
  }

  useEffect(() => {
    void (async () => {
      await load();
    })();
    // The dashboard is loaded once when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function signOut() {
    await fetch("/api/ambassador/logout", { method: "POST" });
    router.push("/ambassador/login");
    router.refresh();
  }

  if (!dashboard) {
    return <p className="text-sm text-zinc-500">{error ?? "Loading your score…"}</p>;
  }

  const { ambassador } = dashboard;
  const shareState = socialTaskState(dashboard.actions, SHARE_TASK_TYPES);
  const originalState = socialTaskState(dashboard.actions, ORIGINAL_TASK_TYPES);
  const approved = ambassador.status === "APPROVED";
  const nextTarget = dashboard.nextLevel?.minPoints ?? null;
  const progress = nextTarget ? Math.min(100, Math.round((dashboard.points / nextTarget) * 100)) : 100;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-400">
            Bingo Muzical
          </p>
          <h1 className="mt-1 text-2xl font-semibold">Hello, {ambassador.name}</h1>
        </div>
        <Button type="button" variant="outline" className="shrink-0 whitespace-nowrap" onClick={() => void signOut()}>
          Sign out
        </Button>
      </div>

      {ambassador.status === "PENDING" && (
        <p className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm dark:border-amber-900 dark:bg-amber-950/30">
          Your signup is waiting for the organizing team to confirm it. After that you can create your code, share a post or story, and create an original post or story.
        </p>
      )}
      {ambassador.status === "REJECTED" && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30">
          <p>Your signup was not confirmed.{ambassador.reviewNote ? ` ${ambassador.reviewNote}` : ""}</p>
          <Button
            type="button"
            className="mt-3"
            disabled={saving}
            onClick={() => {
              void (async () => {
                setSaving(true);
                setError(null);
                try {
                  const response = await fetch("/api/ambassador/reapply", { method: "POST" });
                  const body = await readJsonResponse<{ error?: string }>(response);
                  if (!response.ok) {
                    setError(errorMessageFromBody(body, "Could not request access again."));
                    return;
                  }
                  await load();
                } catch {
                  setError("Could not request access again.");
                } finally {
                  setSaving(false);
                }
              })();
            }}
          >
            Request access again
          </Button>
        </div>
      )}

      {approved && (
        <section aria-labelledby="getting-started" className="rounded-2xl border border-emerald-200 bg-white px-4 py-3 dark:border-emerald-900 dark:bg-zinc-950">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="getting-started" className="text-sm font-semibold">Getting started</h2>
            <p className="text-xs text-zinc-500">
              {[Boolean(ambassador.code), shareState === "done", originalState === "done"].filter(Boolean).length} of 3 done
            </p>
          </div>
          <ol className="mt-2 divide-y divide-zinc-100 dark:divide-zinc-800">
            <TaskRow
              title="Create your ambassador code"
              state={ambassador.code ? "done" : "todo"}
              action={
                ambassador.code ? null : (
                  <Button type="button" size="sm" onClick={() => setCodeDialogOpen(true)}>
                    Set code
                  </Button>
                )
              }
            />
            <TaskRow title="Share a post or story" state={ambassador.code ? shareState : "locked"} />
            <TaskRow title="Create an original post or story" state={ambassador.code ? originalState : "locked"} />
          </ol>
        </section>
      )}

      {approved && (
        <section className="overflow-hidden rounded-2xl bg-emerald-800 text-white shadow-sm">
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm text-emerald-100">Current score</p>
              <p className="mt-1 text-4xl font-semibold tracking-tight">{dashboard.points} points</p>
              {dashboard.pendingPoints > 0 && (
                <p className="mt-1 text-sm text-emerald-100">{dashboard.pendingPoints} points waiting for review</p>
              )}
            </div>
            <div className="rounded-xl bg-white/10 px-4 py-3 sm:text-right">
              <p className="text-xs uppercase tracking-[0.16em] text-emerald-100">Your code</p>
              {ambassador.code ? (
                <div className="mt-1">
                  <p className="font-mono text-2xl font-semibold tracking-[0.18em]">{ambassador.code}</p>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="mt-2"
                    onClick={() => setCodeDialogOpen(true)}
                  >
                    Change code
                  </Button>
                </div>
              ) : (
                <Button type="button" variant="secondary" className="mt-2" onClick={() => setCodeDialogOpen(true)}>
                  Set code
                </Button>
              )}
            </div>
          </div>
          <div className="border-t border-white/10 px-5 py-4">
            <div className="flex items-center justify-between gap-3 text-sm text-emerald-50">
              <p>{dashboard.level ? dashboard.level.name : "No reward level yet"}</p>
              <p>
                {dashboard.nextLevel
                  ? `${dashboard.nextLevel.minPoints - dashboard.points} points to ${dashboard.nextLevel.name}`
                  : "Top level reached"}
              </p>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-emerald-950/40">
              <div className="h-full rounded-full bg-amber-300" style={{ width: `${progress}%` }} />
            </div>
            {dashboard.level && (
              <ul className="mt-3 flex flex-wrap gap-2">
                {dashboard.level.rewards.map((reward) => (
                  <li key={reward} className="rounded-full bg-white/10 px-3 py-1 text-xs text-emerald-50">
                    {reward}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      {approved && (
        <div className="flex justify-end">
          <Button
            type="button"
            onClick={() => {
              if (!ambassador.code) {
                setCodeDialogOpen(true);
                return;
              }
              setActivityDialogOpen(true);
            }}
          >
            Add an activity
          </Button>
        </div>
      )}

      {approved && (
        <section aria-labelledby="activity-history">
          <h2 id="activity-history" className="text-sm font-semibold">Activity history</h2>
          {dashboard.actions.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-500">
              {ambassador.code
                ? "Nothing submitted yet. Use Add an activity to log a share or an original post."
                : "Activity will show up here after you set a code and submit one."}
            </p>
          ) : (
            <ol className="mt-3 space-y-2">
              {dashboard.actions.map((action) => (
                <li key={action.id} className="flex gap-3 rounded-2xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950">
                  {action.hasProof ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/api/ambassador/actions/${action.id}/proof`}
                      alt=""
                      className="h-14 w-14 shrink-0 rounded-xl object-cover"
                    />
                  ) : (
                    <div className="h-14 w-14 shrink-0 rounded-xl bg-emerald-50 dark:bg-emerald-950" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-medium">{action.label}</p>
                      <StatusPill status={action.status} points={action.points} />
                    </div>
                    {action.participantName && <p className="text-sm text-zinc-500">{action.participantName}</p>}
                    <p className="mt-1 text-xs text-zinc-500">{formatActionDate(action.createdAt)}</p>
                    {action.proofUrl && (
                      <a href={action.proofUrl} className="mt-1 inline-block text-sm text-emerald-700 dark:text-emerald-400" target="_blank" rel="noreferrer">
                        Open post
                      </a>
                    )}
                    {action.reviewNote && <p className="mt-1 text-sm text-zinc-500">{action.reviewNote}</p>}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      <AddActivityDialog
        open={activityDialogOpen}
        saving={saving}
        setSaving={setSaving}
        onClose={() => setActivityDialogOpen(false)}
        onSubmitted={load}
      />

      <CodeDialog
        open={codeDialogOpen}
        saving={saving}
        currentCode={ambassador.code}
        onClose={() => setCodeDialogOpen(false)}
        onSave={async (nextCode) => {
          setSaving(true);
          setError(null);
          try {
            const response = await fetch("/api/ambassador/code", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ code: nextCode }),
            });
            const body = await readJsonResponse<{ error?: string }>(response);
            if (!response.ok) {
              return errorMessageFromBody(body, "Could not save the code.");
            }
            setCodeDialogOpen(false);
            await load();
            return null;
          } catch {
            return "Could not save the code.";
          } finally {
            setSaving(false);
          }
        }}
      />
    </div>
  );
}

function TaskRow({
  title,
  state,
  action,
}: {
  title: string;
  state: StarterTaskState | "locked";
  action?: ReactNode;
}) {
  const label = state === "locked" ? "Locked" : TASK_STATE_LABEL[state];
  const done = state === "done";
  return (
    <li className="flex items-center justify-between gap-3 py-2">
      <div className="flex min-w-0 items-center gap-2">
        <span
          aria-hidden="true"
          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] ${
            done ? "bg-emerald-700 text-white" : "border border-zinc-300 text-zinc-400 dark:border-zinc-600"
          }`}
        >
          {done ? "✓" : ""}
        </span>
        <p className="truncate text-sm">{title}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className="text-xs text-zinc-500">{label}</span>
        {action}
      </div>
    </li>
  );
}

function StatusPill({ status, points }: { status: string; points: number }) {
  const label = status === "APPROVED" ? `Approved · ${points}` : status === "PENDING" ? "Waiting" : "Rejected";
  const tone =
    status === "APPROVED"
      ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
      : status === "PENDING"
        ? "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200"
        : "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200";
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>{label}</span>;
}

function formatActionDate(value: string) {
  return new Intl.DateTimeFormat("en", { day: "numeric", month: "short" }).format(new Date(value));
}

function AddActivityDialog({
  open,
  saving,
  setSaving,
  onClose,
  onSubmitted,
}: {
  open: boolean;
  saving: boolean;
  setSaving: (value: boolean) => void;
  onClose: () => void;
  onSubmitted: () => Promise<void>;
}) {
  const titleId = useId();
  const [type, setType] = useState<SocialActionType>("SHARE_POST");
  const [proofUrl, setProofUrl] = useState("");
  const [note, setNote] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const [proofInputKey, setProofInputKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [openSeen, setOpenSeen] = useState(open);

  if (open !== openSeen) {
    setOpenSeen(open);
    if (!open) {
      setType("SHARE_POST");
      setProofUrl("");
      setNote("");
      setProof(null);
      setProofInputKey((value) => value + 1);
      setError(null);
    }
  }

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !saving) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, saving, onClose]);

  async function submitAction(event: React.FormEvent) {
    event.preventDefault();
    if (!proof) {
      setError("Upload a screenshot of the action.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("type", type);
      form.set("proof", proof);
      form.set("proofUrl", proofUrl);
      form.set("note", note);
      const response = await fetch("/api/ambassador/actions", { method: "POST", body: form });
      const body = await readJsonResponse<{ error?: string }>(response);
      if (!response.ok) {
        setError(errorMessageFromBody(body, "Could not save the action."));
        return;
      }
      onClose();
      await onSubmitted();
    } catch {
      setError("Could not save the action.");
    } finally {
      setSaving(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="presentation">
      <button
        type="button"
        aria-label="Close dialog"
        className="absolute inset-0 bg-black/40"
        disabled={saving}
        onClick={onClose}
      />
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-950"
        onSubmit={(event) => void submitAction(event)}
      >
        <h2 id={titleId} className="text-lg font-semibold">Add an activity</h2>
        <p className="mt-2 text-sm text-zinc-500">
          Shares must be public. Your own posts must describe the event correctly and mention the organizer.
        </p>
        <label className="mt-4 block text-sm font-medium">
          Activity
          <select
            value={type}
            onChange={(event) => setType(event.target.value as SocialActionType)}
            className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
          >
            {SOCIAL_ACTION_TYPES.map((actionType) => (
              <option key={actionType} value={actionType}>
                {AMBASSADOR_ACTION_LABELS[actionType]} · {pointsForAction(actionType)} points
              </option>
            ))}
          </select>
        </label>
        <label className="mt-4 block text-sm font-medium">
          Screenshot
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            key={proofInputKey}
            className="mt-1 block w-full text-sm"
            onChange={(event) => setProof(event.target.files?.[0] ?? null)}
          />
        </label>
        <label className="mt-4 block text-sm font-medium">
          Link to the post, if you have one
          <Input className="mt-1" value={proofUrl} onChange={(event) => setProofUrl(event.target.value)} placeholder="https://" />
        </label>
        <label className="mt-4 block text-sm font-medium">
          Note
          <Input className="mt-1" value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} />
        </label>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : "Submit for review"}
          </Button>
        </div>
      </form>
    </div>
  );
}

function CodeDialog({
  open,
  saving,
  currentCode,
  onClose,
  onSave,
}: {
  open: boolean;
  saving: boolean;
  currentCode: string | null;
  onClose: () => void;
  onSave: (code: string) => Promise<string | null>;
}) {
  const titleId = useId();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [openSeen, setOpenSeen] = useState(open);

  if (open !== openSeen) {
    setOpenSeen(open);
    if (open) setCode(currentCode ?? "");
    else {
      setCode("");
      setError(null);
    }
  }

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !saving) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, saving, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="presentation">
      <button
        type="button"
        aria-label="Close dialog"
        className="absolute inset-0 bg-black/40"
        disabled={saving}
        onClick={onClose}
      />
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-950"
        onSubmit={(event) => {
          event.preventDefault();
          void (async () => {
            const message = await onSave(code);
            if (message) setError(message);
            else {
              setCode("");
              setError(null);
            }
          })();
        }}
      >
        <h2 id={titleId} className="text-lg font-semibold">
          {currentCode ? "Change your ambassador code" : "Set your ambassador code"}
        </h2>
        <p className="mt-2 text-sm text-zinc-500">
          Participants enter this code when they register. Use 3 to 20 letters or numbers, for example MARIA10.
          {currentCode ? " A new code replaces the current one for later registrations." : ""}
        </p>
        <label className="mt-4 block text-sm font-medium">
          Ambassador code
          <Input
            className="mt-1 uppercase"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            required
            maxLength={20}
            placeholder="MARIA10"
            autoFocus
          />
        </label>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : currentCode ? "Save new code" : "Save code"}
          </Button>
        </div>
      </form>
    </div>
  );
}
