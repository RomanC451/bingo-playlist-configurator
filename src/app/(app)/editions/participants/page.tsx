"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, Download, ListFilter, Plus, Search, Users, X } from "lucide-react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessageFromBody } from "@/lib/api-errors";
import {
  directoryFilterFields,
  filterParticipantDirectory,
  isChoiceFilterField,
  isNumericFilterField,
  type DirectoryFilterField,
  type DirectoryFilterRule,
  type ParticipantDirectoryRow,
} from "@/lib/editions/participant-directory";
import { participantWorkbook } from "@/lib/editions/participant-export";
import { formatEditionDate, formatEditionMoney, translateEditionMessage } from "@/lib/i18n/editions";
import { fill } from "@/lib/i18n/locale";
import { readJsonResponse } from "@/lib/read-json-response";

export default function EditionParticipantsPage() {
  const { locale, copy } = useLocale();
  const [participants, setParticipants] = useState<ParticipantDirectoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ParticipantDirectoryRow | null>(null);
  const [query, setQuery] = useState("");
  const [rules, setRules] = useState<DirectoryFilterRule[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [exportChoiceOpen, setExportChoiceOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadParticipants() {
      try {
        const response = await fetch("/api/editions/participants");
        const body = await readJsonResponse<{ participants?: ParticipantDirectoryRow[]; error?: string }>(response);
        if (cancelled) return;
        if (!response.ok) {
          setError(errorMessageFromBody(body, "Could not load participants."));
          return;
        }
        setParticipants(body.participants ?? []);
        setError(null);
      } catch {
        if (!cancelled) setError("Could not load participants.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadParticipants();
    return () => {
      cancelled = true;
    };
  }, []);

  const editionOptions = useMemo(() => {
    const editions = new Map<number, ParticipantDirectoryRow["editions"][number]>();
    for (const person of participants) {
      for (const edition of person.editions) {
        if (!editions.has(edition.number)) editions.set(edition.number, edition);
      }
    }
    return [...editions.values()].sort((left, right) => left.number - right.number);
  }, [participants]);

  const suggestions = useMemo(() => {
    function values(read: (person: ParticipantDirectoryRow) => string | null) {
      const found = new Set<string>();
      for (const person of participants) {
        const value = read(person)?.trim();
        if (value) found.add(value);
      }
      return [...found].sort((left, right) => left.localeCompare(right, "ro"));
    }
    return {
      edition: editionOptions.map((edition) => edition.name),
      lastEdition: [...new Set(editionOptions.map((edition) => edition.name))],
      payment: values((person) => person.paymentStatus),
      gdpr: values((person) => person.gdpr),
      news: values((person) => person.newsCote),
      whatsapp: values((person) => person.whatsapp),
      surprise: values((person) => person.surprise),
    };
  }, [editionOptions, participants]);

  const filtered = useMemo(
    () => filterParticipantDirectory(participants, { query, rules }),
    [participants, query, rules],
  );

  const filtersActive = query.trim() !== "" || rules.some((rule) => rule.value.trim());

  function clearFilters() {
    setQuery("");
    setRules([]);
  }

  function downloadParticipants(people: ParticipantDirectoryRow[]) {
    const bytes = participantWorkbook(people, copy);
    const blob = new Blob([bytes], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "participants.xlsx";
    link.click();
    URL.revokeObjectURL(url);
  }

  function exportParticipants() {
    if (filtersActive) {
      setExportChoiceOpen(true);
      return;
    }
    downloadParticipants(participants);
  }

  const fieldLabel = filterFieldLabels(copy);

  const tags = rules.flatMap((rule, index) => {
    const value = rule.value.trim();
    if (!value) return [];
    return [
      {
        key: `${rule.field}-${index}`,
        prefix: fieldLabel[rule.field],
        label: isNumericFilterField(rule.field) ? `${rule.comparison === "lt" ? "<" : ">"} ${value}` : value,
        onRemove: () => setRules((current) => current.filter((_, ruleIndex) => ruleIndex !== index)),
      },
    ];
  });

  return (
    <div>
      <Breadcrumb
        className="mb-4"
        items={[{ label: copy.editions, href: "/editions" }, { label: copy.allParticipants }]}
      />
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-pretty text-2xl font-semibold tracking-tight sm:text-3xl">{copy.allParticipants}</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground sm:text-base">{copy.allParticipantsIntro}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          className="h-10 shrink-0 whitespace-nowrap px-4"
          disabled={loading || participants.length === 0}
          onClick={exportParticipants}
        >
          <Download className="size-4" aria-hidden="true" />
          {copy.exportParticipants}
        </Button>
      </header>

      {error && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {translateEditionMessage(locale, error)}
        </div>
      )}

      {loading ? (
        <Skeleton className="h-48 w-full rounded-xl" />
      ) : participants.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-12 text-center shadow-sm">
          <div className="mb-3 flex size-11 items-center justify-center rounded-xl bg-secondary text-foreground">
            <Users className="size-5" aria-hidden="true" />
          </div>
          <p className="font-medium">{copy.noDirectoryYet}</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">{copy.noDirectoryBody}</p>
        </div>
      ) : (
        <>
          <div className="mb-4">
            <div
              className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-lg border border-input bg-background px-2 py-1.5 focus-within:ring-2 focus-within:ring-ring"
              onClick={(event) => {
                if (event.target === event.currentTarget) searchRef.current?.focus();
              }}
            >
              <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              {tags.map((tag) => (
                <span
                  key={tag.key}
                  className="inline-flex h-6 max-w-full items-center gap-1 rounded-md bg-secondary px-1.5 text-xs font-medium"
                >
                  {tag.prefix ? <span className="text-muted-foreground">{tag.prefix}</span> : null}
                  <span className="truncate">{tag.label}</span>
                  <button
                    type="button"
                    aria-label={`${copy.removeFilter}: ${tag.label}`}
                    className="rounded-sm text-muted-foreground hover:text-foreground"
                    onClick={(event) => {
                      event.stopPropagation();
                      tag.onRemove();
                    }}
                  >
                    <X className="size-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Backspace" && query === "" && tags.length > 0) {
                    event.preventDefault();
                    tags[tags.length - 1]?.onRemove();
                  }
                }}
                placeholder={copy.searchParticipants}
                aria-label={copy.searchParticipants}
                className="h-6 min-w-32 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
              />
              {filtersActive ? (
                <button
                  type="button"
                  aria-label={copy.clearFilters}
                  className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
                  onClick={clearFilters}
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              ) : null}
              <button
                type="button"
                aria-label={copy.filtersTitle}
                className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
                onClick={() => setFiltersOpen(true)}
              >
                <ListFilter className="size-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              {fill(copy.directoryShown, { count: filtered.length, total: participants.length })}
            </p>
          </div>
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card px-6 py-12 text-center">
              <p className="font-medium">{copy.noFilterMatches}</p>
            </div>
          ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-border text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">{copy.colName}</th>
                <th className="px-3 py-2 font-medium">{copy.colPhone}</th>
                <th className="px-3 py-2 font-medium">{copy.colEmail}</th>
                <th className="px-3 py-2 text-right font-medium">{copy.attendances}</th>
                <th className="px-3 py-2 text-right font-medium">{copy.totalPaid}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((person) => (
                <tr
                  key={person.name}
                  className="cursor-pointer border-b border-border last:border-0 hover:bg-secondary/60"
                  tabIndex={0}
                  onClick={() => setSelected(person)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setSelected(person);
                    }
                  }}
                >
                  <td className="px-3 py-2.5 font-medium">{person.name}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{person.phone ?? "—"}</td>
                  <td className="px-3 py-2.5">{person.email ?? "—"}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{person.attendances}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">
                    {formatEditionMoney(locale, person.totalPaid)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
          )}
        </>
      )}
      <ParticipantDialog person={selected} onClose={() => setSelected(null)} />
      <FilterDialog
        open={filtersOpen}
        rules={rules}
        suggestions={suggestions}
        onClose={() => setFiltersOpen(false)}
        onApply={(next) => {
          setRules(next);
          setFiltersOpen(false);
        }}
      />
      <ExportChoiceDialog
        open={exportChoiceOpen}
        filteredCount={filtered.length}
        totalCount={participants.length}
        onClose={() => setExportChoiceOpen(false)}
        onFiltered={() => {
          setExportChoiceOpen(false);
          downloadParticipants(filtered);
        }}
        onEveryone={() => {
          setExportChoiceOpen(false);
          downloadParticipants(participants);
        }}
      />
    </div>
  );
}

const suggestionFields = ["edition", "lastEdition", "payment", "gdpr", "news", "whatsapp", "surprise"] as const;

type SuggestionField = (typeof suggestionFields)[number];

type FilterSuggestions = Record<SuggestionField, string[]>;

function filterFieldLabels(copy: ReturnType<typeof useLocale>["copy"]): Record<DirectoryFilterField, string> {
  return {
    name: copy.colName,
    phone: copy.colPhone,
    email: copy.colEmail,
    attendances: copy.attendances,
    totalPaid: copy.totalPaid,
    peopleBrought: copy.peopleBrought,
    edition: copy.editions,
    lastEdition: copy.lastEdition,
    lastEditionDate: copy.filterLastEditionDate,
    payment: copy.colPayment,
    gdpr: copy.colGdpr,
    news: copy.colNews,
    whatsapp: copy.colWhatsapp,
    surprise: copy.colSurprise,
  };
}

function isSuggestionField(field: DirectoryFilterField): field is SuggestionField {
  return (suggestionFields as readonly string[]).includes(field);
}

type DraftRule = DirectoryFilterRule & { id: string };

let nextFilterId = 0;

function createFilterId() {
  nextFilterId += 1;
  return `filter-${nextFilterId}`;
}

function draftFromRules(rules: DirectoryFilterRule[]): DraftRule[] {
  const filled = rules.filter((rule) => rule.value.trim());
  const source = filled.length > 0 ? filled : [{ field: "edition" as const, value: "" }];
  return source.map((rule) => ({ ...rule, id: createFilterId() }));
}

function useLockPageScroll(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    const root = document.documentElement;
    const scrollY = window.scrollY;
    const scrollbar = window.innerWidth - root.clientWidth;
    const previous = {
      overflow: root.style.overflow,
      position: document.body.style.position,
      top: document.body.style.top,
      left: document.body.style.left,
      right: document.body.style.right,
      width: document.body.style.width,
      paddingRight: document.body.style.paddingRight,
    };
    root.style.overflow = "hidden";
    document.body.style.position = "fixed";
    document.body.style.top = `-${scrollY}px`;
    document.body.style.left = "0";
    document.body.style.right = "0";
    document.body.style.width = "100%";
    if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;
    return () => {
      root.style.overflow = previous.overflow;
      document.body.style.position = previous.position;
      document.body.style.top = previous.top;
      document.body.style.left = previous.left;
      document.body.style.right = previous.right;
      document.body.style.width = previous.width;
      document.body.style.paddingRight = previous.paddingRight;
      window.scrollTo(0, scrollY);
    };
  }, [locked]);
}

function ExportChoiceDialog({
  open,
  filteredCount,
  totalCount,
  onClose,
  onFiltered,
  onEveryone,
}: {
  open: boolean;
  filteredCount: number;
  totalCount: number;
  onClose: () => void;
  onFiltered: () => void;
  onEveryone: () => void;
}) {
  const { copy } = useLocale();
  useLockPageScroll(open);
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="presentation"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <button type="button" aria-label={copy.closeDialog} className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-choice-title"
        className="relative w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-xl"
      >
        <h2 id="export-choice-title" className="text-lg font-semibold">
          {copy.exportChoiceTitle}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{copy.exportChoiceBody}</p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            {copy.cancel}
          </Button>
          <Button type="button" variant="outline" onClick={onEveryone}>
            {fill(copy.exportEveryone, { count: totalCount })}
          </Button>
          <Button type="button" onClick={onFiltered} disabled={filteredCount === 0}>
            {fill(copy.exportFiltered, { count: filteredCount })}
          </Button>
        </div>
      </div>
    </div>
  );
}

function FilterDialog({
  open,
  rules,
  suggestions,
  onClose,
  onApply,
}: {
  open: boolean;
  rules: DirectoryFilterRule[];
  suggestions: FilterSuggestions;
  onClose: () => void;
  onApply: (rules: DirectoryFilterRule[]) => void;
}) {
  const { copy } = useLocale();
  const [draft, setDraft] = useState<DraftRule[]>([]);
  const wasOpen = useRef(false);
  useLockPageScroll(open);
  const controlClass =
    "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const fieldLabel = filterFieldLabels(copy);

  useEffect(() => {
    if (open && !wasOpen.current) setDraft(draftFromRules(rules));
    wasOpen.current = open;
  }, [open, rules]);

  if (!open) return null;

  function update(id: string, patch: Partial<DirectoryFilterRule>) {
    setDraft((current) =>
      current.map((row) => {
        if (row.id !== id) return row;
        const next = { ...row, ...patch };
        if (patch.field && patch.field !== row.field && isChoiceFilterField(next.field)) {
          const allowed = isSuggestionField(next.field) ? suggestions[next.field] : [];
          if (!allowed.includes(next.value)) next.value = "";
        }
        if (!isNumericFilterField(next.field)) {
          return { id: next.id, field: next.field, value: next.value };
        }
        return { ...next, comparison: next.comparison === "lt" ? "lt" : "gt" };
      }),
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="presentation"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <button type="button" aria-label={copy.closeDialog} className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="participant-filters-title"
        className="relative max-h-[calc(100dvh-2rem)] w-full max-w-xl overflow-y-auto rounded-xl border border-border bg-card p-5 shadow-xl"
      >
        <h2 id="participant-filters-title" className="text-lg font-semibold">
          {copy.filtersTitle}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{copy.filtersHint}</p>
        <div className="mt-5 space-y-2">
          {draft.map((row) => {
            const choice = isChoiceFilterField(row.field);
            const options = isSuggestionField(row.field) ? suggestions[row.field] : [];
            const numeric = isNumericFilterField(row.field);
            return (
            <div key={row.id} className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Select
                value={row.field}
                onValueChange={(field) => update(row.id, { field: field as DirectoryFilterField })}
              >
                <SelectTrigger aria-label={copy.filterField} className="sm:w-44 sm:shrink-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {directoryFilterFields.map((field) => (
                    <SelectItem key={field} value={field}>
                      {fieldLabel[field]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {numeric ? (
                <Select
                  value={row.comparison === "lt" ? "lt" : "gt"}
                  onValueChange={(comparison) => update(row.id, { comparison: comparison === "lt" ? "lt" : "gt" })}
                >
                  <SelectTrigger aria-label={copy.filterGreater} className="sm:w-40 sm:shrink-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="gt">{copy.filterGreater}</SelectItem>
                    <SelectItem value="lt">{copy.filterLower}</SelectItem>
                  </SelectContent>
                </Select>
              ) : null}
              {choice ? (
                <Select value={row.value} onValueChange={(value) => update(row.id, { value })}>
                  <SelectTrigger aria-label={copy.filterValue}>
                    <SelectValue placeholder={copy.filterValue} />
                  </SelectTrigger>
                  <SelectContent>
                    {options.map((option) => (
                      <SelectItem key={option} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <>
                  <input
                    aria-label={copy.filterValue}
                    value={row.value}
                    inputMode={numeric ? "decimal" : "text"}
                    list={options.length > 0 ? `filter-values-${row.id}` : undefined}
                    placeholder={copy.filterValue}
                    onChange={(event) => update(row.id, { value: event.target.value })}
                    className={controlClass}
                  />
                  {options.length > 0 ? (
                    <datalist id={`filter-values-${row.id}`}>
                      {options.map((option) => (
                        <option key={option} value={option} />
                      ))}
                    </datalist>
                  ) : null}
                </>
              )}
              <button
                type="button"
                aria-label={copy.removeFilter}
                className="inline-flex size-10 shrink-0 items-center justify-center self-end rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground sm:self-auto"
                onClick={() => setDraft((current) => current.filter((item) => item.id !== row.id))}
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            );
          })}
        </div>
        <Button
          type="button"
          variant="outline"
          className="mt-3 h-10"
          onClick={() => setDraft((current) => [...current, { id: createFilterId(), field: "edition", value: "" }])}
        >
          <Plus className="size-4" aria-hidden="true" />
          {copy.addFilter}
        </Button>
        <div className="mt-6 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            {copy.cancel}
          </Button>
          <Button
            type="button"
            onClick={() =>
              onApply(
                draft
                  .filter((rule) => rule.value.trim())
                  .map(({ field, value, comparison }) =>
                    isNumericFilterField(field)
                      ? { field, value: value.trim(), comparison: comparison === "lt" ? ("lt" as const) : ("gt" as const) }
                      : { field, value: value.trim() },
                  ),
              )
            }
          >
            {copy.applyFilters}
          </Button>
        </div>
      </div>
    </div>
  );
}

function ParticipantDialog({
  person,
  onClose,
}: {
  person: ParticipantDirectoryRow | null;
  onClose: () => void;
}) {
  const { locale, copy } = useLocale();
  useLockPageScroll(person != null);

  useEffect(() => {
    if (!person) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [person, onClose]);

  if (!person) return null;

  const lastEdition = person.lastEditionDate
    ? `${person.lastEditionName} · ${formatEditionDate(locale, person.lastEditionDate)}`
    : person.lastEditionName;
  const details = [
    { label: copy.peopleBrought, value: String(person.peopleBrought) },
    { label: copy.lastEdition, value: lastEdition },
    { label: copy.colPayment, value: person.paymentStatus },
    { label: copy.colGdpr, value: person.gdpr },
    { label: copy.colNews, value: person.newsCote },
    { label: copy.colWhatsapp, value: person.whatsapp },
    { label: copy.colSurprise, value: person.surprise },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="presentation">
      <button type="button" aria-label={copy.closeDialog} className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="participant-dialog-title"
        className="relative max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-card p-5 shadow-xl"
      >
        <h2 id="participant-dialog-title" className="text-lg font-semibold">
          {person.name}
        </h2>
        <dl className="mt-5 grid gap-4 sm:grid-cols-2">
          {details.map((detail) => (
            <div key={detail.label}>
              <dt className="text-xs text-muted-foreground">{detail.label}</dt>
              <dd className="mt-1 text-sm font-medium">{detail.value ?? "—"}</dd>
            </div>
          ))}
        </dl>
        <h3 className="mt-5 text-xs text-muted-foreground">{copy.editionsAttended}</h3>
        <ul className="mt-2 flex max-h-40 flex-col gap-1.5 overflow-y-auto overscroll-contain">
          {person.editions.map((edition, index) => {
            const date = edition.date ? formatEditionDate(locale, edition.date) : null;
            return (
              <li
                key={`${edition.name}-${index}`}
                className="flex items-center justify-between gap-3 rounded-lg bg-secondary px-3 py-2"
              >
                <span className="min-w-0 truncate text-sm font-medium">{edition.name}</span>
                {date ? (
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                    <Calendar className="size-3.5" aria-hidden="true" />
                    {date}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
        <div className="mt-6 flex justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            {copy.close}
          </Button>
        </div>
      </div>
    </div>
  );
}
