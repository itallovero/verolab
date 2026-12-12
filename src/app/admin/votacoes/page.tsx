import Link from "next/link";
import { PageTitle } from "@/components/admin/fields";
import { Badge, EmptyState } from "@/components/ui/primitives";
import { requireStaff } from "@/lib/auth";
import { POLL_STATE_LABEL, formatDateTime, pollStateFrom } from "@/lib/format";

export const metadata = { title: "Votações" };

export default async function AdminPolls() {
  const { sb } = await requireStaff();
  const { data } = await sb.from("polls").select("id, status, opens_at, closes_at, results_visibility, experiment:experiments(id, code, title), poll_options(count)").order("created_at", { ascending: false });
  const rows = (data ?? []) as unknown as { id: string; status: string; opens_at: string | null; closes_at: string | null; results_visibility: string; experiment: { id: string; code: string; title: string }; poll_options: { count: number }[] }[];
  return (
    <>
      <PageTitle title="Votações" description="Crie votações na seção Votação de cada experimento. A equipe não pode criar, alterar ou excluir votos." />
      {rows.length === 0 ? <EmptyState title="Nenhuma votação criada" /> : (
        <div className="overflow-x-auto rounded-lg border border-navy-700">
          <table className="w-full min-w-[720px] text-sm">
            <thead><tr className="border-b border-navy-700 text-left text-xs text-muted"><th className="px-4 py-3 font-medium">Experimento</th><th className="px-4 py-3 font-medium">Estado</th><th className="px-4 py-3 font-medium">Abertura</th><th className="px-4 py-3 font-medium">Encerramento</th><th className="px-4 py-3 font-medium">Opções</th><th className="px-4 py-3" /></tr></thead>
            <tbody>{rows.map((p) => {
              const st = pollStateFrom(p.status, p.opens_at, p.closes_at);
              return (
                <tr key={p.id} className="border-b border-navy-700/50 last:border-0">
                  <td className="px-4 py-3"><Link href={`/admin/experimentos/${p.experiment.id}#votacao`} className="text-ice hover:underline"><span className="font-mono text-sky">{p.experiment.code}</span> {p.experiment.title}</Link></td>
                  <td className="px-4 py-3"><Badge tone={st === "open" ? "success" : st === "cancelled" ? "danger" : st === "scheduled" ? "blue" : "neutral"}>{POLL_STATE_LABEL[st]}</Badge></td>
                  <td className="px-4 py-3 text-xs text-muted">{formatDateTime(p.opens_at)}</td>
                  <td className="px-4 py-3 text-xs text-muted">{p.closes_at ? formatDateTime(p.closes_at) : "Manual"}</td>
                  <td className="px-4 py-3 text-muted">{p.poll_options?.[0]?.count ?? 0}</td>
                  <td className="px-4 py-3"><Link href={`/admin/votacoes/${p.id}`} className="text-sky hover:underline">Moderação</Link></td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      )}
    </>
  );
}
