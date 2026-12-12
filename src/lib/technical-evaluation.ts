import { z } from "zod";

const shortLabel = z.string().trim().min(1).max(100);
const notes = z.array(z.string().trim().min(1).max(400)).max(20);

export const technicalEvaluationSchema = z.object({
  question: z.string().trim().min(1).max(200),
  criteria: z.array(z.object({ label: shortLabel, short: shortLabel.max(20), max: z.number().int().min(1).max(100) })).min(3).max(12),
  entries: z.array(z.object({
    model_slug: shortLabel,
    label: shortLabel,
    reasoning: shortLabel.optional(),
    scores: z.array(z.number().int().nonnegative()).max(12),
    weaknesses: notes,
    awards: notes,
    incident: z.string().trim().min(1).max(2000).optional(),
  })).min(2).max(8),
  conclusion: z.string().trim().min(1).max(4000),
}).superRefine(({ criteria, entries }, ctx) => {
  if (criteria.reduce((sum, criterion) => sum + criterion.max, 0) !== 100) {
    ctx.addIssue({ code: "custom", path: ["criteria"], message: "Os pesos dos critérios precisam somar 100." });
  }
  if (new Set(entries.map(({ model_slug }) => model_slug)).size !== entries.length) {
    ctx.addIssue({ code: "custom", path: ["entries"], message: "Cada modelo só pode aparecer uma vez." });
  }
  entries.forEach((entry, index) => {
    if (entry.scores.length !== criteria.length || entry.scores.some((score, i) => score > criteria[i].max)) {
      ctx.addIssue({ code: "custom", path: ["entries", index, "scores"], message: "Informe uma nota dentro do peso de cada critério." });
    }
  });
});

export type TechnicalEvaluation = z.infer<typeof technicalEvaluationSchema>;
