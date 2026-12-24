import { fill, type Locale } from "@/lib/i18n/locale";

export type EditionCopy = {
  language: string;
  editions: string;
  editionsIntro: string;
  createEdition: string;
  allParticipants: string;
  allParticipantsIntro: string;
  exportParticipants: string;
  exportChoiceTitle: string;
  exportChoiceBody: string;
  exportFiltered: string;
  exportEveryone: string;
  attendances: string;
  totalPaid: string;
  peopleBrought: string;
  lastEdition: string;
  editionsAttended: string;
  searchParticipants: string;
  addFilter: string;
  filtersTitle: string;
  filtersHint: string;
  applyFilters: string;
  filterField: string;
  filterValue: string;
  filterGreater: string;
  filterLower: string;
  removeFilter: string;
  filterEdition: string;
  filterLastEditionDate: string;
  filterNoPayment: string;
  filterBroughtSomeone: string;
  filterCameAlone: string;
  clearFilters: string;
  directoryShown: string;
  noFilterMatches: string;
  noDirectoryYet: string;
  noDirectoryBody: string;
  noEditionsYet: string;
  noEditionsBody: string;
  imported: string;
  noFile: string;
  editionNumber: string;
  closeDialog: string;
  close: string;
  newEdition: string;
  newEditionBody: string;
  name: string;
  eventDate: string;
  cancel: string;
  creating: string;
  errorLoadEditions: string;
  errorLoadParticipants: string;
  errorCreateEdition: string;
  errorNameAndDate: string;
  errorLoadEdition: string;
  errorImport: string;
  errorXlsx: string;
  errorDelete: string;
  errorNotFound: string;
  errorNameRequired: string;
  errorDateRequired: string;
  errorNameOnly: string;
  errorUploadExcel: string;
  errorFileTooLarge: string;
  errorFileProblems: string;
  errorStorage: string;
  editionFallback: string;
  workbookImported: string;
  noWorkbookYet: string;
  editionActions: string;
  replaceExcel: string;
  downloadExcel: string;
  renameEdition: string;
  renameEditionTitle: string;
  renameEditionBody: string;
  renaming: string;
  errorRename: string;
  uploadExcel: string;
  dropExcel: string;
  dropExcelHint: string;
  deleteEdition: string;
  importing: string;
  problemRow: string;
  deleteBody: string;
  typeToConfirm: string;
  deleting: string;
  replaceTitle: string;
  replaceBody: string;
  replacing: string;
  replaceFile: string;
  tabList: string;
  overview: string;
  participants: string;
  financial: string;
  changes: string;
  changesComparedWith: string;
  changesPrevious: string;
  changesAttendance: string;
  changesFirstTitle: string;
  changesFirstBody: string;
  changesNoFileTitle: string;
  changesNoFileBody: string;
  emptyWorkbookTitle: string;
  emptyWorkbookBody: string;
  emptyParticipantsTitle: string;
  emptyParticipantsFile: string;
  emptyParticipantsNone: string;
  emptyFinancialTitle: string;
  emptyFinancialBody: string;
  formRespondents: string;
  newThisEdition: string;
  noNewRespondents: string;
  colName: string;
  colPhone: string;
  colEmail: string;
  colPeople: string;
  colAge: string;
  colPayment: string;
  colOp: string;
  colCash: string;
  colGdpr: string;
  colNews: string;
  colWhatsapp: string;
  colSurprise: string;
  participationOp: string;
  participationCash: string;
  expenses: string;
  sponsorships: string;
  income: string;
  totalIncome: string;
  totalExpenses: string;
  totalSponsorships: string;
  amount: string;
  total: string;
  noIncome: string;
  noExpenses: string;
  noSponsorships: string;
  problemHeaderMissing: string;
  problemMissingColumn: string;
  problemUnexpectedColumn: string;
  problemFormula: string;
  problemMustBeNumber: string;
  problemPhone: string;
  problemHeadcount: string;
  problemOpNumber: string;
  problemCashNumber: string;
  problemUnreadable: string;
  problemSheetMissing: string;
  workbook: string;
};

const en: EditionCopy = {
  language: "Language",
  editions: "Editions",
  editionsIntro:
    "Each bingo night lives here, apart from teams. Create the oldest edition first so the numbers follow the real order.",
  createEdition: "Create edition",
  allParticipants: "All participants",
  allParticipantsIntro: "From every edition.",
  exportParticipants: "Export Excel",
  exportChoiceTitle: "Filters are active",
  exportChoiceBody: "Export only the people who match, or the full list?",
  exportFiltered: "Filtered ({count})",
  exportEveryone: "Everyone ({count})",
  attendances: "Attendances",
  totalPaid: "Total paid",
  peopleBrought: "People brought",
  lastEdition: "Last edition",
  editionsAttended: "Editions attended",
  searchParticipants: "Search by name, phone, or email",
  addFilter: "Add filter",
  filtersTitle: "Filters",
  filtersHint: "Every kind of filter has to match. Within one kind, any value is enough.",
  applyFilters: "Apply",
  filterField: "Field",
  filterValue: "Value",
  filterGreater: "Greater than",
  filterLower: "Lower than",
  removeFilter: "Remove filter",
  filterEdition: "Edition",
  filterLastEditionDate: "Last edition date",
  filterNoPayment: "No payment",
  filterBroughtSomeone: "Brought someone",
  filterCameAlone: "Came alone",
  clearFilters: "Clear",
  directoryShown: "{count} of {total}",
  noFilterMatches: "No one matches these filters.",
  noDirectoryYet: "No participants yet",
  noDirectoryBody: "Import an edition workbook and the people show up here.",
  noEditionsYet: "No editions yet",
  noEditionsBody: "Create the first one, then upload its Excel workbook.",
  imported: "Imported",
  noFile: "No file",
  editionNumber: "Edition {number}",
  closeDialog: "Close dialog",
  close: "Close",
  newEdition: "New edition",
  newEditionBody: "The number is assigned automatically. Create the oldest edition first.",
  name: "Name",
  eventDate: "Event date",
  cancel: "Cancel",
  creating: "Creating…",
  errorLoadEditions: "Could not load editions.",
  errorLoadParticipants: "Could not load participants.",
  errorCreateEdition: "Could not create the edition.",
  errorNameAndDate: "Enter an edition name and the date it took place.",
  errorLoadEdition: "Could not load the edition.",
  errorImport: "Could not import the Excel file.",
  errorXlsx: "Upload an .xlsx file.",
  errorDelete: "Could not delete the edition.",
  errorNotFound: "Edition not found.",
  errorNameRequired: "Edition name is required.",
  errorDateRequired: "Enter the date the edition took place.",
  errorNameOnly: "Enter an edition name.",
  errorUploadExcel: "Upload an Excel file.",
  errorFileTooLarge: "The Excel file must be under 8 MB.",
  errorFileProblems: "The Excel file has problems. Nothing was saved.",
  errorStorage: "File storage is not configured.",
  editionFallback: "Edition",
  workbookImported: "Workbook imported",
  noWorkbookYet: "No workbook yet",
  editionActions: "Edition actions",
  replaceExcel: "Replace Excel file",
  downloadExcel: "Download Excel file",
  renameEdition: "Rename",
  renameEditionTitle: "Rename edition",
  renameEditionBody: "The number stays the same.",
  renaming: "Renaming…",
  errorRename: "Could not rename the edition.",
  uploadExcel: "Upload Excel file",
  dropExcel: "Drop the Excel file here",
  dropExcelHint: "Or click to choose an .xlsx file.",
  deleteEdition: "Delete edition",
  importing: "Importing…",
  problemRow: "row {row}",
  deleteBody:
    "This permanently removes {name}, its workbook, and every stored row. This cannot be undone.",
  typeToConfirm: "Type {name} to confirm.",
  deleting: "Deleting…",
  replaceTitle: "Replace Excel file",
  replaceBody: "{file} will replace every stored row for {name}. Other editions stay as they are.",
  replacing: "Replacing…",
  replaceFile: "Replace file",
  tabList: "Edition sections",
  overview: "Overview",
  participants: "Participants",
  financial: "Financial",
  changes: "How it went",
  changesComparedWith: "Compared with {name}.",
  changesPrevious: "Previous",
  changesAttendance: "Attendance",
  changesFirstTitle: "Nothing to compare yet",
  changesFirstBody: "This is the first edition.",
  changesNoFileTitle: "The previous edition has no workbook",
  changesNoFileBody: "{name} has no imported Excel file yet.",
  emptyWorkbookTitle: "No workbook yet",
  emptyWorkbookBody:
    "Use the actions menu to upload the Excel file. The summary appears after a successful import.",
  emptyParticipantsTitle: "No participants yet",
  emptyParticipantsFile: "This workbook has no named participants.",
  emptyParticipantsNone: "Upload the Excel file to see who completed the form.",
  emptyFinancialTitle: "No financial data yet",
  emptyFinancialBody: "Upload the Excel file to see income, expenses, and sponsorships.",
  formRespondents: "Form respondents",
  newThisEdition: "New this edition",
  noNewRespondents: "No new form respondents.",
  colName: "Name",
  colPhone: "Phone",
  colEmail: "Email",
  colPeople: "People",
  colAge: "Age",
  colPayment: "Payment",
  colOp: "OP",
  colCash: "Cash",
  colGdpr: "GDPR",
  colNews: "News-COTE",
  colWhatsapp: "WhatsApp",
  colSurprise: "Supriza BF",
  participationOp: "Participation OP",
  participationCash: "Participation cash",
  expenses: "Expenses",
  sponsorships: "Sponsorships",
  income: "Income",
  totalIncome: "Total income",
  totalExpenses: "Total expenses",
  totalSponsorships: "Total sponsorships",
  amount: "Amount",
  total: "Total",
  noIncome: "No income.",
  noExpenses: "No expenses.",
  noSponsorships: "No sponsorships.",
  problemHeaderMissing: "The header row is missing.",
  problemMissingColumn: 'Missing column "{name}".',
  problemUnexpectedColumn: 'Unexpected column "{name}".',
  problemFormula: "{label} is a formula.",
  problemMustBeNumber: "{label} must be a number.",
  problemPhone: "Telefon must be a 10-digit string.",
  problemHeadcount: "Nr.pers. must be a whole number of at least 1.",
  problemOpNumber: "OP must be a number.",
  problemCashNumber: "Cash must be a number.",
  problemUnreadable: "The file is not a readable Excel workbook.",
  problemSheetMissing: "This sheet is missing.",
  workbook: "Workbook",
};

const ro: EditionCopy = {
  language: "Limbă",
  editions: "Ediții",
  editionsIntro:
    "Fiecare seară de bingo este aici, separat de echipe. Creează mai întâi ediția cea mai veche, ca numerele să urmeze ordinea reală.",
  createEdition: "Creează ediție",
  allParticipants: "Toți participanții",
  allParticipantsIntro: "de la toate editiile",
  exportParticipants: "Exportă Excel",
  exportChoiceTitle: "Filtrele sunt active",
  exportChoiceBody: "Exporți doar persoanele care corespund, sau toată lista?",
  exportFiltered: "Doar filtrate ({count})",
  exportEveryone: "Toată lista ({count})",
  attendances: "Participări",
  totalPaid: "Total plătit",
  peopleBrought: "Persoane aduse",
  lastEdition: "Ultima ediție",
  editionsAttended: "Ediții la care a venit",
  searchParticipants: "Caută după nume, telefon sau email",
  addFilter: "Adaugă filtru",
  filtersTitle: "Filtre",
  filtersHint: "Fiecare fel de filtru trebuie să se potrivească. La același fel, e de ajuns oricare valoare.",
  applyFilters: "Aplică",
  filterField: "Câmp",
  filterValue: "Valoare",
  filterGreater: "Mai mare decât",
  filterLower: "Mai mic decât",
  removeFilter: "Elimină filtrul",
  filterEdition: "Ediție",
  filterLastEditionDate: "Data ultimei ediții",
  filterNoPayment: "Fără plată",
  filterBroughtSomeone: "A adus pe cineva",
  filterCameAlone: "A venit singur",
  clearFilters: "Resetează",
  directoryShown: "{count} din {total}",
  noFilterMatches: "Nimeni nu corespunde acestor filtre.",
  noDirectoryYet: "Niciun participant încă",
  noDirectoryBody: "Importă un registru și persoanele apar aici.",
  noEditionsYet: "Nicio ediție încă",
  noEditionsBody: "Creează-o pe prima, apoi încarcă registrul Excel.",
  imported: "Importat",
  noFile: "Fără fișier",
  editionNumber: "Ediția {number}",
  closeDialog: "Închide fereastra",
  close: "Închide",
  newEdition: "Ediție nouă",
  newEditionBody: "Numărul se atribuie automat. Creează mai întâi ediția cea mai veche.",
  name: "Nume",
  eventDate: "Data evenimentului",
  cancel: "Anulează",
  creating: "Se creează…",
  errorLoadEditions: "Edițiile nu au putut fi încărcate.",
  errorLoadParticipants: "Participanții nu au putut fi încărcați.",
  errorCreateEdition: "Ediția nu a putut fi creată.",
  errorNameAndDate: "Scrie numele ediției și data la care a avut loc.",
  errorLoadEdition: "Ediția nu a putut fi încărcată.",
  errorImport: "Fișierul Excel nu a putut fi importat.",
  errorXlsx: "Încarcă un fișier .xlsx.",
  errorDelete: "Ediția nu a putut fi ștearsă.",
  errorNotFound: "Ediția nu a fost găsită.",
  errorNameRequired: "Numele ediției este obligatoriu.",
  errorDateRequired: "Introdu data la care a avut loc ediția.",
  errorNameOnly: "Introdu un nume pentru ediție.",
  errorUploadExcel: "Încarcă un fișier Excel.",
  errorFileTooLarge: "Fișierul Excel trebuie să aibă sub 8 MB.",
  errorFileProblems: "Fișierul Excel are probleme. Nu s-a salvat nimic.",
  errorStorage: "Stocarea fișierelor nu este configurată.",
  editionFallback: "Ediție",
  workbookImported: "Registru importat",
  noWorkbookYet: "Niciun registru încă",
  editionActions: "Acțiuni ediție",
  replaceExcel: "Înlocuiește fișierul Excel",
  downloadExcel: "Descarcă fișierul Excel",
  renameEdition: "Redenumește",
  renameEditionTitle: "Redenumește ediția",
  renameEditionBody: "Numărul rămâne același.",
  renaming: "Se redenumește…",
  errorRename: "Ediția nu a putut fi redenumită.",
  uploadExcel: "Încarcă fișierul Excel",
  dropExcel: "Trage fișierul Excel aici",
  dropExcelHint: "Sau apasă ca să alegi un fișier .xlsx.",
  deleteEdition: "Șterge ediția",
  importing: "Se importă…",
  problemRow: "rândul {row}",
  deleteBody:
    "{name} se șterge definitiv, împreună cu registrul și toate rândurile salvate. Acțiunea nu poate fi anulată.",
  typeToConfirm: "Scrie {name} pentru a confirma.",
  deleting: "Se șterge…",
  replaceTitle: "Înlocuiește fișierul Excel",
  replaceBody: "{file} va înlocui toate rândurile salvate pentru {name}. Celelalte ediții rămân neschimbate.",
  replacing: "Se înlocuiește…",
  replaceFile: "Înlocuiește fișierul",
  tabList: "Secțiuni ediție",
  overview: "Rezumat",
  participants: "Participanți",
  financial: "Financiar",
  changes: "Cum a mers",
  changesComparedWith: "Față de {name}.",
  changesPrevious: "Anterior",
  changesAttendance: "Prezență",
  changesFirstTitle: "Nimic de comparat încă",
  changesFirstBody: "Aceasta este prima ediție.",
  changesNoFileTitle: "Ediția anterioară nu are registru",
  changesNoFileBody: "{name} nu are încă un fișier Excel importat.",
  emptyWorkbookTitle: "Niciun registru încă",
  emptyWorkbookBody:
    "Folosește meniul de acțiuni pentru a încărca fișierul Excel. Rezumatul apare după un import reușit.",
  emptyParticipantsTitle: "Niciun participant încă",
  emptyParticipantsFile: "Acest registru nu are participanți cu nume.",
  emptyParticipantsNone: "Încarcă fișierul Excel ca să vezi cine a completat formularul.",
  emptyFinancialTitle: "Nicio dată financiară încă",
  emptyFinancialBody: "Încarcă fișierul Excel ca să vezi veniturile, cheltuielile și sponsorizările.",
  formRespondents: "Formulare completate",
  newThisEdition: "Persoane ce au venit pentru prima data",
  noNewRespondents: "Niciun respondent nou.",
  colName: "Nume",
  colPhone: "Telefon",
  colEmail: "Email",
  colPeople: "Persoane",
  colAge: "Vârstă",
  colPayment: "Plată",
  colOp: "OP",
  colCash: "Cash",
  colGdpr: "GDPR",
  colNews: "News-COTE",
  colWhatsapp: "WhatsApp",
  colSurprise: "Supriza BF",
  participationOp: "Participare OP",
  participationCash: "Participare cash",
  expenses: "Cheltuieli",
  sponsorships: "Sponsorizări",
  income: "Venituri",
  totalIncome: "Total venituri",
  totalExpenses: "Total cheltuieli",
  totalSponsorships: "Total sponsorizări",
  amount: "Sumă",
  total: "Total",
  noIncome: "Niciun venit.",
  noExpenses: "Nicio cheltuială.",
  noSponsorships: "Nicio sponsorizare.",
  problemHeaderMissing: "Lipsește rândul de antet.",
  problemMissingColumn: "Lipsește coloana „{name}”.",
  problemUnexpectedColumn: "Coloană neașteptată: „{name}”.",
  problemFormula: "{label} este o formulă.",
  problemMustBeNumber: "{label} trebuie să fie un număr.",
  problemPhone: "Telefon trebuie să fie un șir de 10 cifre.",
  problemHeadcount: "Nr.pers. trebuie să fie un număr întreg de cel puțin 1.",
  problemOpNumber: "OP trebuie să fie un număr.",
  problemCashNumber: "Cash trebuie să fie un număr.",
  problemUnreadable: "Fișierul nu este un registru Excel lizibil.",
  problemSheetMissing: "Această foaie lipsește.",
  workbook: "Registru",
};

export const editionCopy: Record<Locale, EditionCopy> = { en, ro };

const exactMessages: Record<string, keyof EditionCopy> = {
  "Could not load editions.": "errorLoadEditions",
  "Could not load participants.": "errorLoadParticipants",
  "Could not create the edition.": "errorCreateEdition",
  "Enter an edition name and the date it took place.": "errorNameAndDate",
  "Could not load the edition.": "errorLoadEdition",
  "Could not import the Excel file.": "errorImport",
  "Upload an .xlsx file.": "errorXlsx",
  "Could not delete the edition.": "errorDelete",
  "Could not rename the edition.": "errorRename",
  "Edition not found.": "errorNotFound",
  "Edition name is required.": "errorNameRequired",
  "Enter the date the edition took place.": "errorDateRequired",
  "Enter an edition name.": "errorNameOnly",
  "Upload an Excel file.": "errorUploadExcel",
  "The Excel file must be under 8 MB.": "errorFileTooLarge",
  "The Excel file has problems. Nothing was saved.": "errorFileProblems",
  "File storage is not configured.": "errorStorage",
  "The header row is missing.": "problemHeaderMissing",
  "Telefon must be a 10-digit string.": "problemPhone",
  "Nr.pers. must be a whole number of at least 1.": "problemHeadcount",
  "OP must be a number.": "problemOpNumber",
  "Cash must be a number.": "problemCashNumber",
  "The file is not a readable Excel workbook.": "problemUnreadable",
  "This sheet is missing.": "problemSheetMissing",
};

export function translateEditionMessage(locale: Locale, message: string) {
  const copy = editionCopy[locale];
  const exact = exactMessages[message];
  if (exact) return copy[exact];

  const missingColumn = message.match(/^Missing column "(.+)"\.$/);
  if (missingColumn) return fill(copy.problemMissingColumn, { name: missingColumn[1] });

  const unexpectedColumn = message.match(/^Unexpected column "(.+)"\.$/);
  if (unexpectedColumn) return fill(copy.problemUnexpectedColumn, { name: unexpectedColumn[1] });

  const formula = message.match(/^(.+) is a formula\.$/);
  if (formula) return fill(copy.problemFormula, { label: formula[1] });

  const mustBeNumber = message.match(/^(.+) must be a number\.$/);
  if (mustBeNumber) return fill(copy.problemMustBeNumber, { label: mustBeNumber[1] });

  return message;
}

export function formatEditionDate(locale: Locale, isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function formatEditionUploadedAt(locale: Locale, iso: string) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export function formatEditionMoney(locale: Locale, value: string | null) {
  if (value == null) return "—";
  return `${new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value))}\u00a0Lei`;
}
