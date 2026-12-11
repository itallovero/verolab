import { Badge } from "@/components/ui/primitives";
import { formatDateTime, formatNumber } from "@/lib/format";
import type { Participant, PollResults } from "@/lib/types";

export function ResultsPanel({ results, participants }: { results: PollResults; participants: Participant[] }) {
  const name = (id: string) => {
    const p = participants.find((x) => x.id === id);
    return p ? `${p.model_name}${p.model_version ? ` ${p.model_version}` : ""}` : "Participante";
  };
  const rows = results.results ?? [];
  const total = results.total_valid ?? 0;
  return (
    <div className="rounded-lg border border-navy-700 bg-navy-900/70 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium text-ice">Resultado da votação da comunidade VERO LAB.</p>
        {!results.final && <Badge tone="warning">Parcial — votação em andamento</Badge>}
      </div>
      <p className="mt-1 text-xs text-muted">
        {formatNumber(total)} {total === 1 ? "voto válido" : "votos válidos"}
        {results.invalidated ? ` · ${formatNumber(results.invalidated)} invalidado(s) com justificativa registrada` : ""}
        {" · "}de {formatDateTime(results.opens_at)} a {formatDateTime(results.closes_at)}
      </p>

      {results.final && total === 0 && (
        <p className="mt-4 rounded-md border border-navy-700 bg-navy-950/60 p-3 text-sm text-muted">
          A votação foi encerrada sem votos válidos. Nenhum vencedor foi declarado.
        </p>
      )}
      {results.final && total > 0 && !results.has_winner && (
        <p className="mt-4 rounded-md border border-warning/30 bg-warning/10 p-3 text-sm text-amber-200">
          Empate entre os participantes mais votados. Nenhum vencedor único foi declarado.
        </p>
      )}

      <ol className="mt-5 space-y-4">
        {rows.map((r) => (
          <li key={r.participant_id}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="flex items-center gap-2 text-ice">
                <span className="font-mono text-xs text-muted">{r.rank}º</span>
                {name(r.participant_id)}
                {r.is_winner && <Badge tone="success">Vencedor</Badge>}
                {r.is_tie && <Badge tone="warning">Empate</Badge>}
              </span>
              <span className="tabular-nums text-muted">
                {formatNumber(r.votes)} · <span className="text-ice">{r.percentage.toLocaleString("pt-BR")}%</span>
              </span>
            </div>
            {/* Escala fixa de 0 a 100% para não exagerar diferenças */}
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-navy-800" role="img" aria-label={`${r.percentage}% dos votos`}>
              <div className="h-full rounded-full bg-electric" style={{ width: `${Math.max(0, Math.min(100, r.percentage))}%` }} />
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-5 text-xs text-muted">
        Resultado de preferência da comunidade, não um benchmark científico. Um voto por conta autenticada não garante um voto por pessoa. Veja a <a className="text-sky underline underline-offset-2" href="/metodologia">metodologia</a>.
      </p>
    </div>
  );
}
