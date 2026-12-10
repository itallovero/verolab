import Link from "next/link";
import { PageTitle } from "@/components/admin/fields";
import { Badge, EmptyState } from "@/components/ui/primitives";
import { requireStaff } from "@/lib/auth";
import { MATERIAL_TYPE_LABEL, STATUS_LABEL, formatDate, hostOf } from "@/lib/format";
import type { MaterialType, PublicationStatus } from "@/lib/types";

export const metadata = { title: "Materiais" };

export default async function AdminMaterials({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { sb } = await requireStaff();
  const { status } = await searchParams;
  let q = sb.from("experiment_materials").select("id, title, type, status, url, storage_path, version, created_at, experiment:experiments(id, code, title), participant:experiment_participants(model_name)").order("created_at", { ascending: false }).limit(300);
  if (status) q = q.eq("status", status);
  const { data } = await q;
  const rows = (data ?? []) as unknown as { id: string; title: string; type: MaterialType; status: PublicationStatus; url: string | null; storage_path: string | null; version: string | null; created_at: string; experiment: { id: string; code: string; title: string }; participant: { model_name: string } | null }[];
  return (
    <>
      <PageTitle title="Materiais e evidências" description="Para cadastrar, editar ou enviar arquivos, abra a seção Materiais do experimento correspondente." />
      <form className="mb-4 flex gap-2">
        <select name="status" defaultValue={status ?? ""} className="field h-10 max-w-[200px]"><option value="">Todos</option>{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <button className="rounded-md border border-navy-700 px-3 text-sm text-ice">Filtrar</button>
      </form>
      {rows.length === 0 ? <EmptyState title="Nenhum material cadastrado" /> : (
        <div className="overflow-x-auto rounded-lg border border-navy-700">
          <table className="w-full min-w-[720px] text-sm">
            <thead><tr className="border-b border-navy-700 text-left text-xs text-muted"><th className="px-4 py-3 font-medium">Material</th><th className="px-4 py-3 font-medium">Experimento</th><th className="px-4 py-3 font-medium">Tipo</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Origem</th></tr></thead>
            <tbody>{rows.map((m) => (
              <tr key={m.id} className="border-b border-navy-700/50 last:border-0">
                <td className="px-4 py-3 text-ice">{m.title}{m.version && <span className="text-muted"> · v{m.version}</span>}<span className="block text-xs text-muted">{m.participant?.model_name ?? "geral"} · {formatDate(m.created_at)}</span></td>
                <td className="px-4 py-3"><Link href={`/admin/experimentos/${m.experiment.id}#materiais`} className="text-ice hover:underline"><span className="font-mono text-sky">{m.experiment.code}</span></Link></td>
                <td className="px-4 py-3 text-muted">{MATERIAL_TYPE_LABEL[m.type]}</td>
                <td className="px-4 py-3"><Badge tone={m.status === "published" ? "success" : m.status === "draft" ? "warning" : "neutral"}>{STATUS_LABEL[m.status]}</Badge></td>
                <td className="px-4 py-3 text-xs text-muted">{m.url ? hostOf(m.url) : "arquivo (Storage)"}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </>
  );
}
