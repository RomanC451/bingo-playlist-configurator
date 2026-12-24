"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import bingoBanner from "../../../public/bannner.png";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessageFromBody } from "@/lib/api-errors";
import {
  AMBASSADOR_ACTION_LABELS,
  AMBASSADOR_LEVELS,
  ORIGINAL_TASK_TYPES,
  SHARE_TASK_TYPES,
  SOCIAL_ACTION_TYPES,
  isValidAmbassadorCode,
  normalizeAmbassadorCode,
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
  level: { name: string; minPoints: number; rewards: readonly string[] } | null;
  nextLevel: { name: string; minPoints: number; rewards: readonly string[] } | null;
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

const LEVEL_LABELS: Record<string, string> = {
  Susținător: "Supporter",
  Promotor: "Promoter",
  Ambasador: "Ambassador",
};

const TASK_STATE_LABEL: Record<StarterTaskState, string> = {
  todo: "To do",
  waiting: "Waiting",
  done: "Done",
  rejected: "Try again",
};

const LEVEL_STOPS = [...AMBASSADOR_LEVELS].sort((a, b) => a.minPoints - b.minPoints);

export function AmbassadorDashboard() {
  const router = useRouter();
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [freshActionId, setFreshActionId] = useState<string | null>(null);
  const [gettingStartedOpen, setGettingStartedOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [codeDialogOpen, setCodeDialogOpen] = useState(false);
  const [activityDialogOpen, setActivityDialogOpen] = useState(false);
  const [activityType, setActivityType] = useState<SocialActionType>("SHARE_POST");
  const [proofPreview, setProofPreview] = useState<{ src: string; label: string } | null>(null);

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

  function openActivity(type: SocialActionType) {
    setActivityType(type);
    setActivityDialogOpen(true);
  }

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  if (!dashboard) {
    return <p className="text-sm text-[#5c564c]">{error ?? "Loading your score…"}</p>;
  }

  const { ambassador } = dashboard;
  const shareState = socialTaskState(dashboard.actions, SHARE_TASK_TYPES);
  const originalState = socialTaskState(dashboard.actions, ORIGINAL_TASK_TYPES);
  const approved = ambassador.status === "APPROVED";
  const currentLevelName = dashboard.level ? levelLabel(dashboard.level.name) : null;
  const nextLevelName = dashboard.nextLevel ? levelLabel(dashboard.nextLevel.name) : null;
  const tasksDone = [Boolean(ambassador.code), shareState === "done", originalState === "done"].filter(Boolean).length;
  const gettingStartedComplete = tasksDone === 3;
  const showGettingStarted = !gettingStartedComplete || gettingStartedOpen;

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-[28px] border border-[#e4d3b4] bg-[linear-gradient(180deg,#fff4c8_0%,#fffaf1_58%)] shadow-[0_18px_40px_rgba(28,25,20,0.08)]">
        <div className="px-4 pt-3">
          <Image
            src={bingoBanner}
            alt="Bingo Muzical event banner"
            className="mx-auto h-12 w-auto max-w-full object-contain sm:h-20"
            priority
          />
        </div>
        <div className="flex items-start justify-between gap-4 px-5 py-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#d4146a]">Ambassador desk</p>
            <h1 className="mt-1 text-xl font-semibold tracking-tight sm:text-3xl">Hello, {ambassador.name}</h1>
          </div>
          <Button type="button" variant="outline" className="min-h-11 shrink-0 whitespace-nowrap bg-[#fffaf1] text-[#1c1914]" onClick={() => void signOut()}>
            Sign out
          </Button>
        </div>
      </div>

      {ambassador.status === "PENDING" && (
        <p className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm">
          Your signup is waiting for the organizing team to confirm it. After that you can create your code, share a post or story, and create an original post or story.
        </p>
      )}
      {ambassador.status === "REJECTED" && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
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
        <section aria-labelledby="getting-started" className="rounded-[24px] border border-[#e4d3b4] bg-[#fffaf1] px-4 py-2">
          <div className="flex items-center justify-between gap-3">
            <h2 id="getting-started" className="text-sm font-semibold">Getting started</h2>
            {gettingStartedComplete ? (
              <button
                type="button"
                className="min-h-11 text-sm font-medium text-[#3f3a33]"
                onClick={() => setGettingStartedOpen((open) => !open)}
              >
                {gettingStartedOpen ? "Hide" : "3 of 3 done"}
              </button>
            ) : (
              <p className="text-sm text-[#3f3a33]">{tasksDone} of 3 done</p>
            )}
          </div>
          {showGettingStarted && (
          <ol className="mt-1 divide-y divide-black/5">
            <TaskRow
              title="Create your ambassador code"
              state={ambassador.code ? "done" : "todo"}
              detail={ambassador.code ? "Your code is ready to share." : "Participants use this code when they register."}
              onActivate={ambassador.code ? undefined : () => setCodeDialogOpen(true)}
              action={
                ambassador.code ? null : (
                  <Button type="button" size="sm" className="min-h-11 !bg-[#d4146a] !text-white hover:!bg-[#b01058]" onClick={() => setCodeDialogOpen(true)}>
                    Set code
                  </Button>
                )
              }
            />
            <TaskRow
              title="Share a post or story"
              state={ambassador.code ? shareState : "locked"}
              detail={
                ambassador.code
                  ? "Share an official post or story, then send a screenshot."
                  : "Set your code first. Then you can log a share."
              }
              onActivate={
                ambassador.code && (shareState === "todo" || shareState === "rejected")
                  ? () => openActivity("SHARE_POST")
                  : undefined
              }
              action={
                ambassador.code && (shareState === "todo" || shareState === "rejected") ? (
                  <Button type="button" size="sm" variant="outline" className="min-h-11 bg-[#fffaf1] text-[#1c1914]" onClick={() => openActivity("SHARE_POST")}>
                    Add a share
                  </Button>
                ) : null
              }
            />
            <TaskRow
              title="Create an original post or story"
              state={ambassador.code ? originalState : "locked"}
              detail={
                ambassador.code
                  ? "Post something original about the event and mention the organizer."
                  : "Set your code first. Then you can log an original post."
              }
              onActivate={
                ambassador.code && (originalState === "todo" || originalState === "rejected")
                  ? () => openActivity("OWN_POST")
                  : undefined
              }
              action={
                ambassador.code && (originalState === "todo" || originalState === "rejected") ? (
                  <Button type="button" size="sm" variant="outline" className="min-h-11 bg-[#fffaf1] text-[#1c1914]" onClick={() => openActivity("OWN_POST")}>
                    Add an original post
                  </Button>
                ) : null
              }
            />
          </ol>
          )}
        </section>
      )}

      {approved && (
        <section className="overflow-hidden rounded-[28px] border-2 border-[#ff4fa3] bg-[#141414] text-white shadow-[0_22px_50px_rgba(20,20,20,0.28)]">
          <div className="h-1.5 bg-[linear-gradient(90deg,#ff4fa3,#ffe14a,#2ec4f0)]" />
          <div className="grid gap-4 p-4 sm:grid-cols-[1.2fr_0.8fr] sm:items-end sm:p-5">
            <div>
              <p className="text-sm font-medium text-[#ffe14a]">Current score</p>
              <p className="mt-1 text-4xl font-semibold tracking-tight sm:text-6xl">{dashboard.points} points</p>
              {dashboard.pendingPoints > 0 && (
                <p className="mt-2 text-sm text-white/85">{dashboard.pendingPoints} points waiting for review</p>
              )}
              <p className="mt-2 text-sm text-white/90">
                {currentLevelName ? `You are ${levelArticle(currentLevelName)} ${currentLevelName}.` : "No reward level yet."}
                {nextLevelName && dashboard.nextLevel
                  ? ` ${dashboard.nextLevel.minPoints - dashboard.points} points to ${nextLevelName}.`
                  : " Top level reached."}
              </p>
            </div>
            <div className="rounded-2xl bg-white/10 px-4 py-3">
              <p className="text-xs uppercase tracking-[0.18em] text-[#7ee0ff]">Your code</p>
              {ambassador.code ? (
                <div className="mt-2">
                  <p className="break-all font-mono text-xl font-semibold tracking-[0.08em] sm:text-2xl sm:tracking-[0.12em]">{ambassador.code}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      className="min-h-11 min-w-24 !bg-[#d4146a] !text-white hover:!bg-[#b01058]"
                      onClick={() => {
                        void (async () => {
                          try {
                            await navigator.clipboard.writeText(ambassador.code ?? "");
                            setCopied(true);
                          } catch {
                            setError("Could not copy the code.");
                          }
                        })();
                      }}
                    >
                      {copied ? "Copied" : "Copy"}
                    </Button>
                    <Button type="button" variant="secondary" className="min-h-11 bg-[#f3ead8] text-[#1c1914]" onClick={() => setCodeDialogOpen(true)}>
                      Change code
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-sm text-white/85">Your code will show here after you set it.</p>
              )}
            </div>
          </div>
          <div className="border-t border-white/10 px-4 py-3 sm:px-5">
            <ol className="grid grid-cols-3 gap-2">
              {LEVEL_STOPS.map((level, index) => {
                const from = index === 0 ? 0 : LEVEL_STOPS[index - 1].minPoints;
                const fill = segmentFill(dashboard.points, from, level.minPoints);
                const reached = dashboard.points >= level.minPoints;
                return (
                  <li key={level.id} className={`rounded-2xl px-2 py-2 text-center text-xs sm:px-3 sm:text-sm ${reached ? "bg-[#ffe14a] text-[#141414]" : "bg-white/10 text-white"}`}>
                    <div className="mb-1 h-1.5 overflow-hidden rounded-full bg-black/20">
                      <div className="h-full rounded-full bg-[#ff4fa3]" style={{ width: `${fill}%` }} />
                    </div>
                    <p className="font-semibold">{levelLabel(level.name)}</p>
                    <p className={reached ? "text-[#141414]/80" : "text-white/80"}>{level.minPoints} points</p>
                  </li>
                );
              })}
            </ol>
            <div className="mt-3 rounded-2xl bg-white/10 px-3 py-2">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#7ee0ff]">
                {dashboard.nextLevel ? `Next reward: ${nextLevelName}` : "Rewards unlocked"}
              </p>
              <p className="mt-1 text-sm text-white/90">
                {(dashboard.nextLevel?.rewards ?? dashboard.level?.rewards ?? LEVEL_STOPS[0].rewards).join(" · ")}
              </p>
            </div>
          </div>
        </section>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      {approved && (
        <section aria-labelledby="activity-history">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 id="activity-history" className="text-lg font-semibold tracking-tight">Activity history</h2>
            <Button
              type="button"
              className="min-h-11 w-full !bg-[#d4146a] text-base !text-white hover:!bg-[#b01058] sm:w-auto sm:px-6"
              onClick={() => {
                if (!ambassador.code) {
                  setCodeDialogOpen(true);
                  return;
                }
                openActivity("SHARE_POST");
              }}
            >
              Add an activity
            </Button>
          </div>
          {dashboard.actions.length === 0 ? (
            <p className="mt-2 text-sm text-[#3f3a33]">
              {ambassador.code
                ? "Nothing submitted yet. Use Add an activity to log a share or an original post."
                : "Activity will show up here after you set a code and submit one."}
            </p>
          ) : (
            <ol className="mt-3 space-y-3">
              {dashboard.actions.map((action) => (
                <li key={action.id} className="flex gap-3 rounded-[22px] border border-[#e4d3b4] bg-[#fffaf1] p-3">
                  {action.hasProof ? (
                    <button
                      type="button"
                      className="h-16 w-16 min-h-11 min-w-11 shrink-0 overflow-hidden rounded-2xl border border-black/10 bg-white"
                      onClick={() =>
                        setProofPreview({
                          src: `/api/ambassador/actions/${action.id}/proof`,
                          label: action.label,
                        })
                      }
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/api/ambassador/actions/${action.id}/proof`}
                        alt={`Screenshot of ${action.label}`}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ) : (
                    <div
                      className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-black/10 bg-[#efe4cf] text-[#5c564c]"
                      role="img"
                      aria-label="Participant"
                    >
                      <PersonIcon />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-medium">{action.label}</p>
                      <StatusPill status={action.status} points={action.points || pointsForStoredAction(action.type)} />
                    </div>
                    {action.participantName && <p className="text-sm text-[#3f3a33]">{action.participantName}</p>}
                    {action.note && <p className="mt-1 text-sm text-[#1c1914]">Note: {action.note}</p>}
                    <p className="mt-1 text-sm text-[#3f3a33]">{formatActionDate(action.createdAt)}</p>
                    {action.id === freshActionId && (
                      <p role="status" className="mt-1 text-sm font-medium text-[#145c32]">Submitted for review.</p>
                    )}
                    {action.proofUrl && (
                      <a href={action.proofUrl} className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-[#b01058]" target="_blank" rel="noreferrer">
                        Open post
                      </a>
                    )}
                    {action.status === "REJECTED" && (
                      <div className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">
                        <p>{action.reviewNote || "This activity was not approved."}</p>
                        {wasResubmitted(dashboard.actions, action) ? (
                          <p className="mt-2 font-medium text-[#145c32]">Resubmitted</p>
                        ) : isSocialActionType(action.type) ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="mt-2 min-h-11 bg-[#fffaf1] text-[#1c1914]"
                            onClick={() => openActivity(action.type as SocialActionType)}
                          >
                            Submit again
                          </Button>
                        ) : null}
                      </div>
                    )}
                    {action.status !== "REJECTED" && action.reviewNote && (
                      <p className="mt-1 text-sm text-[#3f3a33]">{action.reviewNote}</p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {activityDialogOpen && (
      <AddActivityDialog
        initialType={activityType}
        saving={saving}
        setSaving={setSaving}
        onClose={() => setActivityDialogOpen(false)}
        onSubmitted={async () => {
          setToast("Activity submitted for review.");
          const response = await fetch("/api/ambassador/me");
          const body = await readJsonResponse<Dashboard & { error?: string }>(response);
          if (response.ok) {
            setDashboard(body);
            setFreshActionId(body.actions[0]?.id ?? null);
            setError(null);
          } else {
            await load();
          }
        }}
      />
      )}

      {codeDialogOpen && (
      <CodeDialog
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
            setToast(ambassador.code ? "Ambassador code updated." : "Ambassador code saved.");
            await load();
            return null;
          } catch {
            return "Could not save the code.";
          } finally {
            setSaving(false);
          }
        }}
      />
      )}

      <ProofDialog preview={proofPreview} onClose={() => setProofPreview(null)} />

      {toast && (
        <p role="status" className="fixed bottom-4 left-1/2 z-40 w-[min(24rem,calc(100%-2rem))] -translate-x-1/2 rounded-2xl border border-[#1f8a4c]/30 bg-[#e7f6ec] px-4 py-3 text-center text-sm text-[#145c32] shadow-lg">
          {toast}
        </p>
      )}
    </div>
  );
}

function levelLabel(name: string) {
  return LEVEL_LABELS[name] ?? name;
}

function levelArticle(name: string) {
  return /^[aeiou]/i.test(name) ? "an" : "a";
}

function wasResubmitted(
  actions: { id: string; type: string; status: string; createdAt: string }[],
  rejected: { id: string; type: string; createdAt: string },
) {
  const rejectedAt = new Date(rejected.createdAt).getTime();
  return actions.some(
    (action) =>
      action.id !== rejected.id &&
      action.type === rejected.type &&
      action.status !== "REJECTED" &&
      new Date(action.createdAt).getTime() > rejectedAt,
  );
}

function segmentFill(points: number, from: number, to: number) {
  if (points <= from) return 0;
  if (points >= to) return 100;
  return Math.round(((points - from) / (to - from)) * 100);
}

function pointsForStoredAction(type: string) {
  if (type in AMBASSADOR_ACTION_LABELS) {
    return pointsForAction(type as keyof typeof AMBASSADOR_ACTION_LABELS);
  }
  return 0;
}

function isSocialActionType(value: string): value is SocialActionType {
  return (SOCIAL_ACTION_TYPES as readonly string[]).includes(value);
}

function TaskRow({
  title,
  state,
  detail,
  action,
  onActivate,
}: {
  title: string;
  state: StarterTaskState | "locked";
  detail: string;
  action?: ReactNode;
  onActivate?: () => void;
}) {
  const label = state === "locked" ? "Locked" : TASK_STATE_LABEL[state];
  const done = state === "done";
  return (
    <li
      className={`flex min-h-11 items-center justify-between gap-2 py-1.5 ${onActivate ? "cursor-pointer" : ""}`}
      onClick={onActivate}
    >
      <div className="flex min-w-0 items-start gap-2">
        <span
          aria-hidden="true"
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] ${
            done ? "bg-[#d4146a] text-white" : "border border-black/20 text-[#5c564c]"
          }`}
        >
          {done ? "✓" : ""}
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium">{title}</p>
          <p className="text-xs leading-snug text-[#3f3a33] sm:text-sm">{detail}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className="text-sm text-[#3f3a33]">{label}</span>
        {action}
      </div>
    </li>
  );
}

function StatusPill({ status, points }: { status: string; points: number }) {
  const label =
    status === "APPROVED" ? `Approved · ${points} points` : status === "PENDING" ? `Waiting · ${points} points` : "Rejected";
  const tone =
    status === "APPROVED"
      ? "bg-[#e7f6ec] text-[#145c32]"
      : status === "PENDING"
        ? "bg-[#fff4d6] text-[#8a5a00]"
        : "bg-red-50 text-red-700";
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>{label}</span>;
}

function formatActionDate(value: string) {
  return new Intl.DateTimeFormat("en", { day: "numeric", month: "short" }).format(new Date(value));
}

function PersonIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="8" r="3.2" />
      <path d="M5.5 19c1.4-3.2 3.6-4.8 6.5-4.8S17.1 15.8 18.5 19" strokeLinecap="round" />
    </svg>
  );
}

function useDialogFocus(open: boolean, panelRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    if (!panel) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    function focusable() {
      const root = panelRef.current;
      if (!root) return [];
      return [...root.querySelectorAll<HTMLElement>("button, input, select, textarea, a[href]")].filter(
        (element) => !element.hasAttribute("disabled") && element.tabIndex !== -1,
      );
    }

    const first = focusable()[0];
    first?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Tab") return;
      const items = focusable();
      if (items.length === 0) return;
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    }

    panel.addEventListener("keydown", onKeyDown);
    return () => {
      panel.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus();
    };
  }, [open, panelRef]);
}

function AddActivityDialog({
  initialType,
  saving,
  setSaving,
  onClose,
  onSubmitted,
}: {
  initialType: SocialActionType;
  saving: boolean;
  setSaving: (value: boolean) => void;
  onClose: () => void;
  onSubmitted: () => Promise<void>;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLFormElement>(null);
  const previewUrlRef = useRef<string | null>(null);
  const [type, setType] = useState<SocialActionType>(initialType);
  const [proofUrl, setProofUrl] = useState("");
  const [note, setNote] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [screenshotError, setScreenshotError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useDialogFocus(true, panelRef);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !saving) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [saving, onClose]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  function chooseProof(file: File | null) {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const nextPreview = file ? URL.createObjectURL(file) : null;
    previewUrlRef.current = nextPreview;
    setProof(file);
    setPreviewUrl(nextPreview);
    if (file) setScreenshotError(null);
  }

  async function submitAction(event: React.FormEvent) {
    event.preventDefault();
    if (!proof) {
      setScreenshotError("Choose a screenshot of the action.");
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="presentation">
      <button
        type="button"
        aria-label="Close dialog"
        className="absolute inset-0 bg-black/50"
        disabled={saving}
        onClick={onClose}
      />
      <form
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-[24px] border border-black/10 bg-[#fffaf1] p-5 shadow-xl"
        onSubmit={(event) => void submitAction(event)}
      >
        <h2 id={titleId} className="text-lg font-semibold">Add an activity</h2>
        <p className="mt-2 text-sm text-[#3f3a33]">
          Shares must be public. Your own posts must describe the event correctly and mention the organizer.
        </p>
        <label className="mt-4 block text-sm font-medium">
          Activity <span className="font-normal text-[#3f3a33]">(required)</span>
          <select
            value={type}
            onChange={(event) => setType(event.target.value as SocialActionType)}
            className="mt-1 min-h-11 w-full rounded-xl border border-[#d9cbb6] bg-white px-3 py-2 text-[#1c1914]"
          >
            {SOCIAL_ACTION_TYPES.map((actionType) => (
              <option key={actionType} value={actionType}>
                {AMBASSADOR_ACTION_LABELS[actionType]} · {pointsForAction(actionType)} points
              </option>
            ))}
          </select>
        </label>
        <div className="mt-4">
          <p className="text-sm font-medium">
            Screenshot <span className="font-normal text-[#3f3a33]">(required)</span>
          </p>
          <label className={`mt-1 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed bg-white px-4 py-5 text-center focus-within:ring-2 focus-within:ring-[#d4146a] ${screenshotError ? "border-red-500" : "border-[#d4146a]/50"}`}>
            <span className="text-sm font-medium text-[#d4146a]">Choose a screenshot</span>
            <span className="mt-1 text-sm text-[#3f3a33]">JPEG, PNG, WebP, or GIF</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              aria-label="Screenshot"
              className="sr-only"
              onChange={(event) => chooseProof(event.target.files?.[0] ?? null)}
            />
          </label>
          {previewUrl && (
            <div className="mt-3 overflow-hidden rounded-2xl border border-black/10 bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewUrl} alt="Selected screenshot preview" className="max-h-40 w-full object-contain" />
              <p className="truncate px-3 py-2 text-sm text-[#3f3a33]">{proof?.name}</p>
            </div>
          )}
          {screenshotError && <p className="mt-2 text-sm text-red-600">{screenshotError}</p>}
        </div>
        <label className="mt-4 block text-sm font-medium">
          Link to the post <span className="font-normal text-[#3f3a33]">(optional)</span>
          <Input className="mt-1 min-h-11 bg-white text-[#1c1914]" value={proofUrl} onChange={(event) => setProofUrl(event.target.value)} placeholder="https://" />
        </label>
        <label className="mt-4 block text-sm font-medium">
          Note <span className="font-normal text-[#3f3a33]">(optional)</span>
          <Input className="mt-1 min-h-11 bg-white text-[#1c1914]" value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} />
        </label>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <Button type="button" variant="outline" className="min-h-11 bg-[#fffaf1] text-[#1c1914]" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving} className="min-h-11 !bg-[#d4146a] !text-white hover:!bg-[#b01058]">
            {saving ? "Saving…" : "Submit for review"}
          </Button>
        </div>
      </form>
    </div>
  );
}

function CodeDialog({
  saving,
  currentCode,
  onClose,
  onSave,
}: {
  saving: boolean;
  currentCode: string | null;
  onClose: () => void;
  onSave: (code: string) => Promise<string | null>;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLFormElement>(null);
  const [code, setCode] = useState(currentCode ?? "");
  const [error, setError] = useState<string | null>(null);

  useDialogFocus(true, panelRef);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !saving) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [saving, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="presentation">
      <button
        type="button"
        aria-label="Close dialog"
        className="absolute inset-0 bg-black/50"
        disabled={saving}
        onClick={onClose}
      />
      <form
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-full max-w-md rounded-[24px] border border-black/10 bg-[#fffaf1] p-5 shadow-xl"
        onSubmit={(event) => {
          event.preventDefault();
          void (async () => {
            const normalized = normalizeAmbassadorCode(code);
            if (!isValidAmbassadorCode(normalized)) {
              setError("Use 3 to 20 letters or numbers.");
              return;
            }
            const message = await onSave(normalized);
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
        <p className="mt-2 text-sm text-[#3f3a33]">
          Participants enter this code when they register. Use 3 to 20 letters or numbers.
          {currentCode ? " A new code replaces the current one for later registrations." : ""}
        </p>
        <label className="mt-4 block text-sm font-medium">
          Ambassador code <span className="font-normal text-[#3f3a33]">(required)</span>
          <Input
            className="mt-1 min-h-11 bg-white uppercase text-[#1c1914]"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            required
            maxLength={20}
            placeholder="YOURCODE"
          />
        </label>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <Button type="button" variant="outline" className="min-h-11 bg-[#fffaf1] text-[#1c1914]" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving} className="min-h-11 !bg-[#d4146a] !text-white hover:!bg-[#b01058]">
            {saving ? "Saving…" : currentCode ? "Save new code" : "Save code"}
          </Button>
        </div>
      </form>
    </div>
  );
}

function ProofDialog({
  preview,
  onClose,
}: {
  preview: { src: string; label: string } | null;
  onClose: () => void;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  useDialogFocus(Boolean(preview), panelRef);

  useEffect(() => {
    if (!preview) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [preview, onClose]);

  if (!preview) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="presentation">
      <button type="button" aria-label="Close dialog" className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[24px] bg-[#fffaf1] p-4 shadow-xl"
      >
        <h2 id={titleId} className="text-base font-semibold">{preview.label}</h2>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={preview.src} alt={`Screenshot of ${preview.label}`} className="mt-3 max-h-[70vh] w-full rounded-2xl object-contain" />
        <div className="mt-3 flex justify-end">
          <Button type="button" variant="outline" className="min-h-11 bg-[#fffaf1] text-[#1c1914]" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
