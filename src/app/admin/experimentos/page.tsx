import Link from "next/link";
import { Plus } from "lucide-react";
import { importDraftAction } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { PageTitle, TextArea } from "@/components/admin/fields";
import { buttonClass } from "@/components/ui/button";
import { Badge, EmptyState } from "@/components/ui/primitives";
import { requireStaff } from "@/lib/auth";
import { sanitizeSearch } from "@/lib/data/experiments";
import { STAGE_LABEL, STATUS_LABEL, formatDate } from "@/lib/format";
import type { ExperimentStage, PublicationStatus } from "@/lib/types";

export const metadata = { title: "Experimentos" };

export default async function AdminExperiments({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const { sb } = await requireStaff();
  const { q, status } = await searchParams;
  let query = sb.from("experiments").select("id, code, slug, title, status, stage, is_featured, updated_at, category:categories(name), polls(status, opens_at, closes_at)").order("code", { ascending: false });
  const term = sanitizeSearch(q);
  if (term) query = query.or(`title.ilike.%${term}%,code.ilike.%${term}%,slug.ilike.%${term}%`);
  if (status) query = query.eq("status", status);
  const { data } = await query;
  const rows = (data ?? []) as unknown as { id: string; code: string; slug: string; title: string; status: PublicationStatus; stage: ExperimentStage; is_featured: boolean; updated_at: string; category: { name: string } | null }[];
  return (
    <>
      <PageTitle title="Experimentos" description="Todos os experimentos, incluindo rascunhos e arquivados."
        actions={<Link href="/admin/experimentos/novo" className={buttonClass("primary", "sm")}><Plus size={14} aria-hidden /> Novo experimento</Link>} />
      <details className="mb-5 rounded-lg border border-navy-700 p-4">
        <summary className="cursor-pointer text-sm font-medium text-sky">Importar rascunho</summary>
        <div className="mt-4">
          <ActionForm action={importDraftAction} submitLabel="Importar em rascunho">
            <TextArea label="JSON do rascunho" name="draft_json" rows={8} required hint="Use o formato do CLI. Atualiza rascunhos pelo slug e mantém a votação em preparação." />
          </ActionForm>
        </div>
      </details>
      <form className="mb-4 flex flex-col gap-2 sm:flex-row">
        <input name="q" defaultValue={q} placeholder="Buscar por título, código ou slug" className="field h-10 sm:max-w-sm" />
        <select name="status" defaultValue={status ?? ""} className="field h-10 sm:max-w-[180px]">
          <option value="">Todos os status</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className={buttonClass("secondary", "md", "h-10")}>Filtrar</button>
      </form>
      {rows.length === 0 ? (
        <EmptyState title="Nenhum experimento" description="Crie o primeiro experimento ou importe pelo Codex (npm run admin -- import)." />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-navy-700">
          <table className="w-full min-w-[640px] text-sm">
            <thead><tr className="border-b border-navy-700 text-left text-xs text-muted">
              <th className="px-4 py-3 font-medium">Código</th><th className="px-4 py-3 font-medium">Título</th><th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Etapa</th><th className="px-4 py-3 font-medium">Atualizado</th>
            </tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-navy-700/50 last:border-0 hover:bg-navy-900/60">
                  <td className="px-4 py-3 font-mono text-xs text-sky">{r.code}</td>
                  <td className="px-4 py-3"><Link href={`/admin/experimentos/${r.id}`} className="font-medium text-ice hover:underline">{r.title}</Link>
                    <span className="block text-xs text-muted">{r.category?.name ?? "Sem categoria"}{r.is_featured ? " · em destaque" : ""}</span></td>
                  <td className="px-4 py-3"><Badge tone={r.status === "published" ? "success" : r.status === "draft" ? "warning" : "neutral"}>{STATUS_LABEL[r.status]}</Badge></td>
                  <td className="px-4 py-3 text-muted">{STAGE_LABEL[r.stage]}</td>
                  <td className="px-4 py-3 text-xs text-muted">{formatDate(r.updated_at, true)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
