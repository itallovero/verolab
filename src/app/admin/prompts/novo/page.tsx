import { createPromptAction } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { Input, PageTitle, Panel, Select, TextArea } from "@/components/admin/fields";
import { PromptContentField } from "@/components/admin/prompt-content-field";
import { requireStaff } from "@/lib/auth";

export const metadata = { title: "Novo prompt" };

export default async function NewPrompt({ searchParams }: { searchParams: Promise<{ experimento?: string }> }) {
  const { sb } = await requireStaff();
  const { experimento } = await searchParams;
  const [{ data: cats }, { data: exp }] = await Promise.all([
    sb.from("categories").select("id, name").order("sort_order"),
    experimento ? sb.from("experiments").select("id, code, title").eq("id", experimento).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  return (
    <>
      <PageTitle title="Novo prompt" description="O conteúdo é armazenado exatamente como enviado, com hash SHA-256 calculado pelo banco." />
      <Panel title="Prompt">
        <ActionForm action={createPromptAction} submitLabel="Criar prompt (rascunho)">
          {exp && <input type="hidden" name="experiment_id" value={exp.id} />}
          {exp && <p className="text-sm text-muted">A versão 1 será vinculada como prompt original de <span className="font-mono text-sky">{exp.code}</span> {exp.title}.</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Título" name="title" required />
            <Input label="Slug" name="slug" hint="Opcional." />
            <Select label="Categoria" name="category_id" options={[{ value: "", label: "Sem categoria" }, ...(cats ?? []).map((c) => ({ value: c.id, label: c.name }))]} />
            <Select label="Formato" name="format" defaultValue="text" options={[{ value: "text", label: "Texto" }, { value: "markdown", label: "Markdown" }, { value: "json", label: "JSON" }]} />
            <TextArea label="Descrição" name="description" rows={2} className="sm:col-span-2" />
          </div>
          <PromptContentField />
        </ActionForm>
      </Panel>
    </>
  );
}
