import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { parseEditionWorkbook } from "./parse-edition.ts";
import { buildImportSummary } from "./summary.ts";

const workbookPath = new URL("../../../Editia-3.xlsx", import.meta.url);
const hasWorkbook = existsSync(workbookPath);

describe("edition workbook import", () => {
  const workbook = hasWorkbook
    ? parseEditionWorkbook(new Uint8Array(readFileSync(workbookPath)))
    : null;

  it("imports the edition 3 template without problems", { skip: !hasWorkbook }, () => {
    assert.ok(workbook);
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
    assert.equal(workbook?.sponsorships.length, 2);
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