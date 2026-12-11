import { createExperimentAction } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { Input, PageTitle, Panel, Select, TextArea } from "@/components/admin/fields";
import { requireStaff } from "@/lib/auth";
import { KIND_LABEL } from "@/lib/format";

export const metadata = { title: "Novo experimento" };

export default async function NewExperiment() {
  const { sb } = await requireStaff();
  const { data: cats } = await sb.from("categories").select("id, name").eq("status", "active").order("sort_order");
  return (
    <>
      <PageTitle title="Novo experimento" description="O identificador EXP é gerado automaticamente e nunca é reutilizado. O experimento começa como rascunho." />
      <Panel title="Dados iniciais">
        <ActionForm action={createExperimentAction} submitLabel="Criar rascunho">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Título público" name="title" required maxLength={200} placeholder="Qual inteligência artificial criou…?" className="sm:col-span-2" />
            <Input label="Nome interno" name="name" maxLength={160} hint="Opcional; padrão = título." />
            <Input label="Slug (URL)" name="slug" hint="Opcional; gerado a partir do título." />
            <Select label="Tipo" name="kind" defaultValue="competition" options={Object.entries(KIND_LABEL).map(([value, label]) => ({ value, label }))} />
            <Select label="Categoria" name="category_id" options={[{ value: "", label: "Sem categoria" }, ...(cats ?? []).map((c) => ({ value: c.id, label: c.name }))]} />
            <TextArea label="Resumo" name="summary" rows={3} className="sm:col-span-2" />
          </div>
        </ActionForm>
      </Panel>
    </>
  );
}
