"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Minus, Users } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { EditionComparison, EditionFigures } from "@/lib/editions/comparison";
import { formatEditionMoney } from "@/lib/i18n/editions";
import { fill, type Locale } from "@/lib/i18n/locale";
import { cn } from "@/lib/utils";

export type EditionMoneyRow = {
  id: string;
  name: string;
  amount: string | null;
};

export type EditionIncomeRow = {
  id: string;
  name: string;
  opAmount: string | null;
  cashAmount: string | null;
};

export type EditionParticipantRow = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  headcount: number;
  ageBand: string | null;
  gdpr: string | null;
  newsCote: string | null;
  whatsapp: string | null;
  surprise: string | null;
  paymentStatus: string | null;
  opAmount: string | null;
  cashAmount: string | null;
};

type EditionTab = "overview" | "participants" | "financial" | "changes";

function nameInitials(name: string) {
  const parts = name.split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).map((part) => part[0] ?? "").join("").toLocaleUpperCase("ro") || "•";
}

function sumMoney(values: Array<string | null>) {
  return values.reduce((total, value) => total + (value == null ? 0 : Number(value)), 0);
}

function EmptyTab({ title, body }: { title: string; body: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription className="mt-1.5">{body}</CardDescription>
      </CardHeader>
    </Card>
  );
}

export function EditionTabs({
  hasFile,
  summary,
  participants,
  expenses,
  incomes,
  sponsorships,
  comparison,
}: {
  hasFile: boolean;
  summary: {
    formRespondents: number;
    newFormRespondents: string[];
  } | null;
  participants: EditionParticipantRow[];
  expenses: EditionMoneyRow[];
  incomes: EditionIncomeRow[];
  sponsorships: EditionMoneyRow[];
  comparison: EditionComparison | null;
}) {
  const { copy } = useLocale();
  const [tab, setTab] = useState<EditionTab>("overview");
  const tabs: { id: EditionTab; label: string }[] = [
    { id: "overview", label: copy.overview },
    { id: "participants", label: copy.participants },
    { id: "financial", label: copy.financial },
    { id: "changes", label: copy.changes },
  ];

  const participantsWide = tab === "participants" && participants.length > 0;

  return (
    <div>
      <div className="mx-auto mb-6 w-full max-w-5xl overflow-x-auto overscroll-x-contain">
        <div role="tablist" aria-label={copy.tabList} className="flex w-max min-w-full gap-1 border-b border-border">
          {tabs.map((item) => {
            const selected = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`edition-tab-${item.id}`}
                aria-selected={selected}
                aria-controls={`edition-panel-${item.id}`}
                className={cn(
                  "-mb-px shrink-0 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
                  selected
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
                onClick={(event) => {
                  setTab(item.id);
                  event.currentTarget.scrollIntoView({ inline: "nearest", block: "nearest" });
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        role="tabpanel"
        id={`edition-panel-${tab}`}
        aria-labelledby={`edition-tab-${tab}`}
        className={participantsWide ? "w-full" : "mx-auto w-full max-w-5xl"}
      >
        {tab === "overview" && (
          summary ? (
            <OverviewPanel summary={summary} />
          ) : (
            <EmptyTab
              title={copy.emptyWorkbookTitle}
              body={copy.emptyWorkbookBody}
            />
          )
        )}
        {tab === "participants" && (
          participants.length > 0 ? (
            <ParticipantsPanel participants={participants} />
          ) : (
            <EmptyTab
              title={copy.emptyParticipantsTitle}
              body={hasFile ? copy.emptyParticipantsFile : copy.emptyParticipantsNone}
            />
          )
        )}
        {tab === "financial" && (
          hasFile ? (
            <FinancialPanel
              participants={participants}
              expenses={expenses}
              incomes={incomes}
              sponsorships={sponsorships}
            />
          ) : (
            <EmptyTab
              title={copy.emptyFinancialTitle}
              body={copy.emptyFinancialBody}
            />
          )
        )}
        {tab === "changes" && <ChangesPanel comparison={comparison} />}
      </div>
    </div>
  );
}

function formatSigned(locale: Locale, value: number, money: boolean) {
  const formatted = new Intl.NumberFormat(locale, {
    signDisplay: "exceptZero",
    minimumFractionDigits: money ? 2 : 0,
    maximumFractionDigits: money ? 2 : 0,
  }).format(value);
  return money ? `${formatted}\u00a0Lei` : formatted;
}

function ChangesPanel({ comparison }: { comparison: EditionComparison | null }) {
  const { locale, copy } = useLocale();

  if (!comparison || !comparison.previous) {
    return <EmptyTab title={copy.changesFirstTitle} body={copy.changesFirstBody} />;
  }
  const previous = comparison.previous;
  const previousFigures = comparison.previousFigures;
  if (!previousFigures) {
    return (
      <EmptyTab
        title={copy.changesNoFileTitle}
        body={fill(copy.changesNoFileBody, { name: previous.name })}
      />
    );
  }

  const groups: { title: string; rows: { id: string; label: string; kind: "count" | "money"; lowerIsBetter?: boolean }[] }[] = [
    {
      title: copy.changesAttendance,
      rows: [
        { id: "form", label: copy.formRespondents, kind: "count" },
        { id: "people", label: copy.colPeople, kind: "count" },
        { id: "new", label: copy.newThisEdition, kind: "count" },
      ],
    },
    {
      title: copy.financial,
      rows: [
        { id: "income", label: copy.totalIncome, kind: "money" },
        { id: "expenses", label: copy.totalExpenses, kind: "money", lowerIsBetter: true },
        { id: "sponsorships", label: copy.totalSponsorships, kind: "money" },
      ],
    },
  ];

  return (
    <div className="space-y-6">
      {groups.map((group, index) => (
        <section key={group.title} className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-sm font-medium text-muted-foreground">{group.title}</h3>
            {index === 0 && (
              <p className="truncate text-sm font-bold text-black dark:text-white">
                {fill(copy.changesComparedWith, { name: previous.name })}
              </p>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {group.rows.map((row) => (
              <ChangeCard
                key={row.id}
                label={row.label}
                kind={row.kind}
                lowerIsBetter={row.lowerIsBetter}
                current={figureValue(comparison.current, row.id)}
                previous={figureValue(previousFigures, row.id)}
                locale={locale}
                previousLabel={copy.changesPrevious}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function figureValue(figures: EditionFigures, id: string) {
  switch (id) {
    case "form":
      return figures.formRespondents;
    case "people":
      return figures.headcount;
    case "new":
      return figures.newFormRespondents;
    case "income":
      return Number(figures.totalIncome);
    case "expenses":
      return Number(figures.totalExpenses);
    case "sponsorships":
      return Number(figures.totalSponsorships);
    default:
      return 0;
  }
}

function ChangeCard({
  label,
  kind,
  lowerIsBetter = false,
  current,
  previous,
  locale,
  previousLabel,
}: {
  label: string;
  kind: "count" | "money";
  lowerIsBetter?: boolean;
  current: number;
  previous: number;
  locale: Locale;
  previousLabel: string;
}) {
  const delta = current - previous;
  const money = kind === "money";
  const display = (value: number) =>
    money ? formatEditionMoney(locale, value.toFixed(2)) : new Intl.NumberFormat(locale).format(value);
  const Direction = delta > 0 ? ArrowUp : delta < 0 ? ArrowDown : Minus;
  const favorable = lowerIsBetter ? delta < 0 : delta > 0;

  return (
    <Card>
      <CardHeader className="space-y-0 pb-2">
        <div className="flex items-start justify-between gap-2">
          <CardDescription className="min-w-0 pt-1 leading-5">{label}</CardDescription>
          <span
            className={cn(
              "inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-1 text-xs font-semibold tabular-nums shadow-sm",
              delta !== 0 && favorable && "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
              delta !== 0 && !favorable && "bg-red-500/15 text-red-600 dark:text-red-400",
              delta === 0 && "bg-secondary text-muted-foreground",
            )}
          >
            <Direction className="size-3.5" aria-hidden="true" />
            {delta !== 0 && formatSigned(locale, delta, money)}
          </span>
        </div>
        <p className="pt-3 text-3xl font-semibold tabular-nums tracking-tight">{display(current)}</p>
      </CardHeader>
      <CardContent>
        <p className="text-sm tabular-nums text-muted-foreground">
          {previousLabel} {display(previous)}
        </p>
      </CardContent>
    </Card>
  );
}

function OverviewPanel({
  summary,
}: {
  summary: { formRespondents: number; newFormRespondents: string[] };
}) {
  const { copy } = useLocale();
  const newCount = summary.newFormRespondents.length;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
      <Card>
        <CardHeader className="space-y-0">
          <CardDescription className="inline-flex items-center gap-1.5">
            <Users className="size-3.5" aria-hidden="true" />
            {copy.formRespondents}
          </CardDescription>
          <p className="pt-3 text-4xl font-semibold tabular-nums tracking-tight">
            {summary.formRespondents}
          </p>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader className="space-y-0">
          <CardTitle className="text-base">{copy.newThisEdition}</CardTitle>
        </CardHeader>
        <CardContent>
          {newCount === 0 ? (
            <p className="text-sm text-muted-foreground">{copy.noNewRespondents}</p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {summary.newFormRespondents.map((name) => (
                <li key={name} className="flex min-w-0 items-center gap-3 rounded-lg border border-border px-3 py-2">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-medium">
                    {nameInitials(name)}
                  </span>
                  <span className="truncate text-sm">{name}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function ParticipantsPanel({ participants }: { participants: EditionParticipantRow[] }) {
  const { locale, copy } = useLocale();
  const cell = "whitespace-nowrap px-3 py-2.5";

  return (
    <div className="flex justify-center">
      <div className="max-w-full overflow-x-auto rounded-xl border border-border">
        <table className="w-max text-left text-sm">
          <thead className="border-b border-border text-xs text-muted-foreground">
            <tr>
              <th className={`${cell} text-left font-medium`}>{copy.colName}</th>
              <th className={`${cell} text-left font-medium`}>{copy.colPhone}</th>
              <th className={`${cell} text-left font-medium`}>{copy.colEmail}</th>
              <th className={`${cell} text-left font-medium`}>{copy.colPeople}</th>
              <th className={`${cell} text-left font-medium`}>{copy.colAge}</th>
              <th className={`${cell} text-left font-medium`}>{copy.colPayment}</th>
              <th className={`${cell} text-right font-medium`}>{copy.colOp}</th>
              <th className={`${cell} text-right font-medium`}>{copy.colCash}</th>
              <th className={`${cell} text-left font-medium`}>{copy.colGdpr}</th>
              <th className={`${cell} text-left font-medium`}>{copy.colNews}</th>
              <th className={`${cell} text-left font-medium`}>{copy.colWhatsapp}</th>
              <th className={`${cell} text-left font-medium`}>{copy.colSurprise}</th>
            </tr>
          </thead>
          <tbody>
            {participants.map((person) => (
              <tr key={person.id} className="border-b border-border last:border-0">
                <td className={`${cell} font-medium`}>{person.name}</td>
                <td className={`${cell} text-muted-foreground`}>{person.phone ?? "—"}</td>
                <td className={`${cell} text-muted-foreground`}>{person.email ?? "—"}</td>
                <td className={`${cell} tabular-nums`}>{person.headcount}</td>
                <td className={cell}>{person.ageBand ?? "—"}</td>
                <td className={cell}>{person.paymentStatus ?? "—"}</td>
                <td className={`${cell} text-right tabular-nums`}>{formatEditionMoney(locale, person.opAmount)}</td>
                <td className={`${cell} text-right tabular-nums`}>{formatEditionMoney(locale, person.cashAmount)}</td>
                <td className={cell}>{person.gdpr ?? "—"}</td>
                <td className={cell}>{person.newsCote ?? "—"}</td>
                <td className={cell}>{person.whatsapp ?? "—"}</td>
                <td className={cell}>{person.surprise ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FinancialPanel({
  participants,
  expenses,
  incomes,
  sponsorships,
}: {
  participants: EditionParticipantRow[];
  expenses: EditionMoneyRow[];
  incomes: EditionIncomeRow[];
  sponsorships: EditionMoneyRow[];
}) {
  const { locale, copy } = useLocale();
  const money = (value: string | null) => formatEditionMoney(locale, value);
  const participationOp = sumMoney(participants.map((row) => row.opAmount));
  const participationCash = sumMoney(participants.map((row) => row.cashAmount));
  const incomeOp = sumMoney(incomes.map((row) => row.opAmount));
  const incomeCash = sumMoney(incomes.map((row) => row.cashAmount));
  const expenseTotal = sumMoney(expenses.map((row) => row.amount));
  const sponsorshipTotal = sumMoney(sponsorships.map((row) => row.amount));
  const totalIncome = participationOp + participationCash + incomeOp + incomeCash;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <TotalCard label={copy.totalIncome} value={totalIncome} />
        <TotalCard label={copy.totalExpenses} value={expenseTotal} />
        <TotalCard label={copy.totalSponsorships} value={sponsorshipTotal} />
      </div>

      <MoneyTable
        title={copy.income}
        columns={[copy.colName, copy.colOp, copy.colCash]}
        rows={[
          {
            id: "participation-op",
            cells: [copy.participationOp, money(participationOp.toFixed(2)), money(null)],
          },
          {
            id: "participation-cash",
            cells: [copy.participationCash, money(null), money(participationCash.toFixed(2))],
          },
          ...incomes.map((row) => ({
            id: row.id,
            cells: [row.name, money(row.opAmount), money(row.cashAmount)],
          })),
        ]}
        empty={copy.noIncome}
        footer={[
          copy.total,
          money((participationOp + incomeOp).toFixed(2)),
          money((participationCash + incomeCash).toFixed(2)),
        ]}
      />
      <MoneyTable
        title={copy.expenses}
        columns={[copy.colName, copy.amount]}
        rows={expenses.map((row) => ({
          id: row.id,
          cells: [row.name, money(row.amount)],
        }))}
        empty={copy.noExpenses}
        footer={[copy.total, money(expenseTotal.toFixed(2))]}
      />
      <MoneyTable
        title={copy.sponsorships}
        columns={[copy.colName, copy.amount]}
        rows={sponsorships.map((row) => ({
          id: row.id,
          cells: [row.name, money(row.amount)],
        }))}
        empty={copy.noSponsorships}
        footer={[copy.total, money(sponsorshipTotal.toFixed(2))]}
      />
    </div>
  );
}

function TotalCard({ label, value }: { label: string; value: number }) {
  const { locale } = useLocale();
  return (
    <Card>
      <CardHeader className="space-y-0 pb-2">
        <CardDescription>{label}</CardDescription>
        <p className="pt-2 text-2xl font-semibold tabular-nums tracking-tight">{formatEditionMoney(locale, value.toFixed(2))}</p>
      </CardHeader>
    </Card>
  );
}

function MoneyTable({
  title,
  description,
  columns,
  rows,
  empty,
  footer,
}: {
  title: string;
  description?: string;
  columns: string[];
  rows: { id: string; cells: string[] }[];
  empty: string;
  footer: string[];
}) {
  return (
    <Card>
      <CardHeader className="space-y-0">
        <CardTitle className="text-base">{title}</CardTitle>
        {description && <CardDescription className="mt-1.5">{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{empty}</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border text-xs text-muted-foreground">
              <tr>
                {columns.map((column, index) => (
                  <th
                    key={column}
                    className={cn(
                      "px-2 py-2 font-medium sm:px-3",
                      index === 0 ? "w-full" : "w-px whitespace-nowrap text-right",
                    )}
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-border last:border-0">
                  {row.cells.map((cell, index) => (
                    <td
                      key={`${row.id}-${index}`}
                      className={cn(
                        "px-2 py-2.5 sm:px-3",
                        index === 0 ? "break-words font-medium" : "w-px whitespace-nowrap text-right tabular-nums",
                      )}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-border bg-muted font-semibold">
                {footer.map((cell, index) => (
                  <td
                    key={index}
                    className={cn(
                      "px-2 py-2.5 sm:px-3",
                      index === 0 ? "break-words" : "w-px whitespace-nowrap text-right tabular-nums",
                    )}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        )}
      </CardContent>
    </Card>
  );
}
