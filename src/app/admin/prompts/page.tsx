import Link from "next/link";
import { Plus } from "lucide-react";
import { PageTitle } from "@/components/admin/fields";
import { buttonClass } from "@/components/ui/button";
import { Badge, EmptyState } from "@/components/ui/primitives";
import { requireStaff } from "@/lib/auth";
import { STATUS_LABEL, formatDate } from "@/lib/format";
import type { PublicationStatus } from "@/lib/types";

export const metadata = { title: "Prompts" };

export default async function AdminPrompts() {
  const { sb } = await requireStaff();
  const { data } = await sb.from("prompts").select("id, code, slug, title, status, updated_at, prompt_versions!prompt_versions_prompt_id_fkey(count)").order("code", { ascending: false });
  const rows = (data ?? []) as unknown as { id: string; code: string; title: string; status: PublicationStatus; updated_at: string; prompt_versions: { count: number }[] }[];
  return (
    <>
      <PageTitle title="Prompts" description="Versões são imutáveis. Toda alteração de conteúdo cria uma nova versão com novo hash."
        actions={<Link href="/admin/prompts/novo" className={buttonClass("primary", "sm")}><Plus size={14} aria-hidden /> Novo prompt</Link>} />
      {rows.length === 0 ? <EmptyState title="Nenhum prompt cadastrado" /> : (
        <div className="overflow-x-auto rounded-lg border border-navy-700">
          <table className="w-full min-w-[560px] text-sm">
            <thead><tr className="border-b border-navy-700 text-left text-xs text-muted"><th className="px-4 py-3 font-medium">Código</th><th className="px-4 py-3 font-medium">Título</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Versões</th><th className="px-4 py-3 font-medium">Atualizado</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-navy-700/50 last:border-0">
                  <td className="px-4 py-3 font-mono text-xs text-sky">{r.code}</td>
                  <td className="px-4 py-3"><Link href={`/admin/prompts/${r.id}`} className="text-ice hover:underline">{r.title}</Link></td>
                  <td className="px-4 py-3"><Badge tone={r.status === "published" ? "success" : r.status === "draft" ? "warning" : "neutral"}>{STATUS_LABEL[r.status]}</Badge></td>
                  <td className="px-4 py-3 text-muted">{r.prompt_versions?.[0]?.count ?? 0}</td>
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
