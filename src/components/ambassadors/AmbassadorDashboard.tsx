"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import bingoBanner from "../../../public/bannner.png";
import { useAmbassadorLanguage } from "@/components/ambassadors/AmbassadorLanguage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessageFromBody } from "@/lib/api-errors";
import {
  ambassadorActionLabel,
  ambassadorLevelName,
  ambassadorReward,
  formatAmbassadorPoints,
  starterTaskLabel,
  translateAmbassadorError,
  type AmbassadorCopy,
  type AmbassadorLang,
} from "@/lib/ambassadors/copy";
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

const LEVEL_STOPS = [...AMBASSADOR_LEVELS].sort((a, b) => a.minPoints - b.minPoints);

export function AmbassadorDashboard() {
  const router = useRouter();
  const { lang, copy } = useAmbassadorLanguage();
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
    return <p className="text-sm text-[#5c564c]">{error ? translateAmbassadorError(error, lang) : copy.loading}</p>;
  }

  const { ambassador } = dashboard;
  const shareState = socialTaskState(dashboard.actions, SHARE_TASK_TYPES);
  const originalState = socialTaskState(dashboard.actions, ORIGINAL_TASK_TYPES);
  const approved = ambassador.status === "APPROVED";
  const currentLevelName = dashboard.level ? ambassadorLevelName(dashboard.level.name, lang) : null;
  const nextLevelName = dashboard.nextLevel ? ambassadorLevelName(dashboard.nextLevel.name, lang) : null;
  const tasksDone = [Boolean(ambassador.code), shareState === "done", originalState === "done"].filter(Boolean).length;
  const gettingStartedComplete = tasksDone === 3;
  const showGettingStarted = !gettingStartedComplete || gettingStartedOpen;
  const rewardItems = dashboard.nextLevel?.rewards ?? dashboard.level?.rewards ?? LEVEL_STOPS[0].rewards;

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-[28px] border border-[#e4d3b4] bg-[linear-gradient(180deg,#fff4c8_0%,#fffaf1_58%)] shadow-[0_18px_40px_rgba(28,25,20,0.08)]">
        <div className="px-4 pt-3">
          <Image
            src={bingoBanner}
            alt={copy.bannerAlt}
            className="mx-auto h-12 w-auto max-w-full object-contain sm:h-20"
            priority
          />
        </div>
        <div className="flex items-start justify-between gap-4 px-5 py-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#d4146a]">{copy.desk}</p>
            <h1 className="mt-1 text-xl font-semibold tracking-tight sm:text-3xl">{copy.hello(ambassador.name)}</h1>
          </div>
          <Button type="button" variant="outline" className="min-h-11 shrink-0 whitespace-nowrap bg-[#fffaf1] text-[#1c1914]" onClick={() => void signOut()}>
            {copy.signOut}
          </Button>
        </div>
      </div>

      {ambassador.status === "PENDING" && (
        <p className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm">{copy.pendingSignup}</p>
      )}
      {ambassador.status === "REJECTED" && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <p>
            {copy.rejectedSignup}
            {ambassador.reviewNote ? ` ${ambassador.reviewNote}` : ""}
          </p>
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
            {copy.requestAgain}
          </Button>
        </div>
      )}

      {approved && (
        <section aria-labelledby="getting-started" className="rounded-[24px] border border-[#e4d3b4] bg-[#fffaf1] px-4 py-2">
          <div className="flex items-center justify-between gap-3">
            <h2 id="getting-started" className="text-sm font-semibold">{copy.gettingStarted}</h2>
            {gettingStartedComplete ? (
              <button
                type="button"
                className="min-h-11 text-sm font-medium text-[#3f3a33]"
                onClick={() => setGettingStartedOpen((open) => !open)}
              >
                {gettingStartedOpen ? copy.hide : copy.tasksDone(3)}
              </button>
            ) : (
              <p className="text-sm text-[#3f3a33]">{copy.tasksDone(tasksDone)}</p>
            )}
          </div>
          {showGettingStarted && (
          <ol className="mt-1 divide-y divide-black/5">
            <TaskRow
              title={copy.createCode}
              state={ambassador.code ? "done" : "todo"}
              detail={ambassador.code ? copy.codeReady : copy.codeNeeded}
              lang={lang}
              onActivate={ambassador.code ? undefined : () => setCodeDialogOpen(true)}
              action={
                ambassador.code ? null : (
                  <Button type="button" size="sm" className="min-h-11 !bg-[#d4146a] !text-white hover:!bg-[#b01058]" onClick={() => setCodeDialogOpen(true)}>
                    {copy.setCode}
                  </Button>
                )
              }
            />
            <TaskRow
              title={copy.shareTask}
              state={ambassador.code ? shareState : "locked"}
              detail={ambassador.code ? copy.shareDetail : copy.shareLocked}
              lang={lang}
              onActivate={
                ambassador.code && (shareState === "todo" || shareState === "rejected")
                  ? () => openActivity("SHARE_POST")
                  : undefined
              }
              action={
                ambassador.code && (shareState === "todo" || shareState === "rejected") ? (
                  <Button type="button" size="sm" variant="outline" className="min-h-11 bg-[#fffaf1] text-[#1c1914]" onClick={() => openActivity("SHARE_POST")}>
                    {copy.addShare}
                  </Button>
                ) : null
              }
            />
            <TaskRow
              title={copy.originalTask}
              state={ambassador.code ? originalState : "locked"}
              detail={ambassador.code ? copy.originalDetail : copy.originalLocked}
              lang={lang}
              onActivate={
                ambassador.code && (originalState === "todo" || originalState === "rejected")
                  ? () => openActivity("OWN_POST")
                  : undefined
              }
              action={
                ambassador.code && (originalState === "todo" || originalState === "rejected") ? (
                  <Button type="button" size="sm" variant="outline" className="min-h-11 bg-[#fffaf1] text-[#1c1914]" onClick={() => openActivity("OWN_POST")}>
                    {copy.addOriginal}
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
              <p className="text-sm font-medium text-[#ffe14a]">{copy.currentScore}</p>
              <p className="mt-1 text-4xl font-semibold tracking-tight sm:text-6xl">{formatAmbassadorPoints(dashboard.points, lang)}</p>
              {dashboard.pendingPoints > 0 && (
                <p className="mt-2 text-sm text-white/85">{copy.waitingReview(formatAmbassadorPoints(dashboard.pendingPoints, lang))}</p>
              )}
              <p className="mt-2 text-sm text-white/90">
                {currentLevelName ? copy.youAre(currentLevelName) : copy.noLevel}
                {nextLevelName && dashboard.nextLevel
                  ? ` ${copy.pointsTo(formatAmbassadorPoints(dashboard.nextLevel.minPoints - dashboard.points, lang), nextLevelName)}`
                  : ` ${copy.topLevel}`}
              </p>
            </div>
            <div className="rounded-2xl bg-white/10 px-4 py-3">
              <p className="text-xs uppercase tracking-[0.18em] text-[#7ee0ff]">{copy.yourCode}</p>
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
                      {copied ? copy.copied : copy.copy}
                    </Button>
                    <Button type="button" variant="secondary" className="min-h-11 bg-[#f3ead8] text-[#1c1914]" onClick={() => setCodeDialogOpen(true)}>
                      {copy.changeCode}
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-sm text-white/85">{copy.codeLater}</p>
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
                    <p className="font-semibold">{ambassadorLevelName(level.name, lang)}</p>
                    <p className={reached ? "text-[#141414]/80" : "text-white/80"}>{formatAmbassadorPoints(level.minPoints, lang)}</p>
                  </li>
                );
              })}
            </ol>
            <div className="mt-3 rounded-2xl bg-white/10 px-3 py-2">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#7ee0ff]">
                {dashboard.nextLevel && nextLevelName ? copy.nextReward(nextLevelName) : copy.rewardsUnlocked}
              </p>
              <p className="mt-1 text-sm text-white/90">
                {rewardItems.map((reward) => ambassadorReward(reward, lang)).join(" · ")}
              </p>
            </div>
          </div>
        </section>
      )}

      {error && <p className="text-sm text-red-600">{translateAmbassadorError(error, lang)}</p>}

      {approved && (
        <section aria-labelledby="activity-history">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 id="activity-history" className="text-lg font-semibold tracking-tight">{copy.history}</h2>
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
              {copy.addActivity}
            </Button>
          </div>
          {dashboard.actions.length === 0 ? (
            <p className="mt-2 text-sm text-[#3f3a33]">
              {ambassador.code ? copy.emptyHistory : copy.emptyHistoryNoCode}
            </p>
          ) : (
            <ol className="mt-3 space-y-3">
              {dashboard.actions.map((action) => {
                const label = ambassadorActionLabel(action.type, lang, action.label);
                return (
                <li key={action.id} className="flex gap-3 rounded-[22px] border border-[#e4d3b4] bg-[#fffaf1] p-3">
                  {action.hasProof ? (
                    <button
                      type="button"
                      className="h-16 w-16 min-h-11 min-w-11 shrink-0 overflow-hidden rounded-2xl border border-black/10 bg-white"
                      onClick={() =>
                        setProofPreview({
                          src: `/api/ambassador/actions/${action.id}/proof`,
                          label,
                        })
                      }
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/api/ambassador/actions/${action.id}/proof`}
                        alt={copy.screenshotOf(label)}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ) : (
                    <div
                      className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-black/10 bg-[#efe4cf] text-[#5c564c]"
                      role="img"
                      aria-label={copy.participant}
                    >
                      <PersonIcon />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-medium">{label}</p>
                      <StatusPill status={action.status} points={action.points || pointsForStoredAction(action.type)} copy={copy} lang={lang} />
                    </div>
                    {action.participantName && <p className="text-sm text-[#3f3a33]">{action.participantName}</p>}
                    {action.note && <p className="mt-1 text-sm text-[#1c1914]">{copy.note} {action.note}</p>}
                    <p className="mt-1 text-sm text-[#3f3a33]">{formatActionDate(action.createdAt, lang)}</p>
                    {action.id === freshActionId && (
                      <p role="status" className="mt-1 text-sm font-medium text-[#145c32]">{copy.submitted}</p>
                    )}
                    {action.proofUrl && (
                      <a href={action.proofUrl} className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-[#b01058]" target="_blank" rel="noreferrer">
                        {copy.openPost}
                      </a>
                    )}
                    {action.status === "REJECTED" && (
                      <div className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">
                        <p>{action.reviewNote || copy.notApproved}</p>
                        {wasResubmitted(dashboard.actions, action) ? (
                          <p className="mt-2 font-medium text-[#145c32]">{copy.resubmitted}</p>
                        ) : isSocialActionType(action.type) ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="mt-2 min-h-11 bg-[#fffaf1] text-[#1c1914]"
                            onClick={() => openActivity(action.type as SocialActionType)}
                          >
                            {copy.submitAgain}
                          </Button>
                        ) : null}
                      </div>
                    )}
                    {action.status !== "REJECTED" && action.reviewNote && (
                      <p className="mt-1 text-sm text-[#3f3a33]">{action.reviewNote}</p>
                    )}
                  </div>
                </li>
                );
              })}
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
          setToast(copy.activitySubmitted);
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
              return translateAmbassadorError(errorMessageFromBody(body, copy.saveCodeFailed), lang);
            }
            setCodeDialogOpen(false);
            setToast(ambassador.code ? copy.codeUpdated : copy.codeSaved);
            await load();
            return null;
          } catch {
            return copy.saveCodeFailed;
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
  lang,
  action,
  onActivate,
}: {
  title: string;
  state: StarterTaskState | "locked";
  detail: string;
  lang: AmbassadorLang;
  action?: ReactNode;
  onActivate?: () => void;
}) {
  const label = starterTaskLabel(state, lang);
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

function StatusPill({
  status,
  points,
  copy,
  lang,
}: {
  status: string;
  points: number;
  copy: AmbassadorCopy;
  lang: AmbassadorLang;
}) {
  const label =
    status === "APPROVED"
      ? `${copy.approved} · ${formatAmbassadorPoints(points, lang)}`
      : status === "PENDING"
        ? `${copy.waiting} · ${formatAmbassadorPoints(points, lang)}`
        : copy.rejected;
  const tone =
    status === "APPROVED"
      ? "bg-[#e7f6ec] text-[#145c32]"
      : status === "PENDING"
        ? "bg-[#fff4d6] text-[#8a5a00]"
        : "bg-red-50 text-red-700";
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>{label}</span>;
}

function formatActionDate(value: string, lang: AmbassadorLang) {
  return new Intl.DateTimeFormat(lang === "ro" ? "ro" : "en", { day: "numeric", month: "short" }).format(new Date(value));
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
  const { lang, copy } = useAmbassadorLanguage();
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
      setScreenshotError(copy.chooseScreenshotError);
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
        setError(translateAmbassadorError(errorMessageFromBody(body, copy.saveActionFailed), lang));
        return;
      }
      onClose();
      await onSubmitted();
    } catch {
      setError(copy.saveActionFailed);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="presentation">
      <button
        type="button"
        aria-label={copy.closeDialog}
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
        <h2 id={titleId} className="text-lg font-semibold">{copy.addActivity}</h2>
        <p className="mt-2 text-sm text-[#3f3a33]">{copy.activityHelp}</p>
        <label className="mt-4 block text-sm font-medium">
          {copy.activity} <span className="font-normal text-[#3f3a33]">{copy.required}</span>
          <select
            value={type}
            onChange={(event) => setType(event.target.value as SocialActionType)}
            className="mt-1 min-h-11 w-full rounded-xl border border-[#d9cbb6] bg-white px-3 py-2 text-[#1c1914]"
          >
            {SOCIAL_ACTION_TYPES.map((actionType) => (
              <option key={actionType} value={actionType}>
                {ambassadorActionLabel(actionType, lang, AMBASSADOR_ACTION_LABELS[actionType])} · {formatAmbassadorPoints(pointsForAction(actionType), lang)}
              </option>
            ))}
          </select>
        </label>
        <div className="mt-4">
          <p className="text-sm font-medium">
            {copy.screenshot} <span className="font-normal text-[#3f3a33]">{copy.required}</span>
          </p>
          <label className={`mt-1 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed bg-white px-4 py-5 text-center focus-within:ring-2 focus-within:ring-[#d4146a] ${screenshotError ? "border-red-500" : "border-[#d4146a]/50"}`}>
            <span className="text-sm font-medium text-[#d4146a]">{copy.chooseScreenshot}</span>
            <span className="mt-1 text-sm text-[#3f3a33]">{copy.screenshotTypes}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              aria-label={copy.screenshot}
              className="sr-only"
              onChange={(event) => chooseProof(event.target.files?.[0] ?? null)}
            />
          </label>
          {previewUrl && (
            <div className="mt-3 overflow-hidden rounded-2xl border border-black/10 bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewUrl} alt={copy.screenshotPreview} className="max-h-40 w-full object-contain" />
              <p className="truncate px-3 py-2 text-sm text-[#3f3a33]">{proof?.name}</p>
            </div>
          )}
          {screenshotError && <p className="mt-2 text-sm text-red-600">{screenshotError}</p>}
        </div>
        <label className="mt-4 block text-sm font-medium">
          {copy.postLink} <span className="font-normal text-[#3f3a33]">{copy.optional}</span>
          <Input className="mt-1 min-h-11 bg-white text-[#1c1914]" value={proofUrl} onChange={(event) => setProofUrl(event.target.value)} placeholder="https://" />
        </label>
        <label className="mt-4 block text-sm font-medium">
          {copy.noteField} <span className="font-normal text-[#3f3a33]">{copy.optional}</span>
          <Input className="mt-1 min-h-11 bg-white text-[#1c1914]" value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} />
        </label>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <Button type="button" variant="outline" className="min-h-11 bg-[#fffaf1] text-[#1c1914]" disabled={saving} onClick={onClose}>
            {copy.cancel}
          </Button>
          <Button type="submit" disabled={saving} className="min-h-11 !bg-[#d4146a] !text-white hover:!bg-[#b01058]">
            {saving ? copy.saving : copy.submitReview}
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
  const { copy } = useAmbassadorLanguage();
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
        aria-label={copy.closeDialog}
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
              setError(copy.invalidCode);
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
          {currentCode ? copy.changeCodeTitle : copy.setCodeTitle}
        </h2>
        <p className="mt-2 text-sm text-[#3f3a33]">
          {copy.codeHelp}
          {currentCode ? ` ${copy.codeReplace}` : ""}
        </p>
        <label className="mt-4 block text-sm font-medium">
          {copy.ambassadorCode} <span className="font-normal text-[#3f3a33]">{copy.required}</span>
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
            {copy.cancel}
          </Button>
          <Button type="submit" disabled={saving} className="min-h-11 !bg-[#d4146a] !text-white hover:!bg-[#b01058]">
            {saving ? copy.saving : currentCode ? copy.saveNewCode : copy.saveCode}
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
  const { copy } = useAmbassadorLanguage();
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
      <button type="button" aria-label={copy.closeDialog} className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[24px] bg-[#fffaf1] p-4 shadow-xl"
      >
        <h2 id={titleId} className="text-base font-semibold">{preview.label}</h2>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={preview.src} alt={copy.screenshotOf(preview.label)} className="mt-3 max-h-[70vh] w-full rounded-2xl object-contain" />
        <div className="mt-3 flex justify-end">
          <Button type="button" variant="outline" className="min-h-11 bg-[#fffaf1] text-[#1c1914]" onClick={onClose}>
            {copy.close}
          </Button>
        </div>
      </div>
    </div>
  );
}
