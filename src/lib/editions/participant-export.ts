import type { EditionCopy } from "@/lib/i18n/editions";
import type { ParticipantDirectoryRow } from "./participant-directory";
import { buildXlsx, type XlsxCell } from "./write-xlsx";

function editionsCell(person: ParticipantDirectoryRow) {
  return person.editions
    .map((edition) => (edition.date ? `${edition.name} (${edition.date})` : edition.name))
    .join("; ");
}

export function participantWorkbook(people: ParticipantDirectoryRow[], copy: EditionCopy) {
  const header: XlsxCell[] = [
    copy.colName,
    copy.colPhone,
    copy.colEmail,
    copy.attendances,
    `${copy.totalPaid} (Lei)`,
    copy.peopleBrought,
    copy.lastEdition,
    copy.filterLastEditionDate,
    copy.colPayment,
    copy.colGdpr,
    copy.colNews,
    copy.colWhatsapp,
    copy.colSurprise,
    copy.editionsAttended,
  ];
  const rows = people.map((person): XlsxCell[] => [
    person.name,
    person.phone,
    person.email,
    person.attendances,
    Number(person.totalPaid),
    person.peopleBrought,
    person.lastEditionName,
    person.lastEditionDate,
    person.paymentStatus,
    person.gdpr,
    person.newsCote,
    person.whatsapp,
    person.surprise,
    editionsCell(person),
  ]);
  return buildXlsx(copy.allParticipants, [header, ...rows]);
}
