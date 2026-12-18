import { inflateRawSync } from "node:zlib";

const LOCAL_SIG = 0x04034b50;
const CENTRAL_SIG = 0x02014b50;
const EOCD_SIG = 0x06054b50;

export type SheetCell = {
  value: string;
  formula: boolean;
};

export type SheetRow = {
  rowNumber: number;
  cells: Map<number, SheetCell>;
};

export type WorkbookSheet = {
  name: string;
  rows: SheetRow[];
};

function readU16(bytes: Uint8Array, offset: number): number {
  return bytes[offset]! | (bytes[offset + 1]! << 8);
}

function readU32(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset]! |
      (bytes[offset + 1]! << 8) |
      (bytes[offset + 2]! << 16) |
      (bytes[offset + 3]! << 24)) >>>
    0
  );
}

function decodeUtf8(bytes: Uint8Array): string {
  return new TextDecoder("utf-8").decode(bytes);
}

function findEocd(bytes: Uint8Array): number {
  const min = Math.max(0, bytes.length - 22 - 0xffff);
  for (let i = bytes.length - 22; i >= min; i--) {
    if (readU32(bytes, i) === EOCD_SIG) return i;
  }
  return -1;
}

function unzip(bytes: Uint8Array): Map<string, Uint8Array> {
  const files = new Map<string, Uint8Array>();
  const eocd = findEocd(bytes);
  if (eocd < 0) return files;
  const count = readU16(bytes, eocd + 10);
  let offset = readU32(bytes, eocd + 16);
  for (let i = 0; i < count; i++) {
    if (readU32(bytes, offset) !== CENTRAL_SIG) break;
    const method = readU16(bytes, offset + 10);
    const compressedSize = readU32(bytes, offset + 20);
    const nameLen = readU16(bytes, offset + 28);
    const extraLen = readU16(bytes, offset + 30);
    const commentLen = readU16(bytes, offset + 32);
    const localOff = readU32(bytes, offset + 42);
    const name = decodeUtf8(bytes.subarray(offset + 46, offset + 46 + nameLen));
    if (readU32(bytes, localOff) === LOCAL_SIG) {
      const localNameLen = readU16(bytes, localOff + 26);
      const localExtraLen = readU16(bytes, localOff + 28);
      const dataStart = localOff + 30 + localNameLen + localExtraLen;
      const packed = bytes.subarray(dataStart, dataStart + compressedSize);
      if (method === 0) files.set(name, packed);
      else if (method === 8) files.set(name, inflateRawSync(packed));
    }
    offset += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

function decodeXml(value: string): string {
  return value
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function columnIndexFromRef(ref: string): number {
  const letters = ref.match(/^[A-Z]+/i)?.[0]?.toUpperCase() ?? "";
  let index = 0;
  for (const char of letters) {
    index = index * 26 + (char.charCodeAt(0) - 64);
  }
  return Math.max(0, index - 1);
}

function attr(tag: string, name: string): string {
  return tag.match(new RegExp(`\\b${name}="([^"]*)"`, "i"))?.[1] ?? "";
}

function sharedStrings(xml: string): string[] {
  const values: string[] = [];
  const siRe = /<si\b[^>]*>([\s\S]*?)<\/si>/gi;
  let match: RegExpExecArray | null;
  while ((match = siRe.exec(xml))) {
    const texts = [...match[1]!.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/gi)].map((item) =>
      decodeXml(item[1] ?? ""),
    );
    values.push(texts.join(""));
  }
  return values;
}

function sheetRows(xml: string, strings: string[]): SheetRow[] {
  const rows: SheetRow[] = [];
  const rowRe = /<row\b([^>]*)>([\s\S]*?)<\/row>/gi;
  let rowMatch: RegExpExecArray | null;
  while ((rowMatch = rowRe.exec(xml))) {
    const rowNumber = Number.parseInt(attr(rowMatch[1] ?? "", "r"), 10);
    const cells = new Map<number, SheetCell>();
    const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/gi;
    let cellMatch: RegExpExecArray | null;
    while ((cellMatch = cellRe.exec(rowMatch[2] ?? ""))) {
      const meta = cellMatch[1] ?? "";
      const inner = cellMatch[2] ?? "";
      const index = columnIndexFromRef(attr(meta, "r"));
      const type = attr(meta, "t").toLowerCase();
      const formula = /<f\b/i.test(inner);
      let value = "";
      if (type === "inlinestr" || type === "str") {
        value = [...inner.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/gi)]
          .map((item) => decodeXml(item[1] ?? ""))
          .join("");
      } else {
        const raw = decodeXml(inner.match(/<v\b[^>]*>([\s\S]*?)<\/v>/i)?.[1] ?? "");
        if (type === "s" && raw) {
          const lookup = Number.parseInt(raw, 10);
          value = Number.isFinite(lookup) ? (strings[lookup] ?? "") : "";
        } else {
          value = raw;
        }
      }
      if (!value && !formula) continue;
      cells.set(index, { value, formula });
    }
    if (Number.isFinite(rowNumber) && cells.size > 0) {
      rows.push({ rowNumber, cells });
    }
  }
  return rows;
}

function workbookSheets(files: Map<string, Uint8Array>): Array<{ name: string; path: string }> {
  const workbook = decodeUtf8(files.get("xl/workbook.xml") ?? new Uint8Array());
  const rels = decodeUtf8(files.get("xl/_rels/workbook.xml.rels") ?? new Uint8Array());
  const targets = new Map<string, string>();
  for (const match of rels.matchAll(/<Relationship\b[^>]*\/>/gi)) {
    const tag = match[0];
    const id = attr(tag, "Id");
    const target = attr(tag, "Target");
    if (id && target) targets.set(id, target.replace(/^\//, ""));
  }
  const sheets: Array<{ name: string; path: string }> = [];
  for (const match of workbook.matchAll(/<sheet\b[^>]*\/>/gi)) {
    const tag = match[0];
    const name = decodeXml(attr(tag, "name"));
    const id = attr(tag, "id");
    const target = targets.get(id);
    if (!name || !target) continue;
    const path = target.startsWith("xl/") ? target : `xl/${target}`;
    sheets.push({ name, path });
  }
  return sheets;
}

export function readXlsxWorkbook(data: Uint8Array): WorkbookSheet[] {
  if (data.length < 4 || readU32(data, 0) !== LOCAL_SIG) return [];
  const files = unzip(data);
  const strings = sharedStrings(decodeUtf8(files.get("xl/sharedStrings.xml") ?? new Uint8Array()));
  return workbookSheets(files).map((sheet) => ({
    name: sheet.name,
    rows: sheetRows(decodeUtf8(files.get(sheet.path) ?? new Uint8Array()), strings),
  }));
}
