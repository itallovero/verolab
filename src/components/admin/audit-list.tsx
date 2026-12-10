import { Badge } from "@/components/ui/primitives";
import { formatDate } from "@/lib/format";

export interface AuditRow {
  id: number; actor_id: string | null; actor_role: string | null; source: string; action: string; entity_type: string;
  entity_id: string | null; changes: Record<string, { from: unknown; to: unknown }> | null; reason: string | null; created_at: string;
}

const ENTITY: Record<string, string> = {
  experiments: "Experimento", experiment_participants: "Participante", experiment_materials: "Material", experiment_prompts: "Vínculo de prompt",
  experiment_changelog: "Histórico público", prompts: "Prompt", prompt_versions: "Versão de prompt", prompt_models: "Modelos do prompt",
  polls: "Votação", poll_options: "Opção de votação", ai_providers: "Empresa", ai_models: "Modelo", categories: "Categoria",
  platform_settings: "Configuração", admin_roles: "Permissão", data_deletion_requests: "Pedido de exclusão", votes: "Voto", profiles: "Usuário",
};

function summarize(changes: AuditRow["changes"]): string {
  if (!changes) return "";
  const keys = Object.keys(changes);
  if (!keys.length) return "";
  return keys.slice(0, 6).join(", ") + (keys.length > 6 ? ` +${keys.length - 6}` : "");
}

export function AuditList({ rows, showChanges = false }: { rows: AuditRow[]; showChanges?: boolean }) {
  if (!rows.length) return <p className="text-sm text-muted">Nenhuma atividade registrada ainda.</p>;
  return (
    <ul className="divide-y divide-navy-700/60">
      {rows.map((r) => (
        <li key={r.id} className="py-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={r.source === "automation" ? "blue" : r.source === "system" ? "neutral" : "success"}>{r.source === "automation" ? "Codex" : r.source === "system" ? "Sistema" : "Painel"}</Badge>
            <span className="text-ice">{ENTITY[r.entity_type] ?? r.entity_type}</span>
            <span className="font-mono text-xs text-muted">{r.action}</span>
            <span className="ml-auto text-xs text-muted">{formatDate(r.created_at, true)}</span>
          </div>
          <p className="mt-1 text-xs text-muted">
            {r.actor_role ? `${r.actor_role} · ` : ""}{r.entity_id ? <span className="font-mono">{r.entity_id.slice(0, 8)}</span> : null}
            {summarize(r.changes) && <> · campos: {summarize(r.changes)}</>}
          </p>
          {r.reason && <p className="mt-1 text-xs text-amber-200">Justificativa: {r.reason}</p>}
          {showChanges && r.changes && Object.keys(r.changes).length > 0 && (
            <details className="mt-2">
              <summary className="cursor-pointer text-xs text-sky">Ver alterações</summary>
              <pre className="mt-2 max-h-64 overflow-auto rounded-md border border-navy-700 bg-navy-950 p-3 font-mono text-[11px] text-muted">{JSON.stringify(r.changes, null, 2)}</pre>
            </details>
          )}
        </li>
      ))}
    </ul>
  );
}
