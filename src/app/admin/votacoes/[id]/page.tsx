import Link from "next/link";
import { notFound } from "next/navigation";
import { moderateVoteAction } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { PageTitle, Panel } from "@/components/admin/fields";
import { Badge, Stat } from "@/components/ui/primitives";
import { requireStaff } from "@/lib/auth";
import { POLL_STATE_LABEL, formatDateTime } from "@/lib/format";
import type { PollState } from "@/lib/types";

export const metadata = { title: "Moderação da votação" };

export default async function PollModeration({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, role } = await requireStaff();
  const { data: poll } = await sb.from("polls").select("id, experiment:experiments(id, code, title)").eq("id", id).maybeSingle();
  if (!poll) notFound();
  const exp = poll.experiment as unknown as { id: string; code: string; title: string };
  const canModerate = ["master", "admin", "moderator"].includes(role);
  const [{ data: overview }, votesRes, parts] = await Promise.all([
    sb.rpc("admin_poll_overview", { p_poll_id: id }),
    canModerate ? sb.rpc("admin_list_poll_votes", { p_poll_id: id, p_limit: 300 }) : Promise.resolve({ data: [] }),
    sb.from("experiment_participants").select("id, model_name").eq("experiment_id", exp.id),
  ]);
  const o = (overview ?? {}) as { state: PollState; valid_votes: number; invalidated_votes: number; votes_last_hour: number; accounts_created_during_poll: number; votes_by_day: { day: string; votes: number }[] };
  const votes = (votesRes.data ?? []) as { vote_id: string; participant_id: string; user_id: string | null; account_created_at: string | null; created_at: string; status: string; invalidation_reason: string | null }[];
  const showChoice = o.state === "closed";
  const name = (pid: string) => (parts.data ?? []).find((p) => p.id === pid)?.model_name ?? "—";
  return (
    <>
      <PageTitle title="Indicadores e moderação" description={<Link href={`/admin/experimentos/${exp.id}#votacao`} className="hover:underline"><span className="font-mono text-sky">{exp.code}</span> {exp.title} · {POLL_STATE_LABEL[o.state]}</Link>} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Votos válidos" value={o.valid_votes ?? 0} />
        <Stat label="Invalidados" value={o.invalidated_votes ?? 0} />
        <Stat label="Na última hora" value={o.votes_last_hour ?? 0} />
        <Stat label="Contas criadas durante a votação" value={o.accounts_created_during_poll ?? 0} hint="Indicador de possível abuso" />
      </div>
      {o.votes_by_day?.length > 0 && (
        <div className="mt-6"><Panel title="Votos por dia">
          <ul className="space-y-2 text-sm">{o.votes_by_day.map((d) => {
            const max = Math.max(...o.votes_by_day.map((x) => x.votes));
            return (<li key={d.day} className="flex items-center gap-3"><span className="w-28 text-xs text-muted">{formatDateTime(d.day).split(",")[0]}</span><span className="h-2 rounded-full bg-electric" style={{ width: `${(d.votes / max) * 60}%` }} /><span className="tabular-nums text-muted">{d.votes}</span></li>);
          })}</ul>
        </Panel></div>
      )}
      <div className="mt-6">
        <Panel title="Votos individuais" description={canModerate ? (showChoice ? "A escolha é exibida apenas após o encerramento." : "A escolha de cada voto fica oculta enquanto a votação não terminar. Identificadores são internos; e-mails não são exibidos.") : "Seu papel não permite moderar votos."}>
          {!canModerate ? null : votes.length === 0 ? <p className="text-sm text-muted">Nenhum voto.</p> : (
            <ul className="divide-y divide-navy-700/60">
              {votes.map((v) => (
                <li key={v.vote_id} className="flex flex-col gap-2 py-3 text-sm lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <span className="font-mono text-xs text-muted">{v.user_id ? v.user_id.slice(0, 8) : "conta excluída"}</span>
                    <span className="ml-2 text-xs text-muted">voto {formatDateTime(v.created_at)} · conta criada {formatDateTime(v.account_created_at)}</span>
                    {showChoice && <span className="ml-2 text-ice">{name(v.participant_id)}</span>}
                    {v.status === "invalidated" && <span className="ml-2"><Badge tone="danger">Invalidado</Badge> <span className="text-xs text-amber-200">{v.invalidation_reason}</span></span>}
                  </div>
                  <ActionForm action={moderateVoteAction} submitLabel={v.status === "valid" ? "Invalidar" : "Restaurar"} variant={v.status === "valid" ? "danger" : "secondary"} inline
                    confirmMessage={v.status === "valid" ? "Invalidar este voto? A ação fica registrada em auditoria." : "Restaurar este voto?"}>
                    <input type="hidden" name="vote_id" value={v.vote_id} /><input type="hidden" name="poll_id" value={id} />
                    <input type="hidden" name="op" value={v.status === "valid" ? "invalidate" : "restore"} />
                    <input name="reason" required minLength={5} placeholder="Justificativa" className="field h-8 w-56 text-xs" />
                  </ActionForm>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
