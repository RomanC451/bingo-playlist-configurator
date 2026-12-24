"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useRef, useState, useEffect } from "react";
import { useDropzone } from "react-dropzone";
import { Calendar, Download, FileSpreadsheet, MoreVertical, Pencil, Trash2, Upload } from "lucide-react";
import { Breadcrumb } from "@/components/Breadcrumb";
import {
  EditionTabs,
  type EditionIncomeRow,
  type EditionMoneyRow,
  type EditionParticipantRow,
} from "@/components/editions/EditionTabs";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessageFromBody } from "@/lib/api-errors";
import type { EditionComparison } from "@/lib/editions/comparison";
import { formatEditionDate, formatEditionUploadedAt, translateEditionMessage } from "@/lib/i18n/editions";
import { fill } from "@/lib/i18n/locale";
import { readJsonResponse } from "@/lib/read-json-response";
import { cn } from "@/lib/utils";

type ImportProblem = {
  sheet: string;
  row: number | null;
  message: string;
};

type EditionDetail = {
  id: string;
  number: number;
  name: string;
  eventDate: string | null;
  sourceFileName: string | null;
  sourceUploadedAt: string | null;
  hasFile: boolean;
  summary: {
    formRespondents: number;
    newFormRespondents: string[];
  } | null;
  comparison: EditionComparison | null;
  participants: EditionParticipantRow[];
  expenses: EditionMoneyRow[];
  incomes: EditionIncomeRow[];
  sponsorships: EditionMoneyRow[];
};

export default function EditionDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { locale, copy } = useLocale();
  const editionId = params.id;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [edition, setEdition] = useState<EditionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<ImportProblem[]>([]);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [renameError, setRenameError] = useState<string | null>(null);

  const closeDelete = useCallback(() => {
    if (deleting) return;
    setDeleteOpen(false);
    setDeleteError(null);
  }, [deleting]);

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
      const detailResponse = await fetch(`/api/editions/${editionId}`);
      const detailBody = await readJsonResponse<{ edition?: EditionDetail }>(detailResponse);
      if (detailResponse.ok && detailBody.edition) {
        setEdition(detailBody.edition);
      }
    } catch {
      setError("Could not import the Excel file.");
    } finally {
      setImporting(false);
    }
  }

  function onFileSelected(file: File | undefined) {
    if (!file || importing) return;
    setProblems([]);
    setError(null);
    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      setError("Upload an .xlsx file.");
      return;
    }
    if (edition?.hasFile) {
      setPendingFile(file);
      return;
    }
    void uploadFile(file, false);
  }

  const closeRename = useCallback(() => {
    if (renaming) return;
    setRenameOpen(false);
    setRenameError(null);
  }, [renaming]);

  async function renameEdition(name: string) {
    setRenaming(true);
    setRenameError(null);
    try {
      const response = await fetch(`/api/editions/${editionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const body = await readJsonResponse<{ edition?: { name: string }; error?: string }>(response);
      if (!response.ok || !body.edition) {
        setRenameError(errorMessageFromBody(body, "Could not rename the edition."));
        return;
      }
      setEdition((current) => (current ? { ...current, name: body.edition!.name } : current));
      setRenameOpen(false);
    } catch {
      setRenameError("Could not rename the edition.");
    } finally {
      setRenaming(false);
    }
  }

  async function deleteEdition() {
    setDeleting(true);
    setDeleteError(null);
    try {
      const response = await fetch(`/api/editions/${editionId}`, { method: "DELETE" });
      const body = await readJsonResponse<{ error?: string }>(response);
      if (!response.ok) {
        setDeleteError(errorMessageFromBody(body, "Could not delete the edition."));
        return;
      }
      router.push("/editions");
    } catch {
      setDeleteError("Could not delete the edition.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div>
      <div className="mx-auto w-full max-w-5xl">
      <Breadcrumb
        className="mb-4"
        items={[
          { label: copy.editions, href: "/editions" },
          { label: edition ? edition.name : copy.editionFallback, skeleton: loading && !edition },
        ]}
      />

      {loading && !edition ? (
        <div className="space-y-4">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
      ) : edition ? (
          <header className="mb-8 flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-4">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-base font-semibold text-primary">
              {edition.number}
            </div>
            <div className="min-w-0">
              <h1 className="text-pretty text-2xl font-semibold tracking-tight sm:text-3xl">{edition.name}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {edition.eventDate && (
                  <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Calendar className="size-3.5" aria-hidden="true" />
                    {formatEditionDate(locale, edition.eventDate)}
                  </span>
                )}
                <Badge
                  className={
                    edition.hasFile
                      ? "bg-primary/15 text-primary hover:bg-primary/15"
                      : "bg-secondary text-muted-foreground hover:bg-secondary"
                  }
                >
                  {edition.hasFile ? copy.workbookImported : copy.noWorkbookYet}
                </Badge>
                {edition.sourceFileName && (
                  <a
                    href={`/api/editions/${edition.id}/file`}
                    className="inline-flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                  >
                    <FileSpreadsheet className="size-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{edition.sourceFileName}</span>
                    {edition.sourceUploadedAt && (
                      <span>· {formatEditionUploadedAt(locale, edition.sourceUploadedAt)}</span>
                    )}
                  </a>
                )}
              </div>
            </div>
            </div>
            <DropdownMenu
                align="right"
                trigger={
                  <Button type="button" variant="outline" size="icon" aria-label={copy.editionActions} disabled={importing}>
                    <MoreVertical className="size-4" aria-hidden="true" />
                  </Button>
                }
              >
                {edition.hasFile ? (
                  <DropdownMenuItem href={`/api/editions/${edition.id}/file`}>
                    <Download className="size-4 shrink-0" aria-hidden="true" />
                    {copy.downloadExcel}
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuItem disabled={renaming} onClick={() => setRenameOpen(true)}>
                  <Pencil className="size-4 shrink-0" aria-hidden="true" />
                  {copy.renameEdition}
                </DropdownMenuItem>
                <DropdownMenuItem disabled={importing} onClick={() => fileInputRef.current?.click()}>
                  {edition.hasFile ? (
                    <FileSpreadsheet className="size-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Upload className="size-4 shrink-0" aria-hidden="true" />
                  )}
                  {edition.hasFile ? copy.replaceExcel : copy.uploadExcel}
                </DropdownMenuItem>
                <DropdownMenuItem destructive disabled={deleting} onClick={() => setDeleteOpen(true)}>
                  <Trash2 className="size-4 shrink-0" aria-hidden="true" />
                  {copy.deleteEdition}
                </DropdownMenuItem>
            </DropdownMenu>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="sr-only"
              disabled={importing}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                onFileSelected(file);
              }}
            />
          </header>
      ) : (
        error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
            {translateEditionMessage(locale, error)}
          </div>
        )
      )}
      </div>

      {edition ? (
        <>
          {edition.hasFile ? (
            <EditionTabs
              hasFile={edition.hasFile}
              summary={edition.summary}
              participants={edition.participants}
              expenses={edition.expenses}
              incomes={edition.incomes}
              sponsorships={edition.sponsorships}
              comparison={edition.comparison}
            />
          ) : (
            <div className="mx-auto w-full max-w-5xl">
              <EditionImportDropzone
                disabled={importing}
                onFile={(file) => onFileSelected(file)}
                onReject={() => setError("Upload an .xlsx file.")}
              />
            </div>
          )}

          <div className="mx-auto w-full max-w-5xl">
          {importing && <p className="mt-4 text-sm text-muted-foreground">{copy.importing}</p>}
          {error && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
              {translateEditionMessage(locale, error)}
            </div>
          )}
          {problems.length > 0 && (
            <ul className="mt-3 space-y-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
              {problems.map((problem, index) => (
                <li key={`${problem.sheet}-${problem.row}-${index}`}>
                  <span className="font-medium">
                    {problem.sheet === "Workbook" ? copy.workbook : problem.sheet}
                    {problem.row != null ? ` ${fill(copy.problemRow, { row: problem.row })}` : ""}
                  </span>
                  {": "}
                  {translateEditionMessage(locale, problem.message)}
                </li>
              ))}
            </ul>
          )}
          </div>
          <ReplaceEditionDialog
            editionName={edition.name}
            fileName={pendingFile?.name ?? ""}
            open={pendingFile != null}
            importing={importing}
            onCancel={() => {
              if (!importing) setPendingFile(null);
            }}
            onConfirm={() => {
              if (pendingFile) void uploadFile(pendingFile, true);
            }}
          />
          <RenameEditionDialog
            currentName={edition.name}
            open={renameOpen}
            renaming={renaming}
            error={renameError}
            onCancel={closeRename}
            onSave={(name) => void renameEdition(name)}
          />
          <DeleteEditionDialog
            editionName={edition.name}
            open={deleteOpen}
            deleting={deleting}
            error={deleteError}
            onCancel={closeDelete}
            onConfirm={() => void deleteEdition()}
          />
        </>
      ) : null}
    </div>
  );
}

function EditionImportDropzone({
  disabled,
  onFile,
  onReject,
}: {
  disabled: boolean;
  onFile: (file: File) => void;
  onReject: () => void;
}) {
  const { copy } = useLocale();
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: {
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
    },
    multiple: false,
    disabled,
    onDropAccepted: (files) => {
      const file = files[0];
      if (file) onFile(file);
    },
    onDropRejected: () => onReject(),
  });

  return (
    <div
      {...getRootProps()}
      className={cn(
        "flex min-h-56 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-12 text-center transition-colors",
        isDragActive && "border-primary bg-primary/5",
        disabled && "pointer-events-none opacity-60",
      )}
    >
      <input {...getInputProps()} />
      <div className="mb-3 flex size-12 items-center justify-center rounded-xl bg-secondary text-foreground">
        <Upload className="size-5" aria-hidden="true" />
      </div>
      <p className="font-medium">{disabled ? copy.importing : copy.dropExcel}</p>
      {!disabled && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{copy.dropExcelHint}</p>}
    </div>
  );
}

function NameInText({
  template,
  name,
  emphasize,
}: {
  template: string;
  name: string;
  emphasize?: boolean;
}) {
  const [before, after = ""] = template.split("{name}");
  return (
    <>
      {before}
      {emphasize ? <span className="font-medium">{name}</span> : name}
      {after}
    </>
  );
}

function RenameEditionDialog({
  currentName,
  open,
  renaming,
  error,
  onCancel,
  onSave,
}: {
  currentName: string;
  open: boolean;
  renaming: boolean;
  error: string | null;
  onCancel: () => void;
  onSave: (name: string) => void;
}) {
  const { locale, copy } = useLocale();
  const inputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(currentName);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setName(currentName);
  }

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !renaming) onCancel();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, renaming, onCancel]);

  if (!open) return null;

  const trimmed = name.trim();
  const unchanged = trimmed === currentName;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="presentation">
      <button
        type="button"
        aria-label={copy.closeDialog}
        className="absolute inset-0 bg-black/60"
        disabled={renaming}
        onClick={onCancel}
      />
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="rename-edition-title"
        className="relative w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-xl"
        onSubmit={(event) => {
          event.preventDefault();
          if (!trimmed || unchanged || renaming) return;
          onSave(trimmed);
        }}
      >
        <h2 id="rename-edition-title" className="text-lg font-semibold">
          {copy.renameEditionTitle}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">{copy.renameEditionBody}</p>
        <label className="mt-5 block text-sm font-medium" htmlFor="rename-edition-name">
          {copy.name}
          <input
            ref={inputRef}
            id="rename-edition-name"
            type="text"
            value={name}
            disabled={renaming}
            maxLength={120}
            autoComplete="off"
            onChange={(event) => setName(event.target.value)}
            className="mt-1.5 flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
          />
        </label>
        {error && <p className="mt-2 text-sm text-red-600">{translateEditionMessage(locale, error)}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={renaming} onClick={onCancel}>
            {copy.cancel}
          </Button>
          <Button type="submit" disabled={!trimmed || unchanged || renaming}>
            {renaming ? copy.renaming : copy.renameEdition}
          </Button>
        </div>
      </form>
    </div>
  );
}

function DeleteEditionDialog({
  editionName,
  open,
  deleting,
  error,
  onCancel,
  onConfirm,
}: {
  editionName: string;
  open: boolean;
  deleting: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const titleId = "delete-edition-title";
  const { locale, copy } = useLocale();
  const inputRef = useRef<HTMLInputElement>(null);
  const [confirmation, setConfirmation] = useState("");
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) setConfirmation("");
  }

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !deleting) onCancel();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, deleting, onCancel]);

  if (!open) return null;

  const nameMatches = confirmation === editionName;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="presentation">
      <button
        type="button"
        aria-label={copy.closeDialog}
        className="absolute inset-0 bg-black/60"
        disabled={deleting}
        onClick={onCancel}
      />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-xl"
      >
        <h2 id={titleId} className="text-lg font-semibold text-red-600 dark:text-red-400">
          {copy.deleteEdition}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {fill(copy.deleteBody, { name: editionName })}
        </p>
        <p className="mt-3 text-sm">
          <NameInText template={copy.typeToConfirm} name={editionName} emphasize />
        </p>
        <input
          ref={inputRef}
          type="text"
          value={confirmation}
          disabled={deleting}
          autoComplete="off"
          spellCheck={false}
          placeholder={editionName}
          onChange={(event) => setConfirmation(event.target.value)}
          className="mt-3 flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
        />
        {error && <p className="mt-2 text-sm text-red-600">{translateEditionMessage(locale, error)}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={deleting} onClick={onCancel}>
            {copy.cancel}
          </Button>
          <Button
            type="button"
            disabled={!nameMatches || deleting}
            className="bg-red-600 text-white hover:bg-red-700"
            onClick={onConfirm}
          >
            {deleting ? copy.deleting : copy.deleteEdition}
          </Button>
        </div>
      </div>
    </div>
  );
}

function ReplaceEditionDialog({
  editionName,
  fileName,
  open,
  importing,
  onCancel,
  onConfirm,
}: {
  editionName: string;
  fileName: string;
  open: boolean;
  importing: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { copy } = useLocale();

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !importing) onCancel();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, importing, onCancel]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="presentation">
      <button
        type="button"
        aria-label={copy.closeDialog}
        className="absolute inset-0 bg-black/60"
        disabled={importing}
        onClick={onCancel}
      />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="replace-edition-title"
        className="relative w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-xl"
      >
        <h2 id="replace-edition-title" className="text-lg font-semibold">
          {copy.replaceTitle}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {fill(copy.replaceBody, { file: fileName, name: editionName })}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={importing} onClick={onCancel}>
            {copy.cancel}
          </Button>
          <Button type="button" disabled={importing} onClick={onConfirm}>
            {importing ? copy.replacing : copy.replaceFile}
          </Button>
        </div>
      </div>
    </div>
  );
}
