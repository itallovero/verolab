import Link from "next/link";
import { PageTitle, Panel } from "@/components/admin/fields";
import { Stat } from "@/components/ui/primitives";
import { requireStaff } from "@/lib/auth";
import { formatNumber } from "@/lib/format";

export const metadata = { title: "Analytics" };

const LABEL: Record<string, string> = {
  page_view: "Visualizações de página", experiment_view: "Visualizações de experimentos", prompt_view: "Visualizações de prompts",
  prompt_copy: "Cópias de prompts", prompt_download: "Downloads de prompts", material_click: "Cliques em materiais", play_click: "Cliques em projetos",
  repo_click: "Cliques em repositórios", share: "Compartilhamentos", vote_start: "Inícios de votação", login_start: "Inícios de login",
};

export default async function AdminAnalytics({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  const { sb } = await requireStaff();
  const days = [7, 30, 90].includes(Number((await searchParams).dias)) ? Number((await searchParams).dias) : 30;
  const { data, error } = await sb.rpc("admin_analytics_summary", { p_days: days });
  if (error) return <><PageTitle title="Analytics" /><p className="text-sm text-muted">Seu papel não permite consultar analytics.</p></>;
  const a = data as { by_type: Record<string, number>; sessions_estimated: number; authenticated_users_active: number; users_total: number; votes: number;
    daily_views: { day: string; views: number }[]; top_experiments: { code: string; title: string; views: number }[]; top_prompts: { code: string; title: string; views: number }[]; top_sources: { source: string; sessions: number }[] };
  const views = a.by_type.experiment_view ?? 0;
  const conversion = views > 0 ? ((a.votes / views) * 100).toFixed(1) : null;
  const max = Math.max(1, ...a.daily_views.map((d) => d.views));
  return (
    <>
      <PageTitle title="Analytics" description="Métricas próprias, sem fingerprinting. Sessões e visitantes são estimativas."
        actions={[7, 30, 90].map((d) => <Link key={d} href={`/admin/analytics?dias=${d}`} className={`rounded-md border px-3 py-1.5 text-sm ${d === days ? "border-electric text-ice" : "border-navy-700 text-muted"}`}>{d} dias</Link>)} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Visualizações de página" value={formatNumber(a.by_type.page_view ?? 0)} />
        <Stat label="Sessões (estimativa)" value={`≈ ${formatNumber(a.sessions_estimated)}`} hint="Identificador aleatório por aba" />
        <Stat label="Usuários cadastrados (total)" value={formatNumber(a.users_total)} hint={`${formatNumber(a.authenticated_users_active)} ativos no período`} />
        <Stat label="Votos no período" value={formatNumber(a.votes)} hint={conversion ? `≈ ${conversion}% das visualizações de experimentos` : undefined} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Eventos">
          <ul className="space-y-1.5 text-sm">{Object.entries(LABEL).map(([k, l]) => <li key={k} className="flex justify-between"><span className="text-muted">{l}</span><span className="tabular-nums text-ice">{formatNumber(a.by_type[k] ?? 0)}</span></li>)}</ul>
        </Panel>
        <Panel title="Visualizações por dia">
          {a.daily_views.length === 0 ? <p className="text-sm text-muted">Sem dados no período.</p> : (
            <div className="flex h-40 items-end gap-1" role="img" aria-label="Gráfico de visualizações por dia">
              {a.daily_views.map((d) => <div key={d.day} title={`${d.day}: ${d.views}`} className="flex-1 rounded-t bg-electric/80" style={{ height: `${(d.views / max) * 100}%` }} />)}
            </div>
          )}
        </Panel>
        <Panel title="Experimentos mais acessados">
          {a.top_experiments.length ? <ol className="space-y-1 text-sm">{a.top_experiments.map((x) => <li key={x.code} className="flex justify-between"><span className="text-ice"><span className="font-mono text-sky">{x.code}</span> {x.title}</span><span className="tabular-nums text-muted">{x.views}</span></li>)}</ol> : <p className="text-sm text-muted">Sem dados.</p>}
        </Panel>
        <Panel title="Prompts mais acessados">
          {a.top_prompts.length ? <ol className="space-y-1 text-sm">{a.top_prompts.map((x) => <li key={x.code} className="flex justify-between"><span className="text-ice"><span className="font-mono text-sky">{x.code}</span> {x.title}</span><span className="tabular-nums text-muted">{x.views}</span></li>)}</ol> : <p className="text-sm text-muted">Sem dados.</p>}
        </Panel>
        <Panel title="Origem do tráfego (UTM ou domínio de referência)">
          {a.top_sources.length ? <ol className="space-y-1 text-sm">{a.top_sources.map((x) => <li key={x.source} className="flex justify-between"><span className="text-ice">{x.source}</span><span className="tabular-nums text-muted">≈ {x.sessions} sessões</span></li>)}</ol> : <p className="text-sm text-muted">Sem dados.</p>}
          <p className="mt-3 text-xs text-muted">Use links como <code className="font-mono">?utm_source=instagram&amp;utm_medium=bio</code> nas redes sociais.</p>
        </Panel>
      </div>
    </>
  );
}
