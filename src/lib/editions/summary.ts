export function normalizeRespondentName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLocaleLowerCase("ro");
}

export function displayRespondentName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

export type ImportSummary = {
  formRespondents: number;
  newFormRespondents: string[];
};

export function buildImportSummary(currentNames: string[], earlierNames: string[]): ImportSummary {
  const earlier = new Set(earlierNames.map((name) => normalizeRespondentName(name)).filter(Boolean));
  const seen = new Set<string>();
  const newFormRespondents: string[] = [];

  for (const name of currentNames) {
    const key = normalizeRespondentName(name);
    if (!key || earlier.has(key) || seen.has(key)) continue;
    seen.add(key);
    newFormRespondents.push(displayRespondentName(name));
  }

  newFormRespondents.sort((left, right) => left.localeCompare(right, "ro"));
  return {
    formRespondents: currentNames.length,
    newFormRespondents,
  };
}
