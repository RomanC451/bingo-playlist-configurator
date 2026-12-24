"use client";

import { useEffect, useState } from "react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessageFromBody } from "@/lib/api-errors";
import { readJsonResponse } from "@/lib/read-json-response";

type Edition = { id: string; number: number; name: string };

type Action = {
  id: string;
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

type Payload = {
  editions: Edition[];
  edition: Edition | null;
  ambassadors: Ambassador[];
};

export function AmbassadorsAdmin() {
  const [data, setData] = useState<Payload | null>(null);
  const [editionId, setEditionId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [participantName, setParticipantName] = useState("");
  const [ambassadorId, setAmbassadorId] = useState("");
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
          participantName,
        }),
      });
      const body = await readJsonResponse<{ error?: string }>(response);
      if (!response.ok) {
        setError(errorMessageFromBody(body, "Could not credit the registration."));
        return;
      }
      setParticipantName("");
      await load();
    } finally {
      setBusyId(null);
    }
  }

  const pendingSignups = data?.ambassadors.filter((ambassador) => ambassador.status === "PENDING") ?? [];
  const pendingActions =
    data?.ambassadors.flatMap((ambassador) =>
      ambassador.actions
        .filter((action) => action.status === "PENDING")
        .map((action) => ({ ambassador, action })),
    ) ?? [];
  const readyAmbassadors =
    data?.ambassadors.filter((ambassador) => ambassador.status === "APPROVED" && ambassador.code) ?? [];

  return (
    <div>
      <Breadcrumb className="mb-4" items={[{ label: "Ambassadors" }]} />
      <h1 className="text-2xl font-semibold">Ambassadors</h1>
      <p className="mt-2 text-sm text-zinc-500">
        Confirm signups, check screenshots, and credit registrations that used an ambassador code.
      </p>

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
                {pendingActions.map(({ ambassador, action }) => (
                  <li key={action.id} className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
                    <p className="font-medium">{ambassador.name}</p>
                    <p className="text-sm text-zinc-500">
                      {action.label}
                      {ambassador.code ? ` · ${ambassador.code}` : ""}
                    </p>
                    {action.note && <p className="mt-2 text-sm">{action.note}</p>}
                    {action.proofUrl && (
                      <a href={action.proofUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-emerald-700 dark:text-emerald-400">
                        Open post
                      </a>
                    )}
                    {action.hasProof && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`/api/ambassadors/actions/${action.id}/proof`}
                        alt={`Screenshot from ${ambassador.name}`}
                        className="mt-3 max-h-64 rounded-lg border border-zinc-200 dark:border-zinc-800"
                      />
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
              <Input value={participantName} onChange={(event) => setParticipantName(event.target.value)} required placeholder="Participant name" />
              <Button type="submit" disabled={busyId === "participant" || !data.edition}>
                Add 40 points
              </Button>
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
