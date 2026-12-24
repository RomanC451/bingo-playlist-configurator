import { displayRespondentName, normalizeRespondentName } from "./summary";

export type ParticipantAttendedEdition = {
  number: number;
  name: string;
  date: string | null;
};

export const directoryFilterFields = [
  "name",
  "phone",
  "email",
  "attendances",
  "totalPaid",
  "peopleBrought",
  "edition",
  "lastEdition",
  "lastEditionDate",
  "payment",
  "gdpr",
  "news",
  "whatsapp",
  "surprise",
] as const;

export type DirectoryFilterField = (typeof directoryFilterFields)[number];

export const numericFilterFields = ["attendances", "totalPaid", "peopleBrought"] as const;

export const choiceFilterFields = ["lastEdition", "payment", "gdpr", "news", "whatsapp", "surprise"] as const;

export type NumericFilterComparison = "gt" | "lt";

export function isNumericFilterField(field: DirectoryFilterField): boolean {
  return (numericFilterFields as readonly string[]).includes(field);
}

export function isChoiceFilterField(field: DirectoryFilterField): boolean {
  return (choiceFilterFields as readonly string[]).includes(field);
}

export type DirectoryFilterRule = {
  field: DirectoryFilterField;
  value: string;
  comparison?: NumericFilterComparison;
};

export type ParticipantDirectoryRow = {
  name: string;
  phone: string | null;
  email: string | null;
  attendances: number;
  totalPaid: string;
  peopleBrought: number;
  lastEditionName: string;
  lastEditionDate: string | null;
  paymentStatus: string | null;
  gdpr: string | null;
  newsCote: string | null;
  whatsapp: string | null;
  surprise: string | null;
  editions: ParticipantAttendedEdition[];
};

function cents(value: number | null) {
  if (value == null || !Number.isFinite(value)) return 0;
  return Math.round(value * 100);
}

function text(value: string | null) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

type DirectoryPerson = {
  name: string;
  phone: string | null;
  email: string | null;
  attendedEditions: Map<string, ParticipantAttendedEdition>;
  paidCents: number;
  headcountByEdition: Map<string, number>;
  lastEditionNumber: number;
  lastEditionName: string;
  lastEditionDate: string | null;
  paymentStatus: string | null;
  gdpr: string | null;
  newsCote: string | null;
  whatsapp: string | null;
  surprise: string | null;
};

export function buildParticipantDirectory(
  rows: {
    name: string;
    phone: string | null;
    email: string | null;
    headcount: number;
    opAmount: number | null;
    cashAmount: number | null;
    paymentStatus: string | null;
    gdpr: string | null;
    newsCote: string | null;
    whatsapp: string | null;
    surprise: string | null;
    editionId: string;
    editionNumber: number;
    editionName: string;
    editionDate: string | null;
  }[],
): ParticipantDirectoryRow[] {
  const ordered = [...rows].sort((left, right) => right.editionNumber - left.editionNumber);
  const people = new Map<string, DirectoryPerson>();

  for (const row of ordered) {
    const key = normalizeRespondentName(row.name);
    if (!key) continue;
    const phone = text(row.phone);
    const email = text(row.email);
    const paidCents = cents(row.opAmount) + cents(row.cashAmount);
    const existing = people.get(key);
    if (!existing) {
      people.set(key, {
        name: displayRespondentName(row.name),
        phone,
        email,
        attendedEditions: new Map([
          [
            row.editionId,
            {
              number: row.editionNumber,
              name: row.editionName,
              date: row.editionDate,
            },
          ],
        ]),
        paidCents,
        headcountByEdition: new Map([[row.editionId, row.headcount]]),
        lastEditionNumber: row.editionNumber,
        lastEditionName: row.editionName,
        lastEditionDate: row.editionDate,
        paymentStatus: text(row.paymentStatus),
        gdpr: text(row.gdpr),
        newsCote: text(row.newsCote),
        whatsapp: text(row.whatsapp),
        surprise: text(row.surprise),
      });
      continue;
    }
    if (!existing.attendedEditions.has(row.editionId)) {
      existing.attendedEditions.set(row.editionId, {
        number: row.editionNumber,
        name: row.editionName,
        date: row.editionDate,
      });
    }
    existing.paidCents += paidCents;
    existing.headcountByEdition.set(
      row.editionId,
      (existing.headcountByEdition.get(row.editionId) ?? 0) + row.headcount,
    );
    if (!existing.phone && phone) existing.phone = phone;
    if (!existing.email && email) existing.email = email;
    if (row.editionNumber !== existing.lastEditionNumber) continue;
    if (!existing.paymentStatus) existing.paymentStatus = text(row.paymentStatus);
    if (!existing.gdpr) existing.gdpr = text(row.gdpr);
    if (!existing.newsCote) existing.newsCote = text(row.newsCote);
    if (!existing.whatsapp) existing.whatsapp = text(row.whatsapp);
    if (!existing.surprise) existing.surprise = text(row.surprise);
  }

  return [...people.values()]
    .map((person) => ({
      name: person.name,
      phone: person.phone,
      email: person.email,
      attendances: person.attendedEditions.size,
      totalPaid: (person.paidCents / 100).toFixed(2),
      peopleBrought: [...person.headcountByEdition.values()].reduce(
        (sum, headcount) => sum + Math.max(0, headcount - 1),
        0,
      ),
      lastEditionName: person.lastEditionName,
      lastEditionDate: person.lastEditionDate,
      paymentStatus: person.paymentStatus,
      gdpr: person.gdpr,
      newsCote: person.newsCote,
      whatsapp: person.whatsapp,
      surprise: person.surprise,
      editions: [...person.attendedEditions.values()].sort((left, right) => right.number - left.number),
    }))
    .sort((left, right) => left.name.localeCompare(right.name, "ro"));
}

function foldSearchText(value: string) {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("ro")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

function includesText(actual: string | null, typed: string) {
  const value = foldSearchText(typed);
  if (!value) return false;
  return foldSearchText(actual ?? "").includes(value);
}

function equalsText(actual: string | null, typed: string) {
  const value = foldSearchText(typed);
  if (!value) return false;
  return foldSearchText(actual ?? "") === value;
}

function numericCompare(actual: number, typed: string, comparison: NumericFilterComparison | undefined) {
  const normalized = typed.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return false;
  const value = Number(normalized);
  return comparison === "lt" ? actual < value : actual > value;
}

function ruleMatches(person: ParticipantDirectoryRow, rule: DirectoryFilterRule) {
  switch (rule.field) {
    case "name":
      return includesText(person.name, rule.value);
    case "phone":
      return includesText(person.phone, rule.value);
    case "email":
      return includesText(person.email, rule.value);
    case "attendances":
      return numericCompare(person.attendances, rule.value, rule.comparison);
    case "totalPaid":
      return numericCompare(Number(person.totalPaid), rule.value, rule.comparison);
    case "peopleBrought":
      return numericCompare(person.peopleBrought, rule.value, rule.comparison);
    case "edition":
      return person.editions.some((edition) => {
        const value = foldSearchText(rule.value);
        if (!value) return false;
        return foldSearchText(edition.name).includes(value) || String(edition.number) === value;
      });
    case "lastEdition":
      return equalsText(person.lastEditionName, rule.value);
    case "lastEditionDate":
      return includesText(person.lastEditionDate, rule.value);
    case "payment":
      return equalsText(person.paymentStatus, rule.value);
    case "gdpr":
      return equalsText(person.gdpr, rule.value);
    case "news":
      return equalsText(person.newsCote, rule.value);
    case "whatsapp":
      return equalsText(person.whatsapp, rule.value);
    case "surprise":
      return equalsText(person.surprise, rule.value);
  }
}

export function filterParticipantDirectory(
  rows: ParticipantDirectoryRow[],
  filters: {
    query: string;
    rules: DirectoryFilterRule[];
  },
) {
  const query = foldSearchText(filters.query);
  const digits = query.replace(/\D/g, "");
  const grouped = new Map<DirectoryFilterField, DirectoryFilterRule[]>();
  for (const rule of filters.rules) {
    if (!rule.value.trim()) continue;
    const rules = grouped.get(rule.field) ?? [];
    rules.push(rule);
    grouped.set(rule.field, rules);
  }

  return rows.filter((person) => {
    for (const rules of grouped.values()) {
      if (!rules.some((rule) => ruleMatches(person, rule))) return false;
    }
    if (!query) return true;
    const fields = [person.name, person.phone ?? "", person.email ?? ""].map(foldSearchText);
    if (fields.some((field) => field.includes(query))) return true;
    const phoneDigits = (person.phone ?? "").replace(/\D/g, "");
    return digits.length >= 2 && phoneDigits.includes(digits);
  });
}
