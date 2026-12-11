import { upsertCategoryAction, upsertModelAction, upsertProviderAction } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { Input, PageTitle, Panel, Select, TextArea } from "@/components/admin/fields";
import { Badge } from "@/components/ui/primitives";
import { requireStaff } from "@/lib/auth";

export const metadata = { title: "Modelos e categorias" };

const statusOpts = [{ value: "active", label: "Ativo" }, { value: "archived", label: "Arquivado" }];

export default async function AdminModels() {
  const { sb } = await requireStaff();
  const [providers, models, cats] = await Promise.all([
    sb.from("ai_providers").select("*").order("name"),
    sb.from("ai_models").select("*, provider:ai_providers(name)").order("name"),
    sb.from("categories").select("*").order("sort_order"),
  ]);
  const provOpts = (providers.data ?? []).map((p) => ({ value: p.id, label: p.name }));
  return (
    <>
      <PageTitle title="Modelos, empresas e categorias" description="Registros reutilizáveis. Versões diferentes devem ser modelos diferentes. O ranking é calculado automaticamente." />
      <div className="space-y-6">
        <Panel title={`Modelos de IA (${models.data?.length ?? 0})`}>
          <div className="space-y-2">
            {(models.data ?? []).map((m) => (
              <details key={m.id} className="rounded-md border border-navy-700">
                <summary className="cursor-pointer px-4 py-2.5 text-sm text-ice">{m.name}{m.version && ` ${m.version}`} <span className="text-muted">· {(m.provider as { name: string } | null)?.name}</span> {m.status === "archived" && <Badge>arquivado</Badge>} <Badge tone={m.info_source === "verified" ? "success" : "neutral"}>{m.info_source === "verified" ? "verificado" : "organizador"}</Badge></summary>
                <div className="border-t border-navy-700 p-4">
                  <ActionForm action={upsertModelAction}>
                    <input type="hidden" name="id" value={m.id} />
                    <ModelFields m={m} provOpts={provOpts} />
                  </ActionForm>
                </div>
              </details>
            ))}
            <details className="rounded-md border border-dashed border-navy-700">
              <summary className="cursor-pointer px-4 py-2.5 text-sm text-sky">+ Novo modelo</summary>
              <div className="border-t border-navy-700 p-4"><ActionForm action={upsertModelAction} submitLabel="Cadastrar modelo" resetOnSuccess><ModelFields provOpts={provOpts} /></ActionForm></div>
            </details>
          </div>
        </Panel>
        <Panel title={`Empresas desenvolvedoras (${providers.data?.length ?? 0})`}>
          <div className="space-y-2">
            {(providers.data ?? []).map((p) => (
              <ActionForm key={p.id} action={upsertProviderAction} inline>
                <input type="hidden" name="id" value={p.id} />
                <input name="name" defaultValue={p.name} className="field h-9 w-48" aria-label="Nome" />
                <input name="slug" defaultValue={p.slug} className="field h-9 w-40" aria-label="Slug" />
                <input name="website" defaultValue={p.website ?? ""} className="field h-9 w-64" placeholder="https://" aria-label="Site" />
                <select name="status" defaultValue={p.status} className="field h-9 w-32" aria-label="Status">{statusOpts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
              </ActionForm>
            ))}
            <ActionForm action={upsertProviderAction} submitLabel="Adicionar empresa" inline resetOnSuccess>
              <input name="name" required placeholder="Nova empresa" className="field h-9 w-48" aria-label="Nome" />
              <input name="website" placeholder="https://" className="field h-9 w-64" aria-label="Site" />
            </ActionForm>
          </div>
        </Panel>
        <Panel title={`Categorias (${cats.data?.length ?? 0})`} description="Categorias sem experimentos publicados não aparecem nos filtros públicos.">
          <div className="space-y-2">
            {(cats.data ?? []).map((c) => (
              <ActionForm key={c.id} action={upsertCategoryAction} inline>
                <input type="hidden" name="id" value={c.id} />
                <input name="name" defaultValue={c.name} className="field h-9 w-56" aria-label="Nome" />
                <input name="slug" defaultValue={c.slug} className="field h-9 w-48" aria-label="Slug" />
                <input name="sort_order" type="number" defaultValue={c.sort_order} className="field h-9 w-20" aria-label="Ordem" />
                <select name="status" defaultValue={c.status} className="field h-9 w-32" aria-label="Status">{statusOpts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
              </ActionForm>
            ))}
            <ActionForm action={upsertCategoryAction} submitLabel="Adicionar categoria" inline resetOnSuccess>
              <input name="name" required placeholder="Nova categoria" className="field h-9 w-56" aria-label="Nome" />
            </ActionForm>
          </div>
        </Panel>
      </div>
    </>
  );
}

function ModelFields({ m, provOpts }: { m?: Record<string, string | null>; provOpts: { value: string; label: string }[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Select label="Empresa" name="provider_id" defaultValue={m?.provider_id ?? ""} required options={[{ value: "", label: "Selecione" }, ...provOpts]} />
      <Input label="Nome" name="name" defaultValue={m?.name} required />
      <Input label="Versão" name="version" defaultValue={m?.version} />
      <Input label="Slug" name="slug" defaultValue={m?.slug} hint={m ? undefined : "Opcional."} />
      <Input label="Família" name="family" defaultValue={m?.family} />
      <Input label="Plataforma" name="platform" defaultValue={m?.platform} />
      <Input label="Categoria" name="category" defaultValue={m?.category} />
      <Input label="Site oficial (https)" name="website" defaultValue={m?.website} />
      <Select label="Origem das informações" name="info_source" defaultValue={m?.info_source ?? "organizer"} options={[{ value: "organizer", label: "Informado pelo organizador" }, { value: "verified", label: "Verificado independentemente" }]} />
      <Select label="Status" name="status" defaultValue={m?.status ?? "active"} options={statusOpts} />
      <TextArea label="Descrição" name="description" defaultValue={m?.description} rows={2} className="sm:col-span-2" />
    </div>
  );
}
