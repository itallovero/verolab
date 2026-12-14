export const EXPERIMENT_REVIEW_CRITERIA = [
  { key: "graphics", label: "Qualidade gráfica" },
  { key: "modeling", label: "Modelagem tridimensional" },
  { key: "physics", label: "Física" },
  { key: "animations", label: "Animações" },
  { key: "gameplay", label: "Gameplay" },
  { key: "immersion", label: "Imersão" },
  { key: "overall", label: "Impressão geral" },
] as const;

export type ExperimentReviewScores = Record<(typeof EXPERIMENT_REVIEW_CRITERIA)[number]["key"], number>;
export type ExperimentReviewSummary = { review_count: number; averages: (number | null)[] };
