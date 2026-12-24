"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessageFromBody } from "@/lib/api-errors";
import {
  AMBASSADOR_ACTION_LABELS,
  ORIGINAL_TASK_TYPES,
  SHARE_TASK_TYPES,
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
  editions: { id: string; number: number; name: string }[];
  edition: { id: string; number: number; name: string } | null;
  currentEditionId: string | null;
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
  waiting: "Waiting for review",
  done: "Done",
  rejected: "Needs another try",
};

export function AmbassadorDashboard() {
  const router = useRouter();
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [saving, setSaving] = useState(false);
  const [editionId, setEditionId] = useState("");

  async function load(nextEditionId = editionId) {
    const query = nextEditionId ? `?editionId=${encodeURIComponent(nextEditionId)}` : "";
    const response = await fetch(`/api/ambassador/me${query}`);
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
    setEditionId(body.edition?.id ?? "");
    setError(null);
  }

  useEffect(() => {
    void (async () => {
      await load();
    })();
    // The dashboard is loaded once when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveCode(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/ambassador/code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const body = await readJsonResponse<{ error?: string }>(response);
      if (!response.ok) {
        setError(errorMessageFromBody(body, "Could not save the code."));
        return;
      }
      await load();
    } catch {
      setError("Could not save the code.");
    } finally {
      setSaving(false);
    }
  }

  async function signOut() {
    await fetch("/api/ambassador/logout", { method: "POST" });
    router.push("/ambassador/login");
    router.refresh();
  }

  if (!dashboard) {
    return <p className="text-sm text-zinc-500">{error ?? "Loading your score…"}</p>;
  }

  const { ambassador } = dashboard;
  const currentEdition = dashboard.edition?.id === dashboard.currentEditionId;
  const shareState = socialTaskState(dashboard.actions, SHARE_TASK_TYPES);
  const originalState = socialTaskState(dashboard.actions, ORIGINAL_TASK_TYPES);
  const tasksOpen = ambassador.status === "APPROVED";

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Hello, {ambassador.name}</h1>
          <p className="mt-1 text-sm text-zinc-500">
            {dashboard.edition
              ? `Edition ${dashboard.edition.number} · ${dashboard.edition.name}`
              : "No edition is open yet."}
          </p>
        </div>
        <Button type="button" variant="outline" className="shrink-0 whitespace-nowrap" onClick={() => void signOut()}>
          Sign out
        </Button>
      </div>

      {dashboard.editions.length > 1 && (
        <label className="block max-w-sm text-sm font-medium">
          Edition
          <select
            value={editionId}
            onChange={(event) => {
              const next = event.target.value;
              setEditionId(next);
              void load(next);
            }}
            className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
          >
            {dashboard.editions.map((edition) => (
              <option key={edition.id} value={edition.id}>
                Edition {edition.number} · {edition.name}
              </option>
            ))}
          </select>
        </label>
      )}

      {ambassador.status === "PENDING" && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm dark:border-amber-900 dark:bg-amber-950/30">
          Your signup is waiting for the organizing team to confirm it. After that you can create your code, share a post or story, and create an original post or story.
        </p>
      )}
      {ambassador.status === "REJECTED" && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30">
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

      {ambassador.status === "APPROVED" && ambassador.code && (
        <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
          <p className="text-sm text-zinc-500">Your code</p>
          <p className="mt-1 text-2xl font-semibold tracking-wide">{ambassador.code}</p>
          <p className="mt-4 text-3xl font-semibold">{dashboard.points} points</p>
          {dashboard.pendingPoints > 0 && (
            <p className="mt-1 text-sm text-zinc-500">{dashboard.pendingPoints} points waiting for review</p>
          )}
          <p className="mt-3 text-sm">
            {dashboard.level ? `Level: ${dashboard.level.name}` : "No reward level yet"}
            {dashboard.nextLevel
              ? ` · ${dashboard.nextLevel.minPoints - dashboard.points} points to ${dashboard.nextLevel.name}`
              : ""}
          </p>
          {dashboard.level && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-zinc-600 dark:text-zinc-300">
              {dashboard.level.rewards.map((reward) => (
                <li key={reward}>{reward}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      {tasksOpen && (
        <section className="space-y-4">
          <div>
            <h2 className="font-medium">New account tasks</h2>
            <p className="mt-1 text-sm text-zinc-500">
              Start with your code, then share an official post or story, and create an original post or story.
            </p>
          </div>

          <article className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-medium">Create your ambassador code</h3>
                <p className="mt-1 text-sm text-zinc-500">
                  Participants use this code when they register. Example: MARIA10.
                </p>
              </div>
              <p className="text-sm text-zinc-500">{ambassador.code ? "Done" : "To do"}</p>
            </div>
            {ambassador.code ? (
              <p className="mt-4 text-sm">Participants register with this code.</p>
            ) : (
              <form onSubmit={(event) => void saveCode(event)} className="mt-4 flex flex-col gap-3 sm:flex-row">
                <Input
                  aria-label="Ambassador code"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  required
                  maxLength={20}
                  placeholder="MARIA10"
                />
                <Button type="submit" disabled={saving}>Save code</Button>
              </form>
            )}
          </article>

          <SocialTask
            title="Share a post or story"
            description="Share an official post or repost an official story. It must be public."
            state={shareState}
            types={SHARE_TASK_TYPES}
            choiceLabel="What did you share?"
            screenshotLabel="Screenshot of the share"
            locked={!ambassador.code}
            lockedReason="Create your ambassador code first."
            canSubmit={currentEdition && Boolean(dashboard.edition)}
            saving={saving}
            setSaving={setSaving}
            setError={setError}
            onSubmitted={load}
          />

          <SocialTask
            title="Create an original post or story"
            description="Your own post or story must describe the event correctly and mention the organizer."
            state={originalState}
            types={ORIGINAL_TASK_TYPES}
            choiceLabel="What did you create?"
            screenshotLabel="Screenshot of the original post"
            locked={!ambassador.code}
            lockedReason="Create your ambassador code first."
            canSubmit={currentEdition && Boolean(dashboard.edition)}
            saving={saving}
            setSaving={setSaving}
            setError={setError}
            onSubmitted={load}
          />

          {!currentEdition && (
            <p className="text-sm text-zinc-500">New tasks are added to the current edition.</p>
          )}
        </section>
      )}

      {tasksOpen && ambassador.code && (
        <SocialTask
          title="Add a promo video or reel"
          description="A promo video or reel about the event earns 20 points after review."
          state={socialTaskState(dashboard.actions, ["REEL"])}
          types={["REEL"]}
          choiceLabel="Activity"
          screenshotLabel="Screenshot of the reel"
          locked={false}
          canSubmit={currentEdition && Boolean(dashboard.edition)}
          saving={saving}
          setSaving={setSaving}
          setError={setError}
          onSubmitted={load}
        />
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      {ambassador.status === "APPROVED" && ambassador.code && (
        <section>
          <h2 className="font-medium">Your actions</h2>
          {dashboard.actions.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-500">No actions yet.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {dashboard.actions.map((action) => (
                <li key={action.id} className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">{action.label}</p>
                      {action.participantName && <p className="text-sm text-zinc-500">{action.participantName}</p>}
                      <p className="mt-1 text-sm text-zinc-500">
                        {action.status === "APPROVED" ? `${action.points} points` : action.status.toLowerCase()}
                      </p>
                    </div>
                    {action.hasProof && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`/api/ambassador/actions/${action.id}/proof`}
                        alt=""
                        className="h-16 w-16 rounded-lg object-cover"
                      />
                    )}
                  </div>
                  {action.proofUrl && (
                    <a href={action.proofUrl} className="mt-2 inline-block text-sm text-emerald-700 dark:text-emerald-400" target="_blank" rel="noreferrer">
                      Open post
                    </a>
                  )}
                  {action.reviewNote && <p className="mt-2 text-sm text-zinc-500">{action.reviewNote}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

function SocialTask({
  title,
  description,
  state,
  types,
  choiceLabel,
  screenshotLabel,
  locked,
  lockedReason,
  canSubmit,
  saving,
  setSaving,
  setError,
  onSubmitted,
}: {
  title: string;
  description: string;
  state: StarterTaskState;
  types: readonly SocialActionType[];
  choiceLabel: string;
  screenshotLabel: string;
  locked: boolean;
  lockedReason?: string;
  canSubmit: boolean;
  saving: boolean;
  setSaving: (value: boolean) => void;
  setError: (value: string | null) => void;
  onSubmitted: () => Promise<void>;
}) {
  const [type, setType] = useState<SocialActionType>(types[0]);
  const [proofUrl, setProofUrl] = useState("");
  const [note, setNote] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const [proofInputKey, setProofInputKey] = useState(0);
  const [addingAnother, setAddingAnother] = useState(false);
  const showForm = !locked && canSubmit && (state === "todo" || state === "rejected" || addingAnother);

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
      setProofUrl("");
      setNote("");
      setProof(null);
      setProofInputKey((value) => value + 1);
      setAddingAnother(false);
      await onSubmitted();
    } catch {
      setError("Could not save the action.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-medium">{title}</h3>
          <p className="mt-1 text-sm text-zinc-500">{description}</p>
        </div>
        <p className="shrink-0 text-sm text-zinc-500">{locked ? "Locked" : TASK_STATE_LABEL[state]}</p>
      </div>

      {locked && <p className="mt-3 text-sm text-zinc-500">{lockedReason}</p>}

      {!locked && !canSubmit && (
        <p className="mt-3 text-sm text-zinc-500">New tasks are added to the current edition.</p>
      )}

      {!locked && canSubmit && !showForm && (
        <Button type="button" variant="outline" className="mt-4" onClick={() => setAddingAnother(true)}>
          Add another
        </Button>
      )}

      {showForm && (
        <form onSubmit={(event) => void submitAction(event)} className="mt-4">
          {types.length > 1 && (
            <label className="block text-sm font-medium">
              {choiceLabel}
              <select
                value={type}
                onChange={(event) => setType(event.target.value as SocialActionType)}
                className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
              >
                {types.map((actionType) => (
                  <option key={actionType} value={actionType}>
                    {AMBASSADOR_ACTION_LABELS[actionType]} · {pointsForAction(actionType)} points
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="mt-4 block text-sm font-medium">
            {screenshotLabel}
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
          <Button type="submit" className="mt-4" disabled={saving}>
            {saving ? "Saving…" : "Submit for review"}
          </Button>
        </form>
      )}
    </article>
  );
}
