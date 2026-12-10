/* eslint-disable @next/next/no-html-link-for-pages -- downloads de route handlers exigem <a> */
import { PageTitle, Panel } from "@/components/admin/fields";
import { buttonClass } from "@/components/ui/button";
import { requireStaff } from "@/lib/auth";

export const metadata = { title: "Exportar e backup" };

export default async function ExportPage() {
  await requireStaff();
  return (
    <>
      <PageTitle title="Exportar e backup" description="Exporta conteúdos e resultados agregados. Votos individuais e dados pessoais nunca são exportados por aqui." />
      <Panel title="Exportações">
        <div className="flex flex-wrap gap-3">
          <a href="/admin/exportar/json" className={buttonClass("primary", "md")}>Backup completo (JSON)</a>
          <a href="/admin/exportar/csv" className={buttonClass("secondary", "md")}>Experimentos e participantes (CSV)</a>
          <a href="/admin/exportar/md" className={buttonClass("secondary", "md")}>Relatório (Markdown)</a>
        </div>
        <p className="mt-4 text-sm text-muted">Procedimento completo de backup e recuperação em <code className="font-mono">docs/BACKUP.md</code>. Para importar experimentos use <code className="font-mono">npm run admin -- import arquivo.json</code>.</p>
      </Panel>
    </>
  );
}
