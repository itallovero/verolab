import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, Eye } from "lucide-react";
import {
  addParticipantAction, createPollAction, deleteDraftExperimentAction, deleteParticipantAction, duplicateExperimentAction,
  linkPromptAction, pollOptionsAction, schedulePollAction, setExperimentStatusAction, setFeaturedAction, updateExperimentAction,
  updateMaterialAction, updateParticipantAction, updatePollAction,
} from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { AuditList, type AuditRow } from "@/components/admin/audit-list";
import { Checkbox, Input, PageTitle, Panel, Select, TextArea } from "@/components/admin/fields";
import { MaterialForm } from "@/components/admin/material-upload";
import { ParticipantFields } from "@/components/admin/participant-fields";
import { ResultsPanel } from "@/components/experiments/results-panel";
import { buttonClass } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";
import { requireStaff } from "@/lib/auth";
import { KIND_LABEL, MATERIAL_TYPE_LABEL, POLL_STATE_LABEL, STAGE_LABEL, STATUS_LABEL, formatDateTime, pollHasStarted, pollStateFrom } from "@/lib/format";
import type { Experiment, Material, Participant, Poll, PollResults } from "@/lib/types";

export const metadata = { title: "Editar experimento" };

function toRecifeLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() - 3 * 3600_000);
  return d.toISOString().slice(0, 16);
}

export default async function EditExperiment({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb } = await requireStaff();
  const { data: exp } = await sb.from("experiments").select("*").eq("id", id).maybeSingle();
  if (!exp) notFound();
  const e = exp as Experiment;

  const [cats, models, parts, mats, links, versions, pollRes, logs, changelog, settings] = await Promise.all([
    sb.from("categories").select("id, name").order("sort_order"),
    sb.from("ai_models").select("id, name, version, provider:ai_providers(name)").order("name"),
    sb.from("experiment_participants").select("*").eq("experiment_id", id).order("sort_order"),
    sb.from("experiment_materials").select("*").eq("experiment_id", id).order("created_at"),
    sb.from("experiment_prompts").select("role, prompt_version_id, version:prompt_versions(version, sha256, prompt:prompts(id, code, title, status))").eq("experiment_id", id),
    sb.from("prompt_versions").select("id, version, prompt:prompts(code, title)").order("created_at", { ascending: false }).limit(200),
    sb.from("polls").select("*, poll_options(participant_id)").eq("experiment_id", id).maybeSingle(),
    sb.from("admin_audit_logs").select("*").or(`entity_id.eq.${id},changes->experiment_id->>to.eq.${id}`).order("created_at", { ascending: false }).limit(30),
    sb.from("experiment_changelog").select("*").eq("experiment_id", id).order("created_at", { ascending: false }),
    sb.from("platform_settings").select("value").eq("key", "polls.default_duration_days").maybeSingle(),
  ]);

  const participants = (parts.data ?? []) as Participant[];
  const materials = (mats.data ?? []) as Material[];
  const poll = pollRes.data as (Poll & { poll_options: { participant_id: string }[] }) | null;
  const pollState = poll ? pollStateFrom(poll.status, poll.opens_at, poll.closes_at) : null;
  const pollStarted = pollHasStarted(poll);
  const modelOpts = ((models.data ?? []) as unknown as { id: string; name: string; version: string | null; provider: { name: string } | null }[])
    .map((m) => ({ id: m.id, label: `${m.provider?.name ?? ""} · ${m.name}${m.version ? ` ${m.version}` : ""}` }));
  const partLabel = (p: Participant) => `${p.model_name}${p.model_version ? ` ${p.model_version}` : ""}${p.project_name ? ` — ${p.project_name}` : ""}`;
  const defaultDays = Number(settings.data?.value ?? 7) || 7;

  let overview: Record<string, unknown> | null = null;
  let results: PollResults | null = null;
  if (poll) {
    const [o, r] = await Promise.all([sb.rpc("admin_poll_overview", { p_poll_id: poll.id }), sb.rpc("get_poll_results", { p_poll_id: poll.id })]);
    overview = o.data as Record<string, unknown> | null;
    results = r.data as PollResults | null;
  }
  const reasonField = e.status === "published" && (
    <Input label="Justificativa da alteração" name="change_reason" hint={pollStarted ? "Obrigatória para mudar condições depois da abertura da votação. Fica no histórico público." : "Opcional. Quando preenchida, entra no histórico público do experimento."} />
  );

  return (
    <>
      <PageTitle
        title={e.title}
        description={<span className="flex flex-wrap items-center gap-2"><span className="font-mono text-sky">{e.code}</span>
          <Badge tone={e.status === "published" ? "success" : e.status === "draft" ? "warning" : "neutral"}>{STATUS_LABEL[e.status]}</Badge>
          {e.is_featured && <Badge tone="blue">Em destaque</Badge>}</span>}
        actions={
          <>
            <Link href={`/experimentos/${e.slug}?previa=1`} target="_blank" className={buttonClass("secondary", "sm")}><Eye size={14} aria-hidden /> Pré-visualizar</Link>
            {e.status === "published" && <Link href={`/experimentos/${e.slug}`} target="_blank" className={buttonClass("ghost", "sm")}>Página pública <ExternalLink size={13} aria-hidden /></Link>}
          </>
        }
      />

      <nav className="mb-6 flex gap-1 overflow-x-auto border-b border-navy-700 text-sm" aria-label="Seções">
        {[["publicacao", "Publicação"], ["basico", "Básico"], ["contexto", "Contexto"], ["metodologia", "Metodologia"], ["participantes", `Participantes (${participants.length})`], ["materiais", `Materiais (${materials.length})`], ["prompt", "Prompt"], ["votacao", "Votação"], ["historico", "Histórico"]].map(([a, l]) => (
          <a key={a} href={`#${a}`} className="whitespace-nowrap px-3 py-2 text-muted hover:text-ice">{l}</a>
        ))}
      </nav>

      <div className="space-y-6">
        <Panel id="publicacao" title="Publicação" description="Publicar torna o experimento visível para todos. Rascunhos e arquivados ficam ocultos.">
          <div className="flex flex-wrap gap-3">
            {e.status !== "published" && (
              <ActionForm action={setExperimentStatusAction} submitLabel="Publicar" inline confirmMessage="Publicar este experimento agora?">
                <input type="hidden" name="id" value={e.id} /><input type="hidden" name="status" value="published" />
              </ActionForm>
            )}
            {e.status === "published" && (
              <ActionForm action={setExperimentStatusAction} submitLabel="Despublicar" variant="secondary" inline confirmMessage="Voltar para rascunho? A página deixará de ser pública.">
                <input type="hidden" name="id" value={e.id} /><input type="hidden" name="status" value="draft" />
              </ActionForm>
            )}
            {e.status !== "archived" && (
              <ActionForm action={setExperimentStatusAction} submitLabel="Arquivar" variant="secondary" inline confirmMessage="Arquivar este experimento?">
                <input type="hidden" name="id" value={e.id} /><input type="hidden" name="status" value="archived" />
              </ActionForm>
            )}
            {e.status === "published" && (
              <ActionForm action={setFeaturedAction} submitLabel={e.is_featured ? "Remover destaque" : "Destacar na página inicial"} variant="secondary" inline>
                <input type="hidden" name="id" value={e.id} /><input type="hidden" name="featured" value={e.is_featured ? "0" : "1"} />
              </ActionForm>
            )}
            <ActionForm action={duplicateExperimentAction} submitLabel="Duplicar como novo rascunho" variant="ghost" inline>
              <input type="hidden" name="id" value={e.id} />
            </ActionForm>
            {e.status === "draft" && !poll && (
              <ActionForm action={deleteDraftExperimentAction} submitLabel="Excluir rascunho" variant="danger" inline confirmMessage="Excluir definitivamente este rascunho? O código não será reutilizado.">
                <input type="hidden" name="id" value={e.id} />
              </ActionForm>
            )}
          </div>
        </Panel>

        <Panel id="basico" title="Apresentação">
          <ActionForm action={updateExperimentAction}>
            <input type="hidden" name="id" value={e.id} />
            <input type="hidden" name="requires_desktop_present" value="1" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Input label="Título público" name="title" defaultValue={e.title} required className="sm:col-span-2" />
              <Input label="Nome" name="name" defaultValue={e.name} required />
              <Input label="Slug (URL permanente)" name="slug" defaultValue={e.slug} required hint="Evite alterar depois de publicado." />
              <Select label="Tipo" name="kind" defaultValue={e.kind} options={Object.entries(KIND_LABEL).map(([value, label]) => ({ value, label }))} />
              <Select label="Categoria" name="category_id" defaultValue={e.category_id ?? ""} options={[{ value: "", label: "Sem categoria" }, ...(cats.data ?? []).map((c) => ({ value: c.id, label: c.name }))]} />
              <Select label="Etapa" name="stage" defaultValue={e.stage} options={Object.entries(STAGE_LABEL).map(([value, label]) => ({ value, label }))} />
              <Input label="Data do experimento" name="experiment_date" type="date" defaultValue={e.experiment_date ?? ""} />
              <Input label="Duração" name="duration_label" defaultValue={e.duration_label} placeholder="Ex.: 1 dia" />
              <TextArea label="Resumo" name="summary" defaultValue={e.summary} rows={3} className="sm:col-span-2 lg:col-span-3" />
              <TextArea label="Descrição (Markdown)" name="description" defaultValue={e.description} rows={6} className="sm:col-span-2 lg:col-span-3" />
              <Input label="URL da capa (https)" name="cover_url" type="url" defaultValue={e.cover_url} hint="Use screenshots reais. Vazio = capa tipográfica neutra." className="sm:col-span-2" />
              <Input label="Texto alternativo da capa" name="cover_alt" defaultValue={e.cover_alt} />
              <TextArea label="Vídeos e redes sociais (um por linha: plataforma | https://url | título)" name="social_links" rows={3}
                defaultValue={(e.social_links ?? []).map((l) => `${l.platform} | ${l.url}${l.title ? ` | ${l.title}` : ""}`).join("\n")} className="sm:col-span-2" />
              <Input label="Experimentos relacionados (códigos)" name="related_codes" placeholder="EXP-0002, EXP-0003" />
              <div className="sm:col-span-2 lg:col-span-3"><Checkbox label="Os projetos podem exigir teclado ou computador (exibir aviso)" name="requires_desktop" defaultChecked={e.requires_desktop} /></div>
              {reasonField && <div className="sm:col-span-2 lg:col-span-3">{reasonField}</div>}
            </div>
          </ActionForm>
        </Panel>

        <Panel id="contexto" title="Contexto e desafio" description="Preencha apenas o que estiver disponível. Campos vazios não aparecem na página.">
          <ActionForm action={updateExperimentAction}>
            <input type="hidden" name="id" value={e.id} />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextArea label="O que foi testado" name="what_was_tested" defaultValue={e.what_was_tested} />
              <TextArea label="Por que o teste foi realizado" name="motivation" defaultValue={e.motivation} />
              <TextArea label="Objetivo" name="objective" defaultValue={e.objective} />
              <TextArea label="Condições" name="conditions" defaultValue={e.conditions} />
              {reasonField && <div className="sm:col-span-2">{reasonField}</div>}
            </div>
          </ActionForm>
        </Panel>

        <Panel id="metodologia" title="Metodologia e regras">
          <ActionForm action={updateExperimentAction}>
            <input type="hidden" name="id" value={e.id} />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextArea label="Metodologia (Markdown)" name="methodology" defaultValue={e.methodology} rows={6} className="sm:col-span-2" />
              <TextArea label="Regras" name="rules" defaultValue={e.rules} />
              <TextArea label="Limitações metodológicas" name="limitations" defaultValue={e.limitations} />
              <Input label="Prazo" name="deadline_label" defaultValue={e.deadline_label} />
              <Input label="Orçamento" name="budget_label" defaultValue={e.budget_label} />
              <TextArea label="Ferramentas" name="tools" defaultValue={e.tools} rows={2} />
              <TextArea label="Recursos" name="resources" defaultValue={e.resources} rows={2} />
              <TextArea label="Limites de intervenção humana" name="human_intervention" defaultValue={e.human_intervention} rows={2} />
              <TextArea label="Condições de execução" name="execution_conditions" defaultValue={e.execution_conditions} rows={2} />
              <TextArea label="Nota do organizador" name="organizer_note" defaultValue={e.organizer_note} rows={2} className="sm:col-span-2" />
              {reasonField && <div className="sm:col-span-2">{reasonField}</div>}
            </div>
          </ActionForm>
        </Panel>

        <Panel id="participantes" title="Participantes" description={pollStarted ? "Dados de entrega estão congelados porque a votação já começou." : "Quantidade variável. Vincule modelos cadastrados para alimentar o ranking."}>
          <div className="space-y-3">
            {participants.map((p) => (
              <details key={p.id} className="rounded-md border border-navy-700 bg-navy-950/40">
                <summary className="cursor-pointer px-4 py-3 text-sm text-ice">
                  <span className="font-mono text-xs text-muted">#{p.sort_order}</span> {partLabel(p)} {!p.model_id && <Badge tone="warning">sem modelo vinculado</Badge>}
                </summary>
                <div className="border-t border-navy-700 p-4">
                  <ActionForm action={updateParticipantAction}>
                    <input type="hidden" name="id" value={p.id} /><input type="hidden" name="experiment_id" value={e.id} />
                    <ParticipantFields p={p} models={modelOpts} />
                  </ActionForm>
                  {!pollStarted && (
                    <div className="mt-4 border-t border-navy-700 pt-4">
                      <ActionForm action={deleteParticipantAction} submitLabel="Remover participante" variant="danger" inline confirmMessage="Remover este participante e seus materiais?">
                        <input type="hidden" name="id" value={p.id} /><input type="hidden" name="experiment_id" value={e.id} />
                      </ActionForm>
                    </div>
                  )}
                </div>
              </details>
            ))}
            {!pollStarted && (
              <details className="rounded-md border border-dashed border-navy-700" open={participants.length === 0}>
                <summary className="cursor-pointer px-4 py-3 text-sm text-sky">+ Adicionar participante</summary>
                <div className="border-t border-navy-700 p-4">
                  <ActionForm action={addParticipantAction} submitLabel="Adicionar" resetOnSuccess>
                    <input type="hidden" name="experiment_id" value={e.id} />
                    <ParticipantFields models={modelOpts} />
                  </ActionForm>
                </div>
              </details>
            )}
          </div>
        </Panel>

        <Panel id="materiais" title="Materiais e evidências" description="Materiais em rascunho ou arquivados não são públicos. Substituir a URL de um material publicado exige justificativa.">
          {materials.length > 0 && (
            <ul className="mb-6 divide-y divide-navy-700/60 rounded-md border border-navy-700">
              {materials.map((m) => (
                <li key={m.id} className="p-4">
                  <details>
                    <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-sm">
                      <span className="text-ice">{m.title}</span>
                      <Badge>{MATERIAL_TYPE_LABEL[m.type]}</Badge>
                      <Badge tone={m.status === "published" ? "success" : m.status === "draft" ? "warning" : "neutral"}>{STATUS_LABEL[m.status]}</Badge>
                      <span className="text-xs text-muted">{m.participant_id ? partLabel(participants.find((p) => p.id === m.participant_id)!) : "geral"}</span>
                    </summary>
                    <div className="mt-4">
                      <ActionForm action={updateMaterialAction}>
                        <input type="hidden" name="id" value={m.id} /><input type="hidden" name="experiment_id" value={e.id} />
                        <div className="grid gap-4 sm:grid-cols-3">
                          <Input label="Título" name="title" defaultValue={m.title} />
                          <Select label="Status" name="status" defaultValue={m.status} options={Object.entries(STATUS_LABEL).map(([value, label]) => ({ value, label }))} />
                          <Input label="Versão" name="version" defaultValue={m.version} />
                          {m.url !== null && <Input label="URL" name="url" type="url" defaultValue={m.url} className="sm:col-span-2" />}
                          {m.storage_path && <p className="text-xs text-muted sm:col-span-2">Arquivo: <code className="font-mono">{m.storage_path}</code></p>}
                          <Input label="Descrição" name="description" defaultValue={m.description} />
                          <Input label="Justificativa (obrigatória para trocar URL de material publicado)" name="change_reason" className="sm:col-span-3" />
                        </div>
                      </ActionForm>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          )}
          <MaterialForm experimentId={e.id} participants={participants.map((p) => ({ id: p.id, label: partLabel(p) }))} />
        </Panel>

        <Panel id="prompt" title="Prompt utilizado" description="Vincule a versão EXATA usada no experimento. Para alterar o texto, crie uma nova versão no prompt."
          actions={<Link href={`/admin/prompts/novo?experimento=${e.id}`} className={buttonClass("secondary", "sm")}>Novo prompt para este experimento</Link>}>
          {(links.data ?? []).length > 0 ? (
            <ul className="mb-4 space-y-2">
              {((links.data ?? []) as unknown as { role: string; prompt_version_id: string; version: { version: number; sha256: string; prompt: { id: string; code: string; title: string; status: string } } }[]).map((l) => (
                <li key={l.prompt_version_id} className="flex flex-wrap items-center gap-3 rounded-md border border-navy-700 p-3 text-sm">
                  <Link href={`/admin/prompts/${l.version.prompt.id}`} className="text-ice hover:underline"><span className="font-mono text-sky">{l.version.prompt.code}</span> {l.version.prompt.title}</Link>
                  <span className="text-muted">v{l.version.version} · {l.role} · {l.version.sha256.slice(0, 12)}…</span>
                  <Badge tone={l.version.prompt.status === "published" ? "success" : "warning"}>{STATUS_LABEL[l.version.prompt.status as "draft"]}</Badge>
                  {!pollStarted && (
                    <ActionForm action={linkPromptAction} submitLabel="Desvincular" variant="ghost" inline>
                      <input type="hidden" name="experiment_id" value={e.id} /><input type="hidden" name="prompt_version_id" value={l.prompt_version_id} /><input type="hidden" name="unlink" value="1" />
                    </ActionForm>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mb-4 rounded-md border border-warning/30 bg-warning/10 p-3 text-sm text-amber-200">Nenhum prompt vinculado. O prompt original deve ser fornecido integralmente — nunca reconstruído.</p>
          )}
          {!pollStarted && (versions.data ?? []).length > 0 && (
            <ActionForm action={linkPromptAction} submitLabel="Vincular versão" inline>
              <input type="hidden" name="experiment_id" value={e.id} />
              <select name="prompt_version_id" className="field h-9 max-w-md" required>
                {((versions.data ?? []) as unknown as { id: string; version: number; prompt: { code: string; title: string } }[]).map((v) => (
                  <option key={v.id} value={v.id}>{v.prompt.code} · {v.prompt.title} · v{v.version}</option>
                ))}
              </select>
              <select name="role" className="field h-9 w-40"><option value="original">original</option><option value="auxiliary">auxiliar</option></select>
            </ActionForm>
          )}
        </Panel>

        <Panel id="votacao" title="Votação popular"
          description={poll ? <>Estado: <strong className="text-ice">{POLL_STATE_LABEL[pollState!]}</strong>{poll.opens_at && <> · abre {formatDateTime(poll.opens_at)}</>}{poll.closes_at && <> · encerra {formatDateTime(poll.closes_at)}</>}</> : "Nem todo experimento precisa de votação."}
          actions={poll && <Link href={`/admin/votacoes/${poll.id}`} className={buttonClass("secondary", "sm")}>Indicadores e moderação</Link>}>
          {!poll ? (
            <ActionForm action={createPollAction} submitLabel="Criar votação (rascunho)">
              <input type="hidden" name="experiment_id" value={e.id} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Select label="Divulgação dos resultados" name="results_visibility" defaultValue="after_close" options={[{ value: "after_close", label: "Somente após o encerramento (recomendado)" }, { value: "live", label: "Parciais visíveis durante a votação" }]} />
                <TextArea label="Regras de participação" name="rules" rows={2} />
              </div>
            </ActionForm>
          ) : (
            <div className="space-y-6">
              {overview && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-sm">
                  {[["Votos válidos", overview.valid_votes], ["Invalidados", overview.invalidated_votes], ["Última hora", overview.votes_last_hour], ["Contas criadas durante a votação", overview.accounts_created_during_poll]].map(([l, v]) => (
                    <div key={l as string} className="rounded-md border border-navy-700 p-3"><p className="text-xs text-muted">{l as string}</p><p className="mt-1 text-lg font-semibold text-ice tabular-nums">{String(v ?? 0)}</p></div>
                  ))}
                </div>
              )}

              {!pollStarted && poll.status !== "cancelled" && (
                <div>
                  <h3 className="mb-2 text-sm font-medium text-ice">Participantes na votação</h3>
                  <ActionForm action={pollOptionsAction} submitLabel="Salvar participantes da votação">
                    <input type="hidden" name="poll_id" value={poll.id} /><input type="hidden" name="experiment_id" value={e.id} />
                    <div className="grid gap-2 sm:grid-cols-2">
                      {participants.map((p) => <Checkbox key={p.id} name="participant_ids" label={partLabel(p)} defaultChecked={poll.poll_options.some((o) => o.participant_id === p.id)} />)}
                    </div>
                  </ActionForm>
                </div>
              )}

              {poll.status === "draft" && (
                <div className="rounded-md border border-warning/30 bg-warning/5 p-4">
                  <h3 className="text-sm font-medium text-amber-200">Abrir ou agendar a votação</h3>
                  <p className="mt-1 text-xs text-muted">Depois do início, datas de abertura, participantes e prompt ficam congelados. Horários no fuso de Recife (UTC−3).</p>
                  <div className="mt-4 grid gap-6 lg:grid-cols-2">
                    <ActionForm action={schedulePollAction} submitLabel="Agendar" variant="secondary" confirmMessage="Agendar a votação com estas datas?">
                      <input type="hidden" name="poll_id" value={poll.id} /><input type="hidden" name="experiment_id" value={e.id} /><input type="hidden" name="mode" value="schedule" />
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Input label="Abertura" name="opens_at" type="datetime-local" required />
                        <Input label="Encerramento" name="closes_at" type="datetime-local" required />
                      </div>
                      <Checkbox name="confirm_authorized" label="O proprietário autorizou explicitamente esta abertura" />
                    </ActionForm>
                    <ActionForm action={schedulePollAction} submitLabel="Abrir agora" confirmMessage="Abrir a votação AGORA? Esta ação inicia a contagem oficial.">
                      <input type="hidden" name="poll_id" value={poll.id} /><input type="hidden" name="experiment_id" value={e.id} /><input type="hidden" name="mode" value="now" />
                      <Input label="Duração (dias)" name="duration_days" type="number" min="1" defaultValue={defaultDays} />
                      <Checkbox name="confirm_authorized" label="O proprietário autorizou explicitamente esta abertura" />
                    </ActionForm>
                  </div>
                  <div className="mt-4">
                    <ActionForm action={updatePollAction} submitLabel="Excluir votação em rascunho" variant="ghost" inline confirmMessage="Excluir esta votação em rascunho?">
                      <input type="hidden" name="poll_id" value={poll.id} /><input type="hidden" name="experiment_id" value={e.id} /><input type="hidden" name="op" value="delete_draft" />
                    </ActionForm>
                  </div>
                </div>
              )}

              {(pollState === "open" || pollState === "scheduled") && (
                <div className="grid gap-6 lg:grid-cols-3">
                  <ActionForm action={updatePollAction} submitLabel="Alterar encerramento" variant="secondary">
                    <input type="hidden" name="poll_id" value={poll.id} /><input type="hidden" name="experiment_id" value={e.id} /><input type="hidden" name="op" value="change_close" />
                    <Input label="Novo encerramento" name="closes_at" type="datetime-local" defaultValue={toRecifeLocal(poll.closes_at)} required />
                    <Input label="Justificativa pública" name="change_reason" required />
                  </ActionForm>
                  {pollState === "open" && (
                    <ActionForm action={updatePollAction} submitLabel="Encerrar agora" variant="secondary" confirmMessage="Encerrar a votação agora? Esta ação é definitiva.">
                      <input type="hidden" name="poll_id" value={poll.id} /><input type="hidden" name="experiment_id" value={e.id} /><input type="hidden" name="op" value="close_now" />
                      <Input label="Justificativa pública" name="change_reason" required />
                    </ActionForm>
                  )}
                  <ActionForm action={updatePollAction} submitLabel="Cancelar votação" variant="danger" confirmMessage="Cancelar a votação? Ela não terá resultado e a ação é definitiva.">
                    <input type="hidden" name="poll_id" value={poll.id} /><input type="hidden" name="experiment_id" value={e.id} /><input type="hidden" name="op" value="cancel" />
                    <Input label="Justificativa do cancelamento" name="change_reason" required />
                  </ActionForm>
                </div>
              )}

              {poll.status !== "cancelled" && pollState !== "closed" && (
                <ActionForm action={updatePollAction} submitLabel="Salvar regras e divulgação" variant="secondary">
                  <input type="hidden" name="poll_id" value={poll.id} /><input type="hidden" name="experiment_id" value={e.id} /><input type="hidden" name="op" value="settings" />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Select label="Divulgação dos resultados" name="results_visibility" defaultValue={poll.results_visibility} options={[{ value: "after_close", label: "Somente após o encerramento" }, { value: "live", label: "Parciais visíveis" }]} />
                    <TextArea label="Regras de participação" name="rules" defaultValue={poll.rules} rows={2} />
                    {pollStarted && <Input label="Justificativa (obrigatória com a votação aberta)" name="change_reason" className="sm:col-span-2" />}
                  </div>
                </ActionForm>
              )}

              {poll.status === "cancelled" && <p className="text-sm text-red-300">Cancelada em {formatDateTime(poll.cancelled_at)}: {poll.cancel_reason}</p>}
              {results?.visible ? <ResultsPanel results={results} participants={participants} /> : pollState === "open" && <p className="text-sm text-muted">Resultados ocultos até o encerramento — inclusive para a equipe, preservando a imparcialidade.</p>}
            </div>
          )}
        </Panel>

        <Panel id="historico" title="Histórico">
          {(changelog.data ?? []).length > 0 && (
            <div className="mb-6">
              <h3 className="mb-2 text-sm font-medium text-ice">Histórico público</h3>
              <ul className="space-y-1 text-sm text-muted">{(changelog.data ?? []).map((c) => <li key={c.id}>{formatDateTime(c.created_at)} — {c.summary}</li>)}</ul>
            </div>
          )}
          <AuditList rows={(logs.data ?? []) as AuditRow[]} showChanges />
        </Panel>
      </div>
    </>
  );
}
