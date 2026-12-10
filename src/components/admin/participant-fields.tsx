import { Checkbox, Input, Select, TextArea } from "@/components/admin/fields";
import type { Participant } from "@/lib/types";

export function ParticipantFields({ p, models }: { p?: Partial<Participant>; models: { id: string; label: string }[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Select label="Modelo cadastrado" name="model_id" defaultValue={p?.model_id ?? ""} hint="Vincula ao perfil e ao ranking."
        options={[{ value: "", label: "— sem vínculo —" }, ...models.map((m) => ({ value: m.id, label: m.label }))]} />
      <Input label="Nome do modelo (exibido)" name="model_name" defaultValue={p?.model_name} hint={p ? undefined : "Vazio = nome do modelo vinculado."} />
      <Input label="Versão" name="model_version" defaultValue={p?.model_version} />
      <Input label="Empresa" name="company" defaultValue={p?.company} />
      <Input label="Plataforma utilizada" name="platform" defaultValue={p?.platform} />
      <Input label="Nome do projeto" name="project_name" defaultValue={p?.project_name} />
      <Input label="Tempo de desenvolvimento" name="dev_time_value" type="number" step="any" min="0" defaultValue={p?.dev_time_value ?? ""} />
      <Select label="Unidade de tempo" name="dev_time_unit" defaultValue={p?.dev_time_unit ?? ""}
        options={[{ value: "", label: "—" }, { value: "seconds", label: "segundos" }, { value: "minutes", label: "minutos" }, { value: "hours", label: "horas" }, { value: "days", label: "dias" }]} />
      <div className="flex items-end pb-2"><Checkbox label="Tempo aproximado" name="dev_time_approximate" defaultChecked={p?.dev_time_approximate ?? true} /></div>
      <Input label="Custo efetivo" name="cost_amount" type="number" step="any" min="0" defaultValue={p?.cost_amount ?? ""} />
      <Input label="Moeda (ISO)" name="cost_currency" defaultValue={p?.cost_currency ?? ""} placeholder="BRL, USD" maxLength={3} />
      <Input label="Ordem" name="sort_order" type="number" defaultValue={p?.sort_order ?? ""} hint="Usada só no painel; o público vê ordem aleatória." />
      <Input label="Link para testar (https)" name="play_url" type="url" defaultValue={p?.play_url} className="sm:col-span-2 lg:col-span-1" />
      <Input label="Repositório / código-fonte (https)" name="repo_url" type="url" defaultValue={p?.repo_url} />
      <Input label="Commit SHA da entrega" name="commit_sha" defaultValue={p?.commit_sha} hint="Não presuma que o último commit é a versão da competição." />
      <Input label="Versão entregue" name="delivered_version" defaultValue={p?.delivered_version} />
      <Input label="Data de entrega" name="delivered_at" type="datetime-local" defaultValue={p?.delivered_at ? p.delivered_at.slice(0, 16) : ""} />
      <TextArea label="Descrição" name="description" defaultValue={p?.description} rows={3} className="sm:col-span-2 lg:col-span-3" />
      <TextArea label="Características informadas (uma por linha)" name="features" defaultValue={(p?.features ?? []).join("\n")} rows={4} className="sm:col-span-2" />
      <TextArea label="Observações" name="notes" defaultValue={p?.notes} rows={4} />
    </div>
  );
}
