import { DevelopmentTimes } from "@/components/experiments/development-times";
import { Markdown } from "@/components/ui/markdown";
import type { TechnicalEvaluation } from "@/lib/technical-evaluation";
import type { Participant } from "@/lib/types";

const colors = ["#38bdf8", "#fbbf24", "#c4b5fd", "#5eead4"];
const decimal = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const timeFactors = { seconds: 1 / 60, minutes: 1, hours: 60, days: 1440 };
const panel = "min-w-0 rounded-lg border border-navy-700 bg-navy-900/70 p-4 sm:p-5";

export function TechnicalResults({ evaluation, participants }: { evaluation: TechnicalEvaluation; participants: Participant[] }) {
  const entries = evaluation.entries.flatMap((entry, index) => {
    const participant = participants.find((p) => p.model?.slug === entry.model_slug);
    if (!participant) return [];
    const minutes = (participant.dev_time_value ?? 0) * (participant.dev_time_unit ? timeFactors[participant.dev_time_unit] : 0);
    const total = entry.scores.reduce((sum, score) => sum + score, 0);
    return [{ ...entry, participant, total, minutes, color: colors[index % colors.length], efficiency: minutes ? total * 60 / minutes : null }];
  });
  if (entries.length < 2) return null;

  const technical = [...entries].sort((a, b) => b.total - a.total);
  const byTime = entries.filter((entry) => entry.minutes > 0).sort((a, b) => a.minutes - b.minutes);
  const efficient = [...byTime].sort((a, b) => (b.efficiency ?? 0) - (a.efficiency ?? 0));
  const fastest = byTime[0];
  const radius = 79;
  const maxMinutes = Math.max(1, ...byTime.map((entry) => entry.minutes));
  const axis = (i: number, length: number) => {
    const angle = i * 2 * Math.PI / evaluation.criteria.length - Math.PI / 2;
    return [180 + Math.cos(angle) * length, 125 + Math.sin(angle) * length];
  };
  const shape = (magnitudes: number[]) => magnitudes.map((m, i) => axis(i, m * radius).join(",")).join(" ");

  return (
    <div className="space-y-5">
      <p className="max-w-2xl text-sm leading-relaxed text-muted">Notas oficiais do organizador, baseadas nas demonstrações gravadas. A comunidade decide a votação popular.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className={panel}>
          <h3 className="font-semibold text-ice">Classificação técnica</h3>
          <ol className="mt-3 space-y-2 text-sm">
            {technical.map((entry, index) => (
              <li key={entry.model_slug} className="flex flex-wrap justify-between gap-x-2 text-ice">
                <span>{index + 1}º {entry.label} <span className="text-muted">· {entry.participant.project_name}</span></span>
                <strong className="text-sky">{entry.total} / 100</strong>
              </li>
            ))}
          </ol>
        </div>
        <div className={panel}>
          <h3 className="font-semibold text-ice">Classificação por velocidade</h3>
          <ol className="mt-3 space-y-2 text-sm">
            {byTime.map((entry, index) => (
              <li key={entry.model_slug} className="flex justify-between gap-2 text-ice">
                <span>{index + 1}º {entry.label}</span><span className="text-muted">{entry.minutes} min</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className={panel}>
        <h3 id="notas-tecnicas" className="font-semibold text-ice">Notas por critério</h3>
        <div className="mt-3 overflow-x-auto rounded" tabIndex={0} role="region" aria-labelledby="notas-tecnicas">
          <table aria-labelledby="notas-tecnicas" className="w-full min-w-[37rem] text-left text-sm tabular-nums">
            <thead className="text-muted"><tr>
              <th scope="col" className="px-2 py-2">Critério</th><th scope="col" className="px-2">Máx.</th>
              {entries.map((entry) => <th scope="col" className="px-2" key={entry.model_slug}>{entry.label}</th>)}
            </tr></thead>
            <tbody className="text-ice">
              {evaluation.criteria.map((criterion, index) => (
                <tr key={criterion.label} className="border-t border-navy-700">
                  <th scope="row" className="px-2 py-2 font-normal">{criterion.label}</th><td className="px-2">{criterion.max}</td>
                  {entries.map((entry) => <td className="px-2" key={entry.model_slug}>{entry.scores[index]}</td>)}
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-navy-600 font-semibold text-sky"><tr>
              <th scope="row" className="px-2 py-2">Total</th><td className="px-2">100</td>
              {entries.map((entry) => <td className="px-2" key={entry.model_slug}>{entry.total}</td>)}
            </tr></tfoot>
          </table>
        </div>
      </div>

      <DevelopmentTimes participants={byTime.map((entry) => entry.participant)} />
      {fastest && byTime.length > 1 && (
        <p className="text-sm leading-relaxed text-muted">
          {fastest.label} desenvolveu sua entrega em aproximadamente {new Intl.ListFormat("pt-BR").format(byTime.slice(1).map((entry) =>
            (100 * (1 - fastest.minutes / entry.minutes)).toLocaleString("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + "% menos tempo que " + entry.label))}.
          {technical[0].total > fastest.total && " Ficou " + (technical[0].total - fastest.total) + " pontos atrás do líder técnico."}
        </p>
      )}

      <div className="grid gap-3 lg:grid-cols-2">
        <figure className={panel}>
          <figcaption className="font-semibold text-ice" id="radar-tecnico">Perfil por critério</figcaption>
          <p className="mt-1 text-xs text-muted">Cada eixo mostra a nota como percentual do peso máximo.</p>
          <svg viewBox="0 0 360 248" className="mx-auto mt-3 w-full max-w-[23rem]" role="img" aria-labelledby="radar-tecnico">
            {[0.25, 0.5, 0.75, 1].map((level) =>
              <polygon key={level} points={shape(evaluation.criteria.map(() => level))} fill="none" stroke="#355174" />)}
            {evaluation.criteria.map((criterion, index) => {
              const [x, y] = axis(index, radius);
              const [tx, ty] = axis(index, radius + 21);
              return <g key={criterion.short}>
                <line x1="180" y1="125" x2={x} y2={y} stroke="#355174" />
                <text x={tx} y={ty} textAnchor="middle" dominantBaseline="middle" fill="#c4d4e8" fontSize="10">{criterion.short}</text>
              </g>;
            })}
            {entries.map((entry) => (
              <polygon key={entry.model_slug} points={shape(entry.scores.map((score, index) => score / evaluation.criteria[index].max))}
                fill={entry.color} fillOpacity="0.07" stroke={entry.color} strokeWidth="2" />
            ))}
          </svg>
          <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-ice">
            {entries.map((entry) => <li key={entry.model_slug} style={{ color: entry.color }}>{entry.label}</li>)}
          </ul>
        </figure>
        <figure className={panel}>
          <figcaption className="font-semibold text-ice" id="qualidade-tempo">Pontuação × tempo</figcaption>
          <p className="mt-1 text-xs text-muted">O eixo horizontal mostra minutos e o vertical mostra a nota de 0 a 100.</p>
          <svg viewBox="0 0 360 230" className="mx-auto mt-3 w-full max-w-[23rem]" role="img" aria-labelledby="qualidade-tempo">
            {[0, 25, 50, 75, 100].map((score) => {
              const y = 194 - score * 1.62;
              return <g key={score}><line x1="32" y1={y} x2="332" y2={y} stroke="#355174" /><text x="26" y={y + 4} textAnchor="end" fill="#c4d4e8" fontSize="10">{score}</text></g>;
            })}
            <text x="32" y="213" fill="#c4d4e8" fontSize="10">0 min</text>
            <text x="332" y="213" textAnchor="end" fill="#c4d4e8" fontSize="10">{maxMinutes} min</text>
            {byTime.map((entry, index) => {
              const x = 32 + entry.minutes / maxMinutes * 300;
              const y = 194 - entry.total * 1.62;
              return <g key={entry.model_slug}>
                <circle cx={x} cy={y} r="5" fill={entry.color}><title>{`${entry.label} · ${entry.minutes} min · ${entry.total} pontos`}</title></circle>
                <text x={x} y={y + (index % 2 ? 19 : -11)} textAnchor={x > 275 ? "end" : "middle"} fill={entry.color} fontSize="11">{entry.label}</text>
              </g>;
            })}
          </svg>
        </figure>
      </div>

      <div className={panel}>
        <h3 className="font-semibold text-ice">Eficiência temporal</h3>
        <p className="mt-1 text-sm text-muted">Pontuação técnica dividida pelo tempo de desenvolvimento em horas. O índice não mede tokens, custo computacional, energia ou qualidade absoluta.</p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {efficient.map((entry) => <li key={entry.model_slug} className="rounded-md bg-navy-950 p-3">
            <p className="text-xs text-muted">{entry.label}</p>
            <p className="mt-1 font-semibold text-ice">{decimal.format(entry.efficiency!)} <span className="text-xs font-normal text-muted">pontos/h</span></p>
          </li>)}
        </ul>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {entries.map((entry) => (
          <article key={entry.model_slug} className={panel}>
            <h3 className="font-semibold text-ice">{entry.label} · {entry.participant.project_name}</h3>
            {entry.reasoning && <p className="mt-1 text-xs text-muted">Raciocínio informado pelo organizador · {entry.reasoning}</p>}
            <h4 className="mt-4 text-sm font-medium text-sky">Premiações</h4>
            {entry.awards.length ? <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-ice">{entry.awards.map((item) => <li key={item}>{item}</li>)}</ul> : <p className="mt-1 text-sm text-muted">Sem premiação técnica.</p>}
            <h4 className="mt-4 text-sm font-medium text-sky">Limitações observadas</h4>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-ice">{entry.weaknesses.map((item) => <li key={item}>{item}</li>)}</ul>
            {entry.incident && <div className="mt-4 border-t border-navy-700 pt-3">
              <h4 className="text-sm font-medium text-sky">Ocorrência operacional</h4>
              <p className="mt-1 text-sm leading-relaxed text-muted">{entry.incident}</p>
            </div>}
          </article>
        ))}
      </div>

      <div className={panel}>
        <h3 className="mb-3 font-semibold text-ice">Conclusão editorial</h3>
        <Markdown>{evaluation.conclusion}</Markdown>
      </div>
    </div>
  );
}
