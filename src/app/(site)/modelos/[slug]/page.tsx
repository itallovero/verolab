import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { RankingRefresh } from "@/components/experiments/ranking-refresh";
import { Badge, Container, EmptyState, Stat } from "@/components/ui/primitives";
import { Markdown } from "@/components/ui/markdown";
import { getModelBySlug } from "@/lib/data/models";
import { POLL_STATE_LABEL, formatDate, formatDuration, formatNumber } from "@/lib/format";

export const dynamic = "force-dynamic";
type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const d = await getModelBySlug(slug);
  if (!d) return { title: "Modelo não encontrado", robots: { index: false } };
  const name = `${d.model.name}${d.model.version ? ` ${d.model.version}` : ""}`;
  return { title: name, description: `Resultados de ${name} nos experimentos do VERO LAB.`, alternates: { canonical: `/modelos/${d.model.slug}` } };
}

const OUTCOME: Record<string, { label: string; tone: "success" | "danger" | "warning" | "neutral" | "blue" }> = {
  win: { label: "Vitória", tone: "success" },
  loss: { label: "Derrota", tone: "neutral" },
  tie: { label: "Empate", tone: "warning" },
  pending: { label: "Em andamento", tone: "blue" },
  no_votes: { label: "Sem votos válidos", tone: "neutral" },
  cancelled: { label: "Cancelado", tone: "danger" },
};

export default async function ModelPage({ params }: { params: Params }) {
  const { slug } = await params;
  const d = await getModelBySlug(slug);
  if (!d) notFound();
  const { model: m, stats, history, participations } = d;
  return (
    <Container className="max-w-5xl py-10 sm:py-14">
      <RankingRefresh />
      <Link href="/modelos" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ice"><ArrowLeft size={15} aria-hidden /> Modelos de IA</Link>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {m.provider && <Badge tone="blue">{m.provider.name}</Badge>}
        <Badge tone={m.info_source === "verified" ? "success" : "neutral"}>{m.info_source === "verified" ? "Informações verificadas" : "Informado pelo organizador"}</Badge>
      </div>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ice">{m.name}{m.version && <span className="text-muted"> {m.version}</span>}</h1>
      <p className="mt-2 text-sm text-muted">{[m.family && `Família ${m.family}`, m.platform && `Plataforma: ${m.platform}`, m.category].filter(Boolean).join(" · ")}</p>
      {m.description && <Markdown className="mt-4">{m.description}</Markdown>}
      {m.website && <a href={m.website} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-sm text-sky hover:underline">Site oficial <ExternalLink size={13} aria-hidden /></a>}

      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Votos recebidos" value={formatNumber(stats?.votes_received ?? 0)} />
        <Stat label="Disputados" value={stats?.disputed ?? 0} />
        <Stat label="Resultados válidos" value={stats?.valid_results ?? 0} />
        <Stat label="Vitórias" value={stats?.wins ?? 0} />
        <Stat label="Derrotas" value={stats?.losses ?? 0} />
        <Stat label="Empates" value={stats?.ties ?? 0} />
      </div>
      {stats && stats.valid_results > 0 && stats.valid_results < 3 && (
        <p className="mt-3 text-xs text-muted">Amostra pequena: {stats.valid_results} experimento(s) com resultado válido. Interprete com cautela.</p>
      )}

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-ice">Histórico nos experimentos</h2>
        {history.length === 0 && participations.length === 0 ? (
          <div className="mt-4"><EmptyState title="Sem participações publicadas" /></div>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-lg border border-navy-700">
            <table className="w-full min-w-[560px] text-sm">
              <thead><tr className="border-b border-navy-700 text-left text-xs text-muted">
                <th className="px-4 py-3 font-medium">Experimento</th><th className="px-4 py-3 font-medium">Situação</th>
                <th className="px-4 py-3 text-right font-medium">Votos</th><th className="px-4 py-3 text-right font-medium">Tempo informado</th>
              </tr></thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.experiment_code} className="border-b border-navy-700/50 last:border-0">
                    <td className="px-4 py-3"><Link href={`/experimentos/${h.experiment_slug}`} className="text-ice hover:underline"><span className="font-mono text-sky">{h.experiment_code}</span> {h.experiment_title}</Link>
                      <span className="block text-xs text-muted">{h.category_name ?? ""}{h.closes_at ? ` · ${POLL_STATE_LABEL[h.poll_state]} ${formatDate(h.closes_at)}` : ""}</span></td>
                    <td className="px-4 py-3"><Badge tone={OUTCOME[h.outcome].tone}>{OUTCOME[h.outcome].label}</Badge></td>
                    <td className="px-4 py-3 text-right tabular-nums text-muted">{h.votes != null ? `${formatNumber(h.votes)} de ${formatNumber(h.total)}` : "—"}</td>
                    <td className="px-4 py-3 text-right text-muted">{formatDuration(h.dev_time_value, h.dev_time_unit) ?? "—"}</td>
                  </tr>
                ))}
                {participations.filter((p) => !history.some((h) => h.experiment_code === p.experiment.code)).map((p) => (
                  <tr key={p.id} className="border-b border-navy-700/50 last:border-0">
                    <td className="px-4 py-3"><Link href={`/experimentos/${p.experiment.slug}`} className="text-ice hover:underline"><span className="font-mono text-sky">{p.experiment.code}</span> {p.experiment.title}</Link></td>
                    <td className="px-4 py-3"><Badge>Sem votação</Badge></td>
                    <td className="px-4 py-3 text-right text-muted">—</td>
                    <td className="px-4 py-3 text-right text-muted">{formatDuration(p.dev_time_value, p.dev_time_unit, p.dev_time_approximate) ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-muted">Tempos de execução são informados pelo organizador e não medem qualidade.</p>
      </section>
    </Container>
  );
}
