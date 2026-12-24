export type EditionFigures = {
  formRespondents: number;
  headcount: number;
  newFormRespondents: number;
  totalIncome: string;
  totalExpenses: string;
  totalSponsorships: string;
};

export type EditionComparison = {
  previous: {
    id: string;
    number: number;
    name: string;
    hasFile: boolean;
  } | null;
  current: EditionFigures;
  previousFigures: EditionFigures | null;
};
