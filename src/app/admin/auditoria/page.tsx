import Link from "next/link";
import { AuditList, type AuditRow } from "@/components/admin/audit-list";
import { PageTitle, Panel } from "@/components/admin/fields";
import { requireStaff } from "@/lib/auth";

export const metadata = { title: "Auditoria" };

export default async function AdminAudit({ searchParams }: { searchParams: Promise<{ origem?: string; entidade?: string; pagina?: string }> }) {
  const { sb } = await requireStaff();
  const { origem, entidade, pagina } = await searchParams;
  const page = Math.max(1, Number(pagina) || 1);
  let q = sb.from("admin_audit_logs").select("*", { count: "exact" }).order("created_at", { ascending: false }).range((page - 1) * 50, page * 50 - 1);
  if (origem) q = q.eq("source", origem);
  if (entidade) q = q.eq("entity_type", entidade);
  const { data, count } = await q;
  const qs = (p: number) => `/admin/auditoria?${new URLSearchParams({ ...(origem && { origem }), ...(entidade && { entidade }), pagina: String(p) })}`;
  return (
    <>
      <PageTitle title="Auditoria" description="Registros protegidos contra alteração por usuários. O proprietário da infraestrutura mantém acesso privilegiado ao banco." />
      <form className="mb-4 flex flex-wrap gap-2">
        <select name="origem" defaultValue={origem ?? ""} className="field h-10 w-44"><option value="">Todas as origens</option><option value="panel">Painel</option><option value="automation">Codex</option><option value="system">Sistema</option></select>
        <select name="entidade" defaultValue={entidade ?? ""} className="field h-10 w-56">
          <option value="">Todas as entidades</option>
          {["experiments", "experiment_participants", "experiment_materials", "prompts", "prompt_versions", "polls", "poll_options", "votes", "admin_roles", "profiles", "platform_settings", "ai_models", "categories"].map((e) => <option key={e} value={e}>{e}</option>)}
        </select>
        <button className="rounded-md border border-navy-700 px-3 text-sm text-ice">Filtrar</button>
      </form>
      <Panel title={`${count ?? 0} eventos`}><AuditList rows={(data ?? []) as AuditRow[]} showChanges /></Panel>
      <div className="mt-4 flex gap-3 text-sm">
        {page > 1 && <Link className="text-sky" href={qs(page - 1)}>← Anteriores</Link>}
        {(count ?? 0) > page * 50 && <Link className="text-sky" href={qs(page + 1)}>Próximos →</Link>}
      </div>
    </>
  );
}
