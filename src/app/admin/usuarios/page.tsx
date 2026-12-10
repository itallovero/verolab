import { blockUserAction, processDeletionAction, setRoleAction } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { PageTitle, Panel } from "@/components/admin/fields";
import { Badge } from "@/components/ui/primitives";
import { requireStaff } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Usuários" };

interface UserRow { user_id: string; email: string; display_name: string | null; created_at: string; last_sign_in_at: string | null; votes: number; is_blocked: boolean; role: string | null; deletion_requested: boolean; total_count: number }

export default async function AdminUsers({ searchParams }: { searchParams: Promise<{ q?: string; pagina?: string }> }) {
  const { sb, role } = await requireStaff();
  const { q = "", pagina = "1" } = await searchParams;
  const page = Math.max(1, Number(pagina) || 1);
  if (!["master", "admin"].includes(role)) {
    return <><PageTitle title="Usuários" /><p className="text-sm text-muted">Seu papel não permite consultar usuários.</p></>;
  }
  const [{ data: users, error }, { data: requests }] = await Promise.all([
    sb.rpc("admin_list_users", { p_search: q || null, p_limit: 50, p_offset: (page - 1) * 50 }),
    sb.from("data_deletion_requests").select("id, user_id, status, user_note, requested_at").in("status", ["pending", "processing"]).order("requested_at"),
  ]);
  const rows = (users ?? []) as UserRow[];
  const isMaster = role === "master";
  return (
    <>
      <PageTitle title="Usuários" description="Dados pessoais minimizados. Não é possível ver senhas nem assumir a identidade de usuários." />
      {(requests ?? []).length > 0 && (
        <div className="mb-6"><Panel title="Solicitações de exclusão de dados">
          <ul className="space-y-3">{(requests ?? []).map((r) => (
            <li key={r.id} className="rounded-md border border-navy-700 p-3 text-sm">
              <p className="text-ice"><span className="font-mono text-xs">{r.user_id?.slice(0, 8)}</span> · {formatDateTime(r.requested_at)}</p>
              {r.user_note && <p className="mt-1 text-xs text-muted">{r.user_note}</p>}
              {isMaster && (
                <div className="mt-3"><ActionForm action={processDeletionAction} submitLabel="Anonimizar dados" variant="danger" inline confirmMessage="Anonimizar os dados pessoais deste usuário? Votos permanecem apenas como contagem anônima.">
                  <input type="hidden" name="request_id" value={r.id} />
                  <input name="note" placeholder="Nota interna" className="field h-8 w-56 text-xs" />
                </ActionForm></div>
              )}
            </li>
          ))}</ul>
        </Panel></div>
      )}
      <form className="mb-4 flex gap-2"><input name="q" defaultValue={q} placeholder="Buscar por e-mail ou nome" className="field h-10 max-w-sm" /><button className="rounded-md border border-navy-700 px-3 text-sm text-ice">Buscar</button></form>
      {error && <p className="text-sm text-red-300">{error.message}</p>}
      <p className="mb-2 text-xs text-muted">{rows[0]?.total_count ?? 0} usuários</p>
      <ul className="divide-y divide-navy-700/60 rounded-lg border border-navy-700">
        {rows.map((u) => (
          <li key={u.user_id} className="p-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-ice">{u.email}</span>
              {u.display_name && <span className="text-muted">· {u.display_name}</span>}
              {u.role && <Badge tone="blue">{u.role}</Badge>}
              {u.is_blocked && <Badge tone="danger">bloqueado</Badge>}
              {u.deletion_requested && <Badge tone="warning">exclusão solicitada</Badge>}
            </div>
            <p className="mt-1 text-xs text-muted">Cadastro {formatDateTime(u.created_at)} · último acesso {formatDateTime(u.last_sign_in_at)} · {u.votes} voto(s)</p>
            {isMaster && (
              <details className="mt-2">
                <summary className="cursor-pointer text-xs text-sky">Gerenciar</summary>
                <div className="mt-3 flex flex-col gap-3">
                  <ActionForm action={blockUserAction} submitLabel={u.is_blocked ? "Desbloquear" : "Bloquear conta"} variant={u.is_blocked ? "secondary" : "danger"} inline>
                    <input type="hidden" name="user_id" value={u.user_id} /><input type="hidden" name="blocked" value={u.is_blocked ? "0" : "1"} />
                    <input name="reason" required minLength={5} placeholder="Justificativa" className="field h-8 w-64 text-xs" />
                  </ActionForm>
                  <ActionForm action={setRoleAction} submitLabel="Salvar permissão" variant="secondary" inline confirmMessage="Alterar a permissão administrativa desta conta?">
                    <input type="hidden" name="user_id" value={u.user_id} />
                    <select name="role" defaultValue={u.role ?? ""} className="field h-8 w-44 text-xs">
                      <option value="">Usuário comum</option><option value="master">MASTER</option><option value="admin">Administrador</option>
                      <option value="editor">Editor</option><option value="moderator">Moderador</option><option value="analyst">Analista</option><option value="automation">Automação (Codex)</option>
                    </select>
                  </ActionForm>
                </div>
              </details>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
