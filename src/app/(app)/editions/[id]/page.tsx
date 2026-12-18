"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Button } from "@/components/ui/button";
import { errorMessageFromBody } from "@/lib/api-errors";
import { readJsonResponse } from "@/lib/read-json-response";

type ImportProblem = {
  sheet: string;
  row: number | null;
  message: string;
};

type EditionDetail = {
  id: string;
  number: number;
  name: string;
  sourceFileName: string | null;
  sourceUploadedAt: string | null;
  hasFile: boolean;
  summary: {
    formRespondents: number;
    newFormRespondents: string[];
  } | null;
};

export default function EditionDetailPage() {
  const params = useParams<{ id: string }>();
  const editionId = params.id;
  const [edition, setEdition] = useState<EditionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<ImportProblem[]>([]);
  const [pendingFile, setPendingFile] = useState<File | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadEdition() {
      try {
        const response = await fetch(`/api/editions/${editionId}`);
        const body = await readJsonResponse<{ edition?: EditionDetail; error?: string }>(response);
        if (cancelled) return;
        if (!response.ok || !body.edition) {
          setError(errorMessageFromBody(body, "Could not load the edition."));
          setEdition(null);
          return;
        }
        setEdition(body.edition);
        setError(null);
      } catch {
        if (!cancelled) setError("Could not load the edition.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadEdition();
    return () => {
      cancelled = true;
    };
  }, [editionId]);

  async function uploadFile(file: File, confirm: boolean) {
    setImporting(true);
    setError(null);
    setProblems([]);
    try {
      const form = new FormData();
      form.set("file", file);
      if (confirm) form.set("confirm", "true");
      const response = await fetch(`/api/editions/${editionId}/import`, {
        method: "POST",
        body: form,
      });
      const body = await readJsonResponse<{
        edition?: EditionDetail;
        error?: string;
        problems?: ImportProblem[];
        requiresConfirmation?: boolean;
      }>(response);

      if (response.status === 409 && body.requiresConfirmation) {
        setPendingFile(file);
        return;
      }

      if (!response.ok || !body.edition) {
        setProblems(body.problems ?? []);
        setError(errorMessageFromBody(body, "Could not import the Excel file."));
        return;
      }

      setPendingFile(null);
      setEdition({
        ...body.edition,
        sourceUploadedAt: body.edition.sourceUploadedAt ?? new Date().toISOString(),
      });
    } catch {
      setError("Could not import the Excel file.");
    } finally {
      setImporting(false);
    }
  }

  function onFileSelected(file: File | undefined) {
    if (!file) return;
    setProblems([]);
    setError(null);
    if (edition?.hasFile) {
      setPendingFile(file);
      return;
    }
    void uploadFile(file, false);
  }

  return (
    <div>
      <Breadcrumb
        className="mb-4"
        items={[
          { label: "Editions", href: "/editions" },
          { label: edition ? `Edition ${edition.number}` : "Edition", skeleton: loading && !edition },
        ]}
      />

      {loading && !edition ? (
        <p className="text-sm text-zinc-500">Loading edition…</p>
      ) : edition ? (
        <>
          <h1 className="text-2xl font-semibold">
            Edition {edition.number}
          </h1>
          <p className="mt-2 text-sm text-zinc-500">{edition.name}</p>

          {edition.summary ? (
            <section className="mt-8 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
              <h2 className="font-medium">Import summary</h2>
              <p className="mt-3 text-sm">
                Form respondents: <span className="font-semibold">{edition.summary.formRespondents}</span>
              </p>
              <h3 className="mt-6 text-sm font-medium">New form respondents</h3>
              {edition.summary.newFormRespondents.length === 0 ? (
                <p className="mt-2 text-sm text-zinc-500">No new form respondents.</p>
              ) : (
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
                  {edition.summary.newFormRespondents.map((name) => (
                    <li key={name}>{name}</li>
                  ))}
                </ol>
              )}
              {edition.sourceFileName && (
                <p className="mt-6 text-xs text-zinc-500">File: {edition.sourceFileName}</p>
              )}
            </section>
          ) : (
            <p className="mt-8 text-sm text-zinc-500">No Excel file imported yet.</p>
          )}

          <div className="mt-8">
            <label className="text-sm font-medium">
              {edition.hasFile ? "Replace Excel file" : "Upload Excel file"}
              <input
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="mt-2 block w-full text-sm"
                disabled={importing}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  onFileSelected(file);
                }}
              />
            </label>
            {importing && <p className="mt-3 text-sm text-zinc-500">Importing…</p>}
          </div>

          {pendingFile && (
            <div className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30">
              <p className="text-sm">
                Replace the Excel file for edition {edition.number}, {edition.name}? The stored rows for this edition will be replaced.
              </p>
              <div className="mt-3 flex gap-2">
                <Button type="button" disabled={importing} onClick={() => void uploadFile(pendingFile, true)}>
                  Replace file
                </Button>
                <Button type="button" variant="outline" disabled={importing} onClick={() => setPendingFile(null)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
          {problems.length > 0 && (
            <ul className="mt-3 space-y-1 text-sm text-red-600">
              {problems.map((problem, index) => (
                <li key={`${problem.sheet}-${problem.row}-${index}`}>
                  {problem.sheet}
                  {problem.row != null ? ` row ${problem.row}` : ""}: {problem.message}
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        error && <p className="text-sm text-red-600">{error}</p>
      )}
    </div>
  );
}
