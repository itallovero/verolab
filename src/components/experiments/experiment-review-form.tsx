"use client";

import { useActionState, useState } from "react";
import { submitExperimentReview } from "@/app/actions/experiment-review";
import { Button } from "@/components/ui/button";
import { EXPERIMENT_REVIEW_CRITERIA, type ExperimentReviewScores } from "@/lib/experiment-reviews";

export function ExperimentReviewForm({ slug, existing }: { slug: string; existing: ExperimentReviewScores | null }) {
  const [scores, setScores] = useState<Partial<ExperimentReviewScores>>(existing ?? {});
  const [result, action, pending] = useActionState(submitExperimentReview.bind(null, slug), null);

  return (
    <form action={action} className="space-y-4">
      <fieldset disabled={pending} className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-medium text-ice">Sua avaliação</legend>
        {EXPERIMENT_REVIEW_CRITERIA.map(({ key, label }) => (
          <label key={key} className="grid gap-1 text-sm text-ice">
            {label}
            <select required name={key} className="field text-sm" value={scores[key] ?? ""}
              onChange={(event) => setScores({ ...scores, [key]: Number(event.currentTarget.value) || undefined })}>
              <option value="">Selecione</option>
              {[1, 2, 3, 4, 5].map((score) => <option key={score} value={score}>{score}</option>)}
            </select>
          </label>
        ))}
      </fieldset>
      <Button type="submit" disabled={pending}>
        {pending ? "Salvando…" : existing || result?.ok ? "Atualizar avaliação" : "Enviar avaliação"}
      </Button>
      {result?.ok && <p role="status" className="text-sm text-green-300">Avaliação salva.</p>}
      {result && !result.ok && <p role="alert" className="text-sm text-red-300">{result.message}</p>}
    </form>
  );
}
