import { saveSettingsAction } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { Checkbox, Input, PageTitle, Panel, Select, TextArea } from "@/components/admin/fields";
import { requireStaff } from "@/lib/auth";

export const metadata = { title: "Configurações" };

export default async function AdminSettings() {
  const { sb, role } = await requireStaff();
  const { data } = await sb.from("platform_settings").select("key, value");
  const v = Object.fromEntries((data ?? []).map((r) => [r.key, r.value])) as Record<string, unknown>;
  const str = (k: string) => (typeof v[k] === "string" ? (v[k] as string) : v[k] == null ? "" : String(v[k]));
  const home = (v["home.sections"] ?? {}) as Record<string, boolean>;
  const social = Array.isArray(v["site.social_links"]) ? (v["site.social_links"] as { platform: string; url: string; title?: string }[]) : [];
  const isMaster = role === "master";
  return (
    <>
      <PageTitle title="Configurações" description={isMaster ? "Informações comuns editáveis sem alterar código. Scripts e HTML não são aceitos." : "Somente o MASTER pode alterar configurações."} />
      <ActionForm action={saveSettingsAction} submitLabel="Salvar configurações">
        <fieldset disabled={!isMaster} className="space-y-6">
          <Panel title="Marca e SEO">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Nome da plataforma" name="site.name" defaultValue={str("site.name")} required />
              <Input label="Assinatura" name="site.tagline" defaultValue={str("site.tagline")} required />
              <TextArea label="Descrição / meta description" name="site.description" defaultValue={str("site.description")} rows={2} className="sm:col-span-2" />
              <Input label="URL do logo (https, opcional)" name="site.logo_url" defaultValue={str("site.logo_url")} />
              <Input label="Imagem de compartilhamento (https, opcional)" name="site.og_image_url" defaultValue={str("site.og_image_url")} hint="Vazio = imagem gerada automaticamente." />
              <Input label="E-mail de contato" name="site.contact_email" type="email" defaultValue={str("site.contact_email")} />
              <TextArea label="Redes sociais (uma por linha: plataforma | https://url | rótulo)" name="site.social_links" rows={4}
                defaultValue={social.map((l) => `${l.platform} | ${l.url}${l.title ? ` | ${l.title}` : ""}`).join("\n")} />
            </div>
          </Panel>
          <Panel title="Página inicial">
            <div className="grid gap-2 sm:grid-cols-2">
              <Checkbox name="home.featured" label="Experimento em destaque" defaultChecked={home.featured ?? true} />
              <Checkbox name="home.recent" label="Experimentos recentes" defaultChecked={home.recent ?? true} />
              <Checkbox name="home.prompts" label="Biblioteca de prompts" defaultChecked={home.prompts ?? true} />
              <Checkbox name="home.ranking" label="Ranking da comunidade" defaultChecked={home.ranking ?? true} />
            </div>
            <p className="mt-3 text-xs text-muted">O experimento em destaque é escolhido na página do experimento (Publicação → Destacar).</p>
          </Panel>
          <Panel title="Votações">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Duração padrão (dias)" name="polls.default_duration_days" type="number" min="1" defaultValue={str("polls.default_duration_days") || "7"} />
              <Select label="Divulgação padrão dos resultados" name="polls.default_results_visibility" defaultValue={str("polls.default_results_visibility") || "after_close"}
                options={[{ value: "after_close", label: "Após o encerramento" }, { value: "live", label: "Parciais visíveis" }]} />
            </div>
          </Panel>
          <Panel title="Páginas institucionais (Markdown)" description="Complementam os textos-base de metodologia, privacidade e termos.">
            <div className="grid gap-4">
              <TextArea label="Sobre (substitui o texto padrão quando preenchido)" name="pages.about" defaultValue={str("pages.about")} rows={5} />
              <TextArea label="Metodologia — complemento" name="pages.methodology_extra" defaultValue={str("pages.methodology_extra")} rows={5} />
              <TextArea label="Política de privacidade — complemento" name="pages.privacy_extra" defaultValue={str("pages.privacy_extra")} rows={5} />
              <TextArea label="Termos de utilização — complemento" name="pages.terms_extra" defaultValue={str("pages.terms_extra")} rows={5} />
            </div>
          </Panel>
        </fieldset>
      </ActionForm>
    </>
  );
}
