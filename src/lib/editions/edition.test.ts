import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseEditionWorkbook } from "./parse-edition.ts";
import { buildImportSummary } from "./summary.ts";

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function zipStore(files: Record<string, string>): Uint8Array {
  const encoder = new TextEncoder();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;
  for (const [name, contents] of Object.entries(files)) {
    const data = encoder.encode(contents);
    const nameBytes = encoder.encode(name);
    const crc = crc32(data);
    const local = new Uint8Array(30 + nameBytes.length + data.length);
    const localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(8, 0, true);
    localView.setUint32(14, crc, true);
    localView.setUint32(18, data.length, true);
    localView.setUint32(22, data.length, true);
    localView.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    local.set(data, 30 + nameBytes.length);
    locals.push(local);
    const central = new Uint8Array(46 + nameBytes.length);
    const centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint32(16, crc, true);
    centralView.setUint32(20, data.length, true);
    centralView.setUint32(24, data.length, true);
    centralView.setUint16(28, nameBytes.length, true);
    centralView.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centrals.push(central);
    offset += local.length;
  }
  const eocd = new Uint8Array(22);
  const eocdView = new DataView(eocd.buffer);
  const centralSize = centrals.reduce((sum, part) => sum + part.length, 0);
  eocdView.setUint32(0, 0x06054b50, true);
  eocdView.setUint16(8, centrals.length, true);
  eocdView.setUint16(10, centrals.length, true);
  eocdView.setUint32(12, centralSize, true);
  eocdView.setUint32(16, offset, true);
  const out = new Uint8Array(offset + centralSize + eocd.length);
  let cursor = 0;
  for (const part of locals) {
    out.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centrals) {
    out.set(part, cursor);
    cursor += part.length;
  }
  out.set(eocd, cursor);
  return out;
}

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function columnLetter(index: number): string {
  let n = index + 1;
  let letters = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

function inlineCell(row: number, column: number, value: string): string {
  const ref = `${columnLetter(column)}${row}`;
  return `<c r="${ref}" t="inlineStr"><is><t>${xmlEscape(value)}</t></is></c>`;
}

function numberCell(row: number, column: number, value: number): string {
  const ref = `${columnLetter(column)}${row}`;
  return `<c r="${ref}"><v>${value}</v></c>`;
}

function sheetXml(rows: string[]): string {
  return `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows.join("")}</sheetData></worksheet>`;
}

function headerRow(headers: string[]): string {
  return `<row r="1">${headers.map((header, index) => inlineCell(1, index, header)).join("")}</row>`;
}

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
];

function participantRow(
  row: number,
  values: {
    name: string;
    phone: string;
    headcount: number;
    op?: number;
    cash?: number;
  },
): string {
  const cells = [
    numberCell(row, 0, row - 1),
    inlineCell(row, 1, values.name),
    inlineCell(row, 2, values.phone),
    numberCell(row, 4, values.headcount),
  ];
  if (values.op != null) cells.push(numberCell(row, 11, values.op));
  if (values.cash != null) cells.push(numberCell(row, 12, values.cash));
  return `<row r="${row}">${cells.join("")}</row>`;
}

function editionWorkbook(): Uint8Array {
  const participants = [headerRow(PARTICIPANT_HEADERS)];
  participants.push(
    participantRow(2, {
      name: "First Participant",
      phone: "0728158900",
      headcount: 1,
      cash: 100,
    }),
  );
  participants.push(
    participantRow(3, {
      name: "Second Participant",
      phone: "0728158901",
      headcount: 4,
      op: 280,
    }),
  );
  for (let index = 3; index <= 15; index++) {
    participants.push(
      participantRow(index + 1, {
        name: `Participant ${index}`,
        phone: `07281589${String(index).padStart(2, "0")}`,
        headcount: 1,
      }),
    );
  }

  const expenses = [
    headerRow(["nume", "suma"]),
    `<row r="2">${inlineCell(2, 0, "Unpaid expense")}</row>`,
    `<row r="3">${inlineCell(3, 0, "Hall")}${numberCell(3, 1, 200)}</row>`,
    `<row r="4">${inlineCell(4, 0, "Food")}${numberCell(4, 1, 150)}</row>`,
    `<row r="5">${inlineCell(5, 0, "Prizes")}${numberCell(5, 1, 80)}</row>`,
    `<row r="6">${inlineCell(6, 0, "Prints")}${numberCell(6, 1, 40)}</row>`,
    `<row r="7">${inlineCell(7, 0, "Transport")}${numberCell(7, 1, 25)}</row>`,
  ];

  const incomes = [
    headerRow(["nume", "op", "cash", "total"]),
    `<row r="2">${inlineCell(2, 0, "Cartoane, magneti, sacoșe")}${numberCell(2, 2, 385)}</row>`,
  ];

  const sponsorships = [
    headerRow(["nume", "suma"]),
    `<row r="2">${inlineCell(2, 0, "Sponsor One")}${numberCell(2, 1, 500)}</row>`,
    `<row r="3">${inlineCell(3, 0, "Sponsor Two")}${numberCell(3, 1, 300)}</row>`,
  ];

  return zipStore({
    "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Participanti" sheetId="1" r:id="rId1"/><sheet name="Cheltuieli" sheetId="2" r:id="rId2"/><sheet name="Venituri" sheetId="3" r:id="rId3"/><sheet name="Sponsorizari" sheetId="4" r:id="rId4"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/><Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet4.xml"/></Relationships>`,
    "xl/worksheets/sheet1.xml": sheetXml(participants),
    "xl/worksheets/sheet2.xml": sheetXml(expenses),
    "xl/worksheets/sheet3.xml": sheetXml(incomes),
    "xl/worksheets/sheet4.xml": sheetXml(sponsorships),
  });
}

describe("edition workbook import", () => {
  const workbook = parseEditionWorkbook(editionWorkbook());

  it("imports the edition 3 template without problems", () => {
    assert.deepEqual(workbook.problems, []);
    assert.equal(workbook.participants.length, 15);
    assert.equal(workbook.participants[0]?.phone, "0728158900");
    assert.equal(workbook.participants[0]?.headcount, 1);
    assert.equal(workbook.participants[1]?.headcount, 4);
    assert.equal(workbook.participants[1]?.opAmount, 280);
    assert.equal(workbook.participants[0]?.cashAmount, 100);
    assert.equal(workbook.expenses.length, 6);
    assert.equal(workbook.expenses[0]?.amount, null);
    assert.equal(workbook.incomes.length, 1);
    assert.equal(workbook.incomes[0]?.name, "Cartoane, magneti, sacoșe");
    assert.equal(workbook.incomes[0]?.cashAmount, 385);
    assert.equal(workbook.incomes[0]?.opAmount, null);
    assert.equal(workbook.sponsorships.length, 2);
  });

  it("rejects a file that is not a workbook", () => {
    const parsed = parseEditionWorkbook(new Uint8Array([1, 2, 3, 4]));
    assert.equal(parsed.problems[0]?.message, "The file is not a readable Excel workbook.");
  });

  it("reports a missing sheet and invalid participant fields", () => {
    const missing = parseEditionWorkbook(
      zipStore({
        "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Participanti" sheetId="1" r:id="rId1"/></sheets></workbook>`,
        "xl/_rels/workbook.xml.rels": `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
        "xl/worksheets/sheet1.xml": sheetXml([headerRow(PARTICIPANT_HEADERS)]),
      }),
    );
    assert.equal(
      missing.problems.some((problem) => problem.sheet === "Cheltuieli"),
      true,
    );

    const invalid = parseEditionWorkbook(
      zipStore({
        "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Participanti" sheetId="1" r:id="rId1"/><sheet name="Cheltuieli" sheetId="2" r:id="rId2"/><sheet name="Venituri" sheetId="3" r:id="rId3"/><sheet name="Sponsorizari" sheetId="4" r:id="rId4"/></sheets></workbook>`,
        "xl/_rels/workbook.xml.rels": `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/><Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet4.xml"/></Relationships>`,
        "xl/worksheets/sheet1.xml": sheetXml([
          headerRow(PARTICIPANT_HEADERS),
          `<row r="2">${inlineCell(2, 1, "Bad Phone")}${inlineCell(2, 2, "123")}${numberCell(2, 4, 0)}</row>`,
          `<row r="3">${inlineCell(3, 1, "Formula Cash")}${inlineCell(3, 2, "0728158900")}${numberCell(3, 4, 1)}<c r="M3"><f>SUM(A1)</f><v>10</v></c></row>`,
        ]),
        "xl/worksheets/sheet2.xml": sheetXml([headerRow(["nume", "suma"])]),
        "xl/worksheets/sheet3.xml": sheetXml([headerRow(["nume", "op", "cash", "total"])]),
        "xl/worksheets/sheet4.xml": sheetXml([headerRow(["nume", "suma"])]),
      }),
    );
    assert.equal(
      invalid.problems.some((problem) => problem.message === "Telefon must be a 10-digit string."),
      true,
    );
    assert.equal(
      invalid.problems.some((problem) => problem.message === "Nr.pers. must be a whole number of at least 1."),
      true,
    );
    assert.equal(
      invalid.problems.some((problem) => problem.message === "Cash is a formula."),
      true,
    );
  });

  it("counts form respondents and lists first-time names once", () => {
    const summary = buildImportSummary(
      ["Burtan Cristina", "Ciobanu Maria", "Ciobanu Maria", "  liliana   palihovici "],
      ["Liliana Palihovici"],
    );
    assert.equal(summary.formRespondents, 4);
    assert.deepEqual(summary.newFormRespondents, ["Burtan Cristina", "Ciobanu Maria"]);
  });
});
