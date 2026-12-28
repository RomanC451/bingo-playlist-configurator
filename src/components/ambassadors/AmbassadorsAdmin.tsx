"use client";

import { useEffect, useState } from "react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { PushNotificationsCard } from "@/components/push/PushNotificationsCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessageFromBody } from "@/lib/api-errors";
import { organizerPushCopy } from "@/lib/push/copy";
import { readJsonResponse } from "@/lib/read-json-response";

type Edition = { id: string; number: number; name: string };

type Action = {
  id: string;
  type: string;
  label: string;
  status: string;
  points: number;
  proofUrl: string | null;
  hasProof: boolean;
  participantName: string | null;
  note: string | null;
};

type Ambassador = {
  id: string;
  name: string;
  email: string;
  code: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  points: number;
  level: string | null;
  pendingActions: number;
  actions: Action[];
};

type PendingAction = Action & {
  ambassador: { id: string; name: string; code: string | null };
  edition: Edition;
};

type Payload = {
  editions: Edition[];
  edition: Edition | null;
  ambassadors: Ambassador[];
  pendingActions: PendingAction[];
  participants: { id: string; name: string; credited: boolean }[];
};

export function AmbassadorsAdmin() {
  const { locale } = useLocale();
  const [data, setData] = useState<Payload | null>(null);
  const [editionId, setEditionId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [participantId, setParticipantId] = useState("");
  const [ambassadorId, setAmbassadorId] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetAmbassadorId, setResetAmbassadorId] = useState("");
  const [codeAmbassadorId, setCodeAmbassadorId] = useState("");
  const [nextCode, setNextCode] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load(nextEditionId = editionId) {
    const query = nextEditionId ? `?editionId=${encodeURIComponent(nextEditionId)}` : "";
    const response = await fetch(`/api/ambassadors${query}`);
    const body = await readJsonResponse<Payload & { error?: string }>(response);
    if (!response.ok) {
      setError(errorMessageFromBody(body, "Could not load ambassadors."));
      return;
    }
    setData(body);
    setEditionId(body.edition?.id ?? "");
    setError(null);
  }

  useEffect(() => {
    void (async () => {
      await load("");
    })();
    // Load the latest edition when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function reviewSignup(id: string, status: "APPROVED" | "REJECTED") {
    setBusyId(id);
    try {
      const response = await fetch(`/api/ambassadors/${id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const body = await readJsonResponse<{ error?: string }>(response);
      if (!response.ok) {
        setError(errorMessageFromBody(body, "Could not review the signup."));
        return;
      }
      await load();
    } finally {
      setBusyId(null);
    }
  }

  async function reviewAction(id: string, status: "APPROVED" | "REJECTED") {
    setBusyId(id);
    try {
      const response = await fetch(`/api/ambassadors/actions/${id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const body = await readJsonResponse<{ error?: string }>(response);
      if (!response.ok) {
        setError(errorMessageFromBody(body, "Could not review the action."));
        return;
      }
      await load();
    } finally {
      setBusyId(null);
    }
  }

  async function creditParticipant(event: React.FormEvent) {
    event.preventDefault();
    if (!data?.edition) return;
    setBusyId("participant");
    try {
      const response = await fetch("/api/ambassadors/participants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ambassadorId,
          editionId: data.edition.id,
          participantId,
        }),
      });
      const body = await readJsonResponse<{ error?: string }>(response);
      if (!response.ok) {
        setError(errorMessageFromBody(body, "Could not credit the registration."));
        return;
      }
      setParticipantId("");
      await load();
    } finally {
      setBusyId(null);
    }
  }

  const pendingSignups = data?.ambassadors.filter((ambassador) => ambassador.status === "PENDING") ?? [];
  const reviewedSignups = data?.ambassadors.filter((ambassador) => ambassador.status !== "PENDING") ?? [];
  const pendingActions = data?.pendingActions ?? [];
  const reviewedActions =
    data?.ambassadors.flatMap((ambassador) =>
      ambassador.actions
        .filter((action) => action.status !== "PENDING")
        .map((action) => ({ ambassador, action })),
    ) ?? [];
  const readyAmbassadors =
    data?.ambassadors.filter((ambassador) => ambassador.status === "APPROVED" && ambassador.code) ?? [];
  const openParticipants = data?.participants.filter((participant) => !participant.credited) ?? [];

  return (
    <div>
      <Breadcrumb className="mb-4" items={[{ label: "Ambassadors" }]} />
      <h1 className="text-2xl font-semibold">Ambassadors</h1>
      <p className="mt-2 text-sm text-zinc-500">
        Confirm signups, check screenshots, and credit registrations that used an ambassador code.
      </p>
      <PushNotificationsCard
        apiPath="/api/push/subscription"
        locale={locale}
        copy={organizerPushCopy[locale]}
        theme="organizer"
        className="mt-6 max-w-2xl"
      />

      {data && data.editions.length > 0 && (
        <label className="mt-6 block max-w-sm text-sm font-medium">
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
            {data.editions.map((edition) => (
              <option key={edition.id} value={edition.id}>
                Edition {edition.number} · {edition.name}
              </option>
            ))}
          </select>
        </label>
      )}

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      {!data && !error && <p className="mt-8 text-sm text-zinc-500">Loading ambassadors…</p>}

      {data && (
        <div className="mt-8 space-y-8">
          <section>
            <h2 className="font-medium">Signups to confirm</h2>
            {pendingSignups.length === 0 ? (
              <p className="mt-2 text-sm text-zinc-500">No signups waiting.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {pendingSignups.map((ambassador) => (
                  <li key={ambassador.id} className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-950">
                    <div>
                      <p className="font-medium">{ambassador.name}</p>
                      <p className="text-sm text-zinc-500">{ambassador.email}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button type="button" disabled={busyId === ambassador.id} onClick={() => void reviewSignup(ambassador.id, "APPROVED")}>
                        Confirm
                      </Button>
                      <Button type="button" variant="outline" disabled={busyId === ambassador.id} onClick={() => void reviewSignup(ambassador.id, "REJECTED")}>
                        Reject
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h2 className="font-medium">Actions to verify</h2>
            {pendingActions.length === 0 ? (
              <p className="mt-2 text-sm text-zinc-500">No actions waiting.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {pendingActions.map((action) => (
                  <li key={action.id} className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
                    <p className="font-medium">{action.ambassador.name}</p>
                    <p className="text-sm text-zinc-500">
                      {action.label}
                      {action.ambassador.code ? ` · ${action.ambassador.code}` : ""}
                      {` · Edition ${action.edition.number}`}
                    </p>
                    {action.note && <p className="mt-2 text-sm">{action.note}</p>}
                    {action.proofUrl && (
                      <a href={action.proofUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-emerald-700 dark:text-emerald-400">
                        Open post
                      </a>
                    )}
                    {action.hasProof && (
                      <div className="relative mt-3 overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`/api/ambassadors/actions/${action.id}/proof`}
                          alt={`Screenshot from ${action.ambassador.name}`}
                          className="mx-auto max-h-80 w-full object-contain"
                        />
                        <span className="absolute left-3 top-3 max-w-[calc(100%-1.5rem)] rounded-full bg-black/75 px-2.5 py-1 text-xs font-semibold text-white">
                          {action.label}
                        </span>
                      </div>
                    )}
                    <div className="mt-3 flex gap-2">
                      <Button type="button" disabled={busyId === action.id} onClick={() => void reviewAction(action.id, "APPROVED")}>
                        Approve
                      </Button>
                      <Button type="button" variant="outline" disabled={busyId === action.id} onClick={() => void reviewAction(action.id, "REJECTED")}>
                        Reject
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
            <h2 className="font-medium">Credit a registration</h2>
            <p className="mt-1 text-sm text-zinc-500">A participant who registered with an ambassador code adds 40 points.</p>
            {data.participants.length === 0 ? (
              <p className="mt-3 text-sm text-zinc-500">Import the edition workbook before crediting registrations.</p>
            ) : (
              <form onSubmit={(event) => void creditParticipant(event)} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
                <select
                  value={ambassadorId}
                  onChange={(event) => setAmbassadorId(event.target.value)}
                  required
                  className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                >
                  <option value="">Ambassador</option>
                  {readyAmbassadors.map((ambassador) => (
                    <option key={ambassador.id} value={ambassador.id}>
                      {ambassador.name} · {ambassador.code}
                    </option>
                  ))}
                </select>
                <select
                  value={participantId}
                  onChange={(event) => setParticipantId(event.target.value)}
                  required
                  className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                >
                  <option value="">Participant</option>
                  {openParticipants.map((participant) => (
                    <option key={participant.id} value={participant.id}>
                      {participant.name}
                    </option>
                  ))}
                </select>
                <Button type="submit" disabled={busyId === "participant" || !data.edition}>
                  Add 40 points
                </Button>
              </form>
            )}
          </section>

          <section>
            <h2 className="font-medium">Reviewed signups and actions</h2>
            <ul className="mt-3 space-y-3">
              {reviewedSignups.map((ambassador) => (
                <li key={ambassador.id} className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-950">
                  <div>
                    <p className="font-medium">{ambassador.name}</p>
                    <p className="text-sm text-zinc-500">{ambassador.status.toLowerCase()}</p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busyId === ambassador.id}
                    onClick={() => void reviewSignup(ambassador.id, ambassador.status === "APPROVED" ? "REJECTED" : "APPROVED")}
                  >
                    {ambassador.status === "APPROVED" ? "Reject signup" : "Confirm signup"}
                  </Button>
                </li>
              ))}
              {reviewedActions.map(({ ambassador, action }) => (
                <li key={action.id} className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 sm:flex-row sm:items-start sm:justify-between dark:border-zinc-800 dark:bg-zinc-950">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{ambassador.name}</p>
                    <p className="text-sm text-zinc-500">
                      {action.label}
                      {action.participantName ? ` · ${action.participantName}` : ""}
                      {` · ${action.status.toLowerCase()}`}
                    </p>
                    {action.hasProof && (
                      <div className="relative mt-3 overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`/api/ambassadors/actions/${action.id}/proof`}
                          alt={`Screenshot from ${ambassador.name}`}
                          className="mx-auto max-h-64 w-full object-contain"
                        />
                        <span className="absolute left-3 top-3 max-w-[calc(100%-1.5rem)] rounded-full bg-black/75 px-2.5 py-1 text-xs font-semibold text-white">
                          {action.label}
                        </span>
                      </div>
                    )}
                  </div>
                  {action.type !== "PARTICIPANT" || action.status === "APPROVED" ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={busyId === action.id}
                      onClick={() => void reviewAction(action.id, action.status === "APPROVED" ? "REJECTED" : "APPROVED")}
                    >
                      {action.status === "APPROVED" ? "Undo approval" : "Approve"}
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
            <h2 className="font-medium">Correct an ambassador code</h2>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void (async () => {
                  setBusyId("code");
                  try {
                    const response = await fetch(`/api/ambassadors/${codeAmbassadorId}/code`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ code: nextCode }),
                    });
                    const body = await readJsonResponse<{ error?: string }>(response);
                    if (!response.ok) {
                      setError(errorMessageFromBody(body, "Could not save the code."));
                      return;
                    }
                    setNextCode("");
                    setError(null);
                    await load();
                  } finally {
                    setBusyId(null);
                  }
                })();
              }}
              className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]"
            >
              <select
                value={codeAmbassadorId}
                onChange={(event) => setCodeAmbassadorId(event.target.value)}
                required
                className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
              >
                <option value="">Ambassador</option>
                {readyAmbassadors.map((ambassador) => (
                  <option key={ambassador.id} value={ambassador.id}>
                    {ambassador.name} · {ambassador.code}
                  </option>
                ))}
              </select>
              <Input value={nextCode} onChange={(event) => setNextCode(event.target.value)} required maxLength={20} placeholder="MARIA10" />
              <Button type="submit" disabled={busyId === "code"}>Save code</Button>
            </form>
          </section>

          <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
            <h2 className="font-medium">Reset an ambassador password</h2>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void (async () => {
                  setBusyId("password");
                  try {
                    const response = await fetch(`/api/ambassadors/${resetAmbassadorId}/password`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ password: resetPassword }),
                    });
                    const body = await readJsonResponse<{ error?: string }>(response);
                    if (!response.ok) {
                      setError(errorMessageFromBody(body, "Could not reset the password."));
                      return;
                    }
                    setResetPassword("");
                    setError(null);
                  } finally {
                    setBusyId(null);
                  }
                })();
              }}
              className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]"
            >
              <select
                value={resetAmbassadorId}
                onChange={(event) => setResetAmbassadorId(event.target.value)}
                required
                className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
              >
                <option value="">Ambassador</option>
                {data.ambassadors.map((ambassador) => (
                  <option key={ambassador.id} value={ambassador.id}>
                    {ambassador.name}
                  </option>
                ))}
              </select>
              <Input type="password" value={resetPassword} onChange={(event) => setResetPassword(event.target.value)} required minLength={8} placeholder="New password" />
              <Button type="submit" disabled={busyId === "password"}>Reset password</Button>
            </form>
          </section>

          <section>
            <h2 className="font-medium">Scores</h2>
            {data.ambassadors.length === 0 ? (
              <p className="mt-2 text-sm text-zinc-500">No ambassadors yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950">
                {data.ambassadors.map((ambassador) => (
                  <li key={ambassador.id} className="flex items-center justify-between gap-4 px-4 py-3">
                    <div>
                      <p className="font-medium">{ambassador.name}</p>
                      <p className="text-sm text-zinc-500">
                        {ambassador.code ?? "No code yet"} · {ambassador.status.toLowerCase()}
                        {ambassador.level ? ` · ${ambassador.level}` : ""}
                      </p>
                    </div>
                    <p className="text-sm font-medium">{ambassador.points} points</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
