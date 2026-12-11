import Link from "next/link";
import { notFound } from "next/navigation";
import { addPromptVersionAction, setPromptStatusAction, updatePromptMetaAction } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { AuditList, type AuditRow } from "@/components/admin/audit-list";
import { Checkbox, Input, PageTitle, Panel, Select, TextArea } from "@/components/admin/fields";
import { PromptContentField } from "@/components/admin/prompt-content-field";
import { PromptBlock } from "@/components/experiments/prompt-block";
import { buttonClass } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";
import { requireStaff } from "@/lib/auth";
import { STATUS_LABEL, formatDateTime } from "@/lib/format";
import type { Prompt, PromptVersion } from "@/lib/types";

export const metadata = { title: "Editar prompt" };

export default async function EditPrompt({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb } = await requireStaff();
  const { data } = await sb.from("prompts").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const p = data as Prompt;
  const [versions, cats, models, pm, links, logs] = await Promise.all([
    sb.from("prompt_versions").select("*").eq("prompt_id", id).order("version", { ascending: false }),
    sb.from("categories").select("id, name").order("sort_order"),
    sb.from("ai_models").select("id, name, version").order("name"),
    sb.from("prompt_models").select("model_id").eq("prompt_id", id),
    sb.from("experiment_prompts").select("role, version:prompt_versions!inner(version, prompt_id), experiment:experiments(id, code, title)").eq("version.prompt_id", id),
    sb.from("admin_audit_logs").select("*").or(`entity_id.eq.${id},changes->prompt_id->>to.eq.${id}`).order("created_at", { ascending: false }).limit(20),
  ]);
  const vs = (versions.data ?? []) as PromptVersion[];
  const linked = new Set((pm.data ?? []).map((x) => x.model_id));
  return (
    <>
      <PageTitle title={p.title}
        description={<span className="flex items-center gap-2"><span className="font-mono text-sky">{p.code}</span><Badge tone={p.status === "published" ? "success" : p.status === "draft" ? "warning" : "neutral"}>{STATUS_LABEL[p.status]}</Badge></span>}
        actions={p.status === "published" ? <Link href={`/prompts/${p.slug}`} target="_blank" className={buttonClass("secondary", "sm")}>Página pública</Link> : undefined} />
      <div className="space-y-6">
        <Panel title="Publicação">
          <div className="flex flex-wrap gap-3">
            {(["published", "draft", "archived"] as const).filter((st) => st !== p.status).map((st) => (
              <ActionForm key={st} action={setPromptStatusAction} submitLabel={{ published: "Publicar", draft: "Voltar a rascunho", archived: "Arquivar" }[st]} variant={st === "published" ? "primary" : "secondary"} inline>
                <input type="hidden" name="id" value={p.id} /><input type="hidden" name="status" value={st} />
              </ActionForm>
            ))}
          </div>
        </Panel>
        <Panel title="Metadados" description="Metadados podem ser editados. O conteúdo, não.">
          <ActionForm action={updatePromptMetaAction}>
            <input type="hidden" name="id" value={p.id} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Título" name="title" defaultValue={p.title} required />
              <Input label="Slug" name="slug" defaultValue={p.slug} required />
              <Select label="Categoria" name="category_id" defaultValue={p.category_id ?? ""} options={[{ value: "", label: "Sem categoria" }, ...(cats.data ?? []).map((c) => ({ value: c.id, label: c.name }))]} />
              <TextArea label="Descrição" name="description" defaultValue={p.description} rows={2} />
            </div>
            <fieldset><legend className="mb-2 text-[13px] font-medium text-ice">Modelos relacionados</legend>
              <div className="grid gap-2 sm:grid-cols-3">{(models.data ?? []).map((m) => <Checkbox key={m.id} name="model_ids" value={m.id} label={`${m.name}${m.version ? ` ${m.version}` : ""}`} defaultChecked={linked.has(m.id)} />)}</div>
            </fieldset>
          </ActionForm>
        </Panel>
        <Panel title="Experimentos vinculados">
          {(links.data ?? []).length ? (
            <ul className="space-y-1 text-sm">{((links.data ?? []) as unknown as { role: string; version: { version: number }; experiment: { id: string; code: string; title: string } }[]).map((l) => (
              <li key={l.experiment.id + l.version.version}><Link className="text-ice hover:underline" href={`/admin/experimentos/${l.experiment.id}#prompt`}><span className="font-mono text-sky">{l.experiment.code}</span> {l.experiment.title}</Link> <span className="text-muted">· v{l.version.version} · {l.role}</span></li>
            ))}</ul>
          ) : <p className="text-sm text-muted">Nenhum. Vincule pela seção &quot;Prompt&quot; do experimento.</p>}
        </Panel>
        <Panel title="Nova versão" description="As versões anteriores permanecem preservadas e vinculadas aos experimentos que as utilizaram.">
          <ActionForm action={addPromptVersionAction} submitLabel="Criar nova versão" confirmMessage="Criar uma nova versão? A versão atual não será alterada.">
            <input type="hidden" name="id" value={p.id} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Select label="Formato" name="format" defaultValue={vs[0]?.format ?? "text"} options={[{ value: "text", label: "Texto" }, { value: "markdown", label: "Markdown" }, { value: "json", label: "JSON" }]} />
              <Input label="Nota da versão" name="change_note" />
            </div>
            <PromptContentField />
          </ActionForm>
        </Panel>
        <Panel title={`Versões (${vs.length})`}>
          <div className="space-y-6">
            {vs.map((v) => (
              <div key={v.id}>
                <p className="mb-2 text-xs text-muted">Criada em {formatDateTime(v.created_at)}{v.change_note ? ` · ${v.change_note}` : ""}{v.source_filename ? ` · arquivo ${v.source_filename}` : ""}</p>
                <PromptBlock promptId={p.id} slug={p.slug} code={p.code} version={v.version} content={v.content} sha256={v.sha256} format={v.format} />
              </div>
            ))}
            {vs.length === 0 && <p className="text-sm text-muted">Nenhuma versão ainda. O prompt só pode ser publicado com conteúdo.</p>}
          </div>
        </Panel>
        <Panel title="Histórico"><AuditList rows={(logs.data ?? []) as AuditRow[]} showChanges /></Panel>
      </div>
    </>
  );
}
