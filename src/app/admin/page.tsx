import Link from "next/link";
import { FilePlus2, FlaskConical, Settings, Upload, Vote } from "lucide-react";
import { PageTitle, Panel } from "@/components/admin/fields";
import { AuditList, type AuditRow } from "@/components/admin/audit-list";
import { buttonClass } from "@/components/ui/button";
import { Stat } from "@/components/ui/primitives";
import { requireStaff } from "@/lib/auth";
import { formatNumber } from "@/lib/format";

export const metadata = { title: "Dashboard" };

export default async function AdminDashboard() {
  const { sb } = await requireStaff();
  const [{ data: stats }, { data: logs }] = await Promise.all([
    sb.rpc("admin_dashboard_stats"),
    sb.from("admin_audit_logs").select("*").order("created_at", { ascending: false }).limit(12),
  ]);
  const st = (stats ?? {}) as Record<string, number>;
  const items: [string, string][] = [
    ["users", "Usuários cadastrados"], ["experiments_published", "Experimentos publicados"], ["experiments_draft", "Experimentos em rascunho"],
    ["experiments_in_progress", "Em andamento"], ["experiments_completed", "Concluídos"], ["polls_open", "Votações abertas"],
    ["polls_scheduled", "Votações agendadas"], ["votes", "Votos válidos registrados"], ["prompts_published", "Prompts publicados"],
    ["models", "Modelos cadastrados"], ["materials_published", "Materiais publicados"], ["deletion_requests_pending", "Pedidos de exclusão pendentes"],
  ];
  return (
    <>
      <PageTitle title="Dashboard" description="Indicadores reais calculados diretamente do banco de dados."
        actions={
          <>
            <Link href="/admin/experimentos/novo" className={buttonClass("primary", "sm")}><FlaskConical size={14} aria-hidden /> Novo experimento</Link>
            <Link href="/admin/prompts/novo" className={buttonClass("secondary", "sm")}><FilePlus2 size={14} aria-hidden /> Novo prompt</Link>
            <Link href="/admin/materiais" className={buttonClass("secondary", "sm")}><Upload size={14} aria-hidden /> Novo material</Link>
            <Link href="/admin/votacoes" className={buttonClass("secondary", "sm")}><Vote size={14} aria-hidden /> Votações</Link>
            <Link href="/admin/configuracoes" className={buttonClass("ghost", "sm")}><Settings size={14} aria-hidden /> Configurações</Link>
          </>
        } />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {items.map(([k, label]) => <Stat key={k} label={label} value={formatNumber(st[k] ?? 0)} />)}
      </div>
      <div className="mt-8">
        <Panel title="Atividades administrativas recentes" actions={<Link href="/admin/auditoria" className="text-sm text-sky hover:underline">Ver tudo</Link>}>
          <AuditList rows={(logs ?? []) as AuditRow[]} />
        </Panel>
      </div>
    </>
  );
}
