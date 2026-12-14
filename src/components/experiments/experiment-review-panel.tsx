import { ExperimentReviewForm } from "@/components/experiments/experiment-review-form";
import { ButtonLink } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/primitives";
import { EXPERIMENT_REVIEW_CRITERIA, type ExperimentReviewScores, type ExperimentReviewSummary } from "@/lib/experiment-reviews";
import { formatNumber } from "@/lib/format";

export function ExperimentReviewPanel({ slug, summary, loggedIn, existing }: {
  slug: string;
  summary: ExperimentReviewSummary;
  loggedIn: boolean;
  existing: ExperimentReviewScores | null;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="p-5">
        <Badge tone="success">Aberta sem prazo</Badge>
        <p className="mb-5 mt-3 text-sm text-muted">Dê uma nota de 1 a 5 por critério. Você pode atualizar sua avaliação a qualquer momento.</p>
        {loggedIn ? <ExperimentReviewForm slug={slug} existing={existing} /> : (
          <ButtonLink href={`/entrar?next=${encodeURIComponent(`/experimentos/${slug}#avaliacao`)}`}>Entrar para avaliar</ButtonLink>
        )}
      </Card>
      <Card className="p-5">
        <h3 className="text-base font-semibold text-ice">Médias da comunidade</h3>
        {summary.review_count === 0 ? <p className="mt-2 text-sm text-muted">Ainda não há avaliações.</p> : (
          <p className="mt-2 text-sm text-muted">{formatNumber(summary.review_count)} {summary.review_count === 1 ? "avaliação" : "avaliações"}</p>
        )}
        <dl className="mt-4 divide-y divide-navy-700">
          {EXPERIMENT_REVIEW_CRITERIA.map(({ key, label }, index) => (
            <div key={key} className="flex justify-between gap-2 py-2 text-sm">
              <dt className="text-muted">{label}</dt>
              <dd className="shrink-0 font-medium tabular-nums text-ice">
                {summary.averages[index] == null ? "—" : `${formatNumber(summary.averages[index])} / 5`}
              </dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
