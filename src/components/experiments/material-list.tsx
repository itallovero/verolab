import { Download, ExternalLink, FileArchive, FileCode2, FileText, Film, FolderGit2, Globe, Image as ImageIcon, Link2, Sheet, Presentation, Workflow, Gamepad2, AppWindow } from "lucide-react";
import { TrackedLink } from "@/components/site/tracker";
import { MATERIAL_TYPE_LABEL, formatDate, hostOf } from "@/lib/format";
import type { Material, MaterialType } from "@/lib/types";

const ICONS: Partial<Record<MaterialType, typeof FileText>> = {
  game: Gamepad2, site: Globe, app: AppWindow, repository: FolderGit2, pdf: FileText, document: FileText, spreadsheet: Sheet,
  presentation: Presentation, report: FileText, image: ImageIcon, video: Film, zip: FileArchive, code: FileCode2,
  automation: Workflow, link: Link2,
};

export function MaterialList({ materials, compact = false }: { materials: Material[]; compact?: boolean }) {
  return (
    <ul className={compact ? "space-y-1.5" : "grid grid-cols-1 gap-3 sm:grid-cols-2"}>
      {materials.map((m) => {
        const Icon = ICONS[m.type] ?? Link2;
        const href = m.url ?? `/api/materiais/${m.id}/download`;
        const isFile = !m.url && m.storage_path;
        const playInline = !compact && isFile && m.type === "video" && m.mime_type === "video/mp4";
        return (
          <li key={m.id} className={playInline ? "sm:col-span-2" : undefined}>
            {playInline && (
              <video controls playsInline preload="none" aria-label={m.title}
                className="mb-2 aspect-video w-full rounded-lg border border-navy-700 bg-navy-950">
                <source src={`${href}?reproduzir=1`} type="video/mp4" />
              </video>
            )}
            <TrackedLink
              href={href}
              event="material_click"
              entityType="material"
              entityId={m.id}
              className={
                compact
                  ? "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-ice/90 hover:bg-navy-800"
                  : `flex ${playInline ? "" : "h-full"} items-start gap-3 rounded-lg border border-navy-700 bg-navy-900/70 p-4 transition-colors hover:border-navy-600 hover:bg-navy-900`
              }
            >
              <Icon size={compact ? 15 : 18} className="mt-0.5 shrink-0 text-sky" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{m.title}</span>
                {!compact && (
                  <>
                    {m.description && <span className="mt-1 block text-[13px] text-muted">{m.description}</span>}
                    <span className="mt-2 block text-xs text-muted">
                      {MATERIAL_TYPE_LABEL[m.type]}
                      {m.version ? ` · versão ${m.version}` : ""}
                      {m.url ? ` · ${hostOf(m.url)}` : ""}
                      {m.published_at ? ` · ${formatDate(m.published_at)}` : ""}
                    </span>
                  </>
                )}
              </span>
              {isFile ? <Download size={14} className="mt-1 text-muted" aria-hidden /> : <ExternalLink size={14} className="mt-1 text-muted" aria-hidden />}
            </TrackedLink>
          </li>
        );
      })}
    </ul>
  );
}
