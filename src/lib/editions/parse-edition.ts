import { readXlsxWorkbook, type SheetCell, type SheetRow, type WorkbookSheet } from "./read-xlsx";

export type EditionImportProblem = {
  sheet: string;
  row: number | null;
  message: string;
};

export type ParsedParticipant = {
  sourceRow: number;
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
  opAmount: number | null;
  cashAmount: number | null;
};

export type ParsedNamedAmount = {
  sourceRow: number;
  name: string;
  amount: number | null;
};

export type ParsedIncome = {
  sourceRow: number;
  name: string;
  opAmount: number | null;
  cashAmount: number | null;
};

export type ParsedEditionWorkbook = {
  participants: ParsedParticipant[];
  expenses: ParsedNamedAmount[];
  incomes: ParsedIncome[];
  sponsorships: ParsedNamedAmount[];
  problems: EditionImportProblem[];
};

const PARTICIPANT_HEADERS = [
  "nr. crt.",
  "nume și prenume",
  "telefon",
  "email",
  "nr.pers.",
  "vârsta",
  "gdpr",
  "news-cote",
  "whatsap",
  "supriza bf",
  "achită",
  "op",
  "cash",
  "total",
] as const;

const EXPENSE_HEADERS = ["nume", "suma"] as const;
const INCOME_HEADERS = ["nume", "op", "cash", "total"] as const;
const SPONSOR_HEADERS = ["nume", "suma"] as const;

const REQUIRED_SHEETS = ["Participanti", "Cheltuieli", "Venituri", "Sponsorizari"] as const;

function headerKey(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("ro");
}

function textValue(cell: SheetCell | undefined): string {
  return cell?.value.trim() ?? "";
}

function headerMap(row: SheetRow | undefined): Map<string, number> {
  const headers = new Map<string, number>();
  if (!row) return headers;
  for (const [index, cell] of row.cells) {
    const key = headerKey(cell.value);
    if (key) headers.set(key, index);
  }
  return headers;
}

function checkHeaders(
  problems: EditionImportProblem[],
  sheet: string,
  headers: Map<string, number>,
  expected: readonly string[],
) {
  if (headers.size === 0) {
    problems.push({ sheet, row: 1, message: "The header row is missing." });
    return;
  }
  for (const name of expected) {
    if (!headers.has(name)) {
      problems.push({ sheet, row: 1, message: `Missing column "${name}".` });
    }
  }
  for (const name of headers.keys()) {
    if (!expected.includes(name)) {
      problems.push({ sheet, row: 1, message: `Unexpected column "${name}".` });
    }
  }
}

function cellAt(row: SheetRow, headers: Map<string, number>, name: string): SheetCell | undefined {
  const index = headers.get(name);
  if (index == null) return undefined;
  return row.cells.get(index);
}

function optionalText(cell: SheetCell | undefined): string | null {
  const value = textValue(cell);
  return value ? value : null;
}

function parseAmount(raw: string): number | null | undefined {
  if (!raw) return null;
  if (!/^-?\d+(\.\d+)?$/.test(raw)) return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? value : undefined;
}

function readAmount(
  problems: EditionImportProblem[],
  sheet: string,
  rowNumber: number,
  label: string,
  cell: SheetCell | undefined,
): number | null | undefined {
  if (cell?.formula) {
    problems.push({ sheet, row: rowNumber, message: `${label} is a formula.` });
    return undefined;
  }
  const parsed = parseAmount(textValue(cell));
  if (parsed === undefined) {
    problems.push({ sheet, row: rowNumber, message: `${label} must be a number.` });
  }
  return parsed;
}

function sheetByName(sheets: WorkbookSheet[], name: string): WorkbookSheet | undefined {
  return sheets.find((sheet) => sheet.name === name);
}

function parseParticipants(sheet: WorkbookSheet, problems: EditionImportProblem[]): ParsedParticipant[] {
  const headerRow = sheet.rows.find((row) => row.rowNumber === 1) ?? sheet.rows[0];
  const headers = headerMap(headerRow);
  checkHeaders(problems, sheet.name, headers, PARTICIPANT_HEADERS);
  if (problems.some((problem) => problem.sheet === sheet.name)) return [];

  const participants: ParsedParticipant[] = [];
  for (const row of sheet.rows) {
    if (row.rowNumber === headerRow?.rowNumber) continue;
    const name = textValue(cellAt(row, headers, "nume și prenume"));
    if (!name) continue;

    const phoneCell = cellAt(row, headers, "telefon");
    const phoneRaw = textValue(phoneCell);
    let phone: string | null = null;
    if (phoneRaw) {
      if (phoneCell?.formula || !/^\d{10}$/.test(phoneRaw)) {
        problems.push({
          sheet: sheet.name,
          row: row.rowNumber,
          message: "Telefon must be a 10-digit string.",
        });
      } else {
        phone = phoneRaw;
      }
    }

    const headcountCell = cellAt(row, headers, "nr.pers.");
    const headcountRaw = textValue(headcountCell);
    let headcount = 0;
    if (headcountCell?.formula || !/^\d+$/.test(headcountRaw) || Number(headcountRaw) < 1) {
      problems.push({
        sheet: sheet.name,
        row: row.rowNumber,
        message: "Nr.pers. must be a whole number of at least 1.",
      });
    } else {
      headcount = Number(headcountRaw);
    }

    const opAmount = readAmount(problems, sheet.name, row.rowNumber, "OP", cellAt(row, headers, "op"));
    const cashAmount = readAmount(problems, sheet.name, row.rowNumber, "Cash", cellAt(row, headers, "cash"));

    participants.push({
      sourceRow: row.rowNumber,
      name,
      phone,
      email: optionalText(cellAt(row, headers, "email")),
      headcount,
      ageBand: optionalText(cellAt(row, headers, "vârsta")),
      gdpr: optionalText(cellAt(row, headers, "gdpr")),
      newsCote: optionalText(cellAt(row, headers, "news-cote")),
      whatsapp: optionalText(cellAt(row, headers, "whatsap")),
      surprise: optionalText(cellAt(row, headers, "supriza bf")),
      paymentStatus: optionalText(cellAt(row, headers, "achită")),
      opAmount: opAmount ?? null,
      cashAmount: cashAmount ?? null,
    });
  }
  return participants;
}

function parseNamedAmounts(
  sheet: WorkbookSheet,
  problems: EditionImportProblem[],
  expected: readonly string[],
): ParsedNamedAmount[] {
  const headerRow = sheet.rows.find((row) => row.rowNumber === 1) ?? sheet.rows[0];
  const headers = headerMap(headerRow);
  checkHeaders(problems, sheet.name, headers, expected);
  if (problems.some((problem) => problem.sheet === sheet.name && problem.row === 1)) return [];

  const rows: ParsedNamedAmount[] = [];
  for (const row of sheet.rows) {
    if (row.rowNumber === headerRow?.rowNumber) continue;
    const name = textValue(cellAt(row, headers, "nume"));
    if (!name) continue;
    const amount = readAmount(problems, sheet.name, row.rowNumber, "Suma", cellAt(row, headers, "suma"));
    rows.push({
      sourceRow: row.rowNumber,
      name,
      amount: amount ?? null,
    });
  }
  return rows;
}

function parseIncomes(sheet: WorkbookSheet, problems: EditionImportProblem[]): ParsedIncome[] {
  const headerRow = sheet.rows.find((row) => row.rowNumber === 1) ?? sheet.rows[0];
  const headers = headerMap(headerRow);
  checkHeaders(problems, sheet.name, headers, INCOME_HEADERS);
  if (problems.some((problem) => problem.sheet === sheet.name && problem.row === 1)) return [];

  const rows: ParsedIncome[] = [];
  for (const row of sheet.rows) {
    if (row.rowNumber === headerRow?.rowNumber) continue;
    const name = textValue(cellAt(row, headers, "nume"));
    if (!name) continue;
    const opCell = cellAt(row, headers, "op");
    const cashCell = cellAt(row, headers, "cash");
    if (opCell?.formula || cashCell?.formula) continue;
    const opAmount = parseAmount(textValue(opCell));
    const cashAmount = parseAmount(textValue(cashCell));
    if (opAmount === undefined) {
      problems.push({ sheet: sheet.name, row: row.rowNumber, message: "OP must be a number." });
    }
    if (cashAmount === undefined) {
      problems.push({ sheet: sheet.name, row: row.rowNumber, message: "Cash must be a number." });
    }
    rows.push({
      sourceRow: row.rowNumber,
      name,
      opAmount: opAmount ?? null,
      cashAmount: cashAmount ?? null,
    });
  }
  return rows;
}

export function parseEditionWorkbook(data: Uint8Array): ParsedEditionWorkbook {
  const problems: EditionImportProblem[] = [];
  const sheets = readXlsxWorkbook(data);
  if (sheets.length === 0) {
    return {
      participants: [],
      expenses: [],
      incomes: [],
      sponsorships: [],
      problems: [{ sheet: "Workbook", row: null, message: "The file is not a readable Excel workbook." }],
    };
  }

  for (const name of REQUIRED_SHEETS) {
    if (!sheetByName(sheets, name)) {
      problems.push({ sheet: name, row: null, message: "This sheet is missing." });
    }
  }
  if (problems.length > 0) {
    return { participants: [], expenses: [], incomes: [], sponsorships: [], problems };
  }

  const participants = parseParticipants(sheetByName(sheets, "Participanti")!, problems);
  const expenses = parseNamedAmounts(sheetByName(sheets, "Cheltuieli")!, problems, EXPENSE_HEADERS);
  const incomes = parseIncomes(sheetByName(sheets, "Venituri")!, problems);
  const sponsorships = parseNamedAmounts(sheetByName(sheets, "Sponsorizari")!, problems, SPONSOR_HEADERS);

  return { participants, expenses, incomes, sponsorships, problems };
}
