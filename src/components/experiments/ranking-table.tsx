import Link from "next/link";
import type { RankingRow } from "@/lib/types";
import { formatNumber } from "@/lib/format";

export function RankingTable({ rows, compact = false }: { rows: RankingRow[]; compact?: boolean }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-navy-700 bg-navy-900/70">
      <table className={`w-full text-sm ${compact ? "" : "min-w-[560px]"}`}>
        <caption className="sr-only">Ranking comunitário de modelos de IA</caption>
        <thead>
          <tr className="border-b border-navy-700 text-left text-xs text-muted">
            <th scope="col" className="w-12 px-4 py-3 font-medium">#</th>
            <th scope="col" className="px-4 py-3 font-medium">Modelo</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">Votos</th>
            {!compact && (
              <>
                <th scope="col" className="px-3 py-3 text-right font-medium">Vitórias</th>
                <th scope="col" className="px-3 py-3 text-right font-medium">Derrotas</th>
                <th scope="col" className="px-3 py-3 text-right font-medium">Empates</th>
                <th scope="col" className="px-3 py-3 text-right font-medium" title="Experimentos encerrados com votos válidos">Concluídos</th>
                <th scope="col" className="px-3 py-3 text-right font-medium" title="Taxa de vitórias">Taxa</th>
                <th scope="col" className="px-3 py-3 text-right font-medium">Disputados</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.model_id} className="border-b border-navy-700/50 last:border-0">
              <td className="px-4 py-3 font-mono text-xs text-muted">{r.rank_position ?? "—"}</td>
              <td className="px-4 py-3">
                <Link href={`/modelos/${r.model_slug}`} className="font-medium text-ice hover:underline hover:underline-offset-4">
                  {r.model_name}
                </Link>
                <span className="block text-xs text-muted">
                  {r.provider_name}
                  {r.model_version ? ` · ${r.model_version}` : ""}
                  {!compact && r.categories.length > 0 ? ` · ${r.categories.join(", ")}` : ""}
                </span>
              </td>
              <td className="px-4 py-3 text-right font-medium tabular-nums text-ice">{formatNumber(r.votes_received)}</td>
              {!compact && (
                <>
                  <td className="px-3 py-3 text-right tabular-nums text-muted">{r.wins}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-muted">{r.losses}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-muted">{r.ties}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-muted">{r.valid_results}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-muted">{r.win_rate != null ? `${r.win_rate.toLocaleString("pt-BR")}%` : "—"}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-muted">{r.disputed}</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
