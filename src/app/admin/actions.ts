"use server";
/**
 * Server Actions do painel administrativo. Cada ação:
 *  1. valida a sessão e o acesso ao painel (requireStaff → getUser + has_admin_panel_access);
 *  2. chama a camada única de serviço (src/lib/admin/service.ts), a mesma usada pelo Codex;
 *  3. o banco aplica RLS, triggers de integridade e auditoria.
 */
import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import * as svc from "@/lib/admin/service";
import { requireStaff } from "@/lib/auth";

type Result = { ok: boolean; message: string; redirectTo?: string } | null;

const s = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : "";
};
const nullable = (f: FormData, k: string) => (f.has(k) ? s(f, k) || null : undefined);
const bool = (f: FormData, k: string) => f.get(k) === "on";
/** Conteúdo de prompt enviado em base64 (UTF-8) pelo cliente para preservar quebras de linha e bytes exatos. */
function promptContent(f: FormData): string | null {
  const b64 = s(f, "content_b64");
  if (b64) return Buffer.from(b64, "base64").toString("utf8");
  const raw = f.get("content");
  return typeof raw === "string" && raw.length ? raw : null;
}
const lines = (f: FormData, k: string) => s(f, k).split("\n").map((x) => x.trim()).filter(Boolean);

async function run(fn: () => Promise<string | { message: string; redirectTo?: string }>, paths: string[] = []): Promise<Result> {
  try {
    const out = await fn();
    paths.forEach((p) => revalidatePath(p));
    revalidatePath("/", "layout");
    return typeof out === "string" ? { ok: true, message: out } : { ok: true, ...out };
  } catch (e) {
    if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_REDIRECT")) throw e;
    if (e instanceof ZodError) return { ok: false, message: e.issues.map((i) => `${i.path.join(".") || "campo"}: ${i.message}`).join("; ") };
    return { ok: false, message: e instanceof Error ? svc.friendlyError(e.message) : "Erro inesperado." };
  }
}

// ---------------------------------------------------------------------------
// Experimentos
// ---------------------------------------------------------------------------
export async function createExperimentAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  return run(async () => {
    const e = await svc.createExperiment(sb, {
      title: s(f, "title"), name: s(f, "name") || s(f, "title"), slug: s(f, "slug") || undefined,
      kind: (s(f, "kind") || "competition") as svc.ExperimentInputT["kind"], category_id: s(f, "category_id") || null,
      summary: s(f, "summary"),
    });
    return { message: `${e.code} criado como rascunho.`, redirectTo: `/admin/experimentos/${e.id}` };
  }, ["/admin/experimentos"]);
}

export async function importDraftAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  return run(async () => {
    let data: unknown;
    try { data = JSON.parse(s(f, "draft_json")); }
    catch { throw new Error("Informe um JSON de importação válido."); }
    const report = await svc.importExperiment(sb, svc.ImportSchema.parse(data), { updateDraft: true });
    return { message: report.experiment.code + " importado em rascunho.", redirectTo: "/admin/experimentos/" + report.experiment.id };
  }, ["/admin/experimentos"]);
}

const EXP_TEXT_FIELDS = [
  "name", "title", "summary", "description", "duration_label", "cover_url", "cover_alt", "what_was_tested", "motivation", "objective",
  "conditions", "methodology", "rules", "deadline_label", "budget_label", "tools", "resources", "human_intervention",
  "execution_conditions", "limitations", "organizer_note", "experiment_date",
] as const;

export async function updateExperimentAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  const id = s(f, "id");
  return run(async () => {
    const patch: Record<string, unknown> = {};
    for (const k of EXP_TEXT_FIELDS) if (f.has(k)) patch[k] = s(f, k);
    if (f.has("slug")) patch.slug = s(f, "slug");
    if (f.has("kind")) patch.kind = s(f, "kind");
    if (f.has("stage")) patch.stage = s(f, "stage");
    if (f.has("technical_evaluation")) {
      const raw = s(f, "technical_evaluation").trim();
      try { patch.technical_evaluation = raw ? JSON.parse(raw) : null; }
      catch { throw new Error("A avaliação técnica precisa ser um JSON válido."); }
    }
    if (f.has("category_id")) patch.category_id = s(f, "category_id") || null;
    if (f.has("requires_desktop_present")) patch.requires_desktop = bool(f, "requires_desktop");
    if (f.has("social_links")) {
      patch.social_links = lines(f, "social_links").map((l) => {
        const [platform, url, ...title] = l.split("|").map((x) => x.trim());
        return { platform, url, ...(title.length ? { title: title.join(" ") } : {}) };
      });
    }
    if (f.has("related_codes")) {
      const codes = s(f, "related_codes").split(/[\s,]+/).filter(Boolean).map((c) => c.toUpperCase());
      if (codes.length) {
        const { data } = await sb.from("experiments").select("id, code").in("code", codes);
        patch.related_experiment_ids = (data ?? []).map((r) => r.id);
      } else patch.related_experiment_ids = [];
    }
    await svc.updateExperiment(sb, id, patch as Partial<svc.ExperimentInputT>, nullable(f, "change_reason"));
    return "Alterações salvas.";
  }, [`/admin/experimentos/${id}`]);
}

export async function setExperimentStatusAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  const id = s(f, "id");
  const status = s(f, "status") as "draft" | "published" | "archived";
  return run(async () => {
    await svc.setExperimentStatus(sb, id, status);
    return { published: "Experimento publicado.", draft: "Experimento despublicado (rascunho).", archived: "Experimento arquivado." }[status];
  }, [`/admin/experimentos/${id}`, "/admin/experimentos"]);
}

export async function setFeaturedAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  const id = s(f, "id");
  return run(async () => {
    await svc.setFeaturedExperiment(sb, s(f, "featured") === "1" ? id : null);
    return s(f, "featured") === "1" ? "Definido como destaque da página inicial." : "Destaque removido.";
  }, [`/admin/experimentos/${id}`]);
}

export async function duplicateExperimentAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  return run(async () => {
    const e = await svc.duplicateExperiment(sb, s(f, "id"));
    return { message: `Cópia criada: ${e.code}`, redirectTo: `/admin/experimentos/${e.id}` };
  }, ["/admin/experimentos"]);
}

export async function deleteDraftExperimentAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  return run(async () => {
    await svc.deleteDraftExperiment(sb, s(f, "id"));
    return { message: "Rascunho excluído. O identificador não será reutilizado.", redirectTo: "/admin/experimentos" };
  }, ["/admin/experimentos"]);
}

// ---------------------------------------------------------------------------
// Participantes
// ---------------------------------------------------------------------------
function participantFromForm(f: FormData): svc.ParticipantInputT {
  return {
    model_id: s(f, "model_id") || null,
    company: s(f, "company"), model_name: s(f, "model_name"), model_version: s(f, "model_version"), platform: s(f, "platform"),
    project_name: s(f, "project_name"), description: s(f, "description"), features: lines(f, "features"),
    dev_time_value: s(f, "dev_time_value"), dev_time_unit: s(f, "dev_time_unit") as svc.ParticipantInputT["dev_time_unit"],
    dev_time_approximate: bool(f, "dev_time_approximate"),
    cost_amount: s(f, "cost_amount"), cost_currency: s(f, "cost_currency"),
    play_url: s(f, "play_url"), repo_url: s(f, "repo_url"), commit_sha: s(f, "commit_sha"),
    delivered_version: s(f, "delivered_version"), delivered_at: s(f, "delivered_at") ? new Date(s(f, "delivered_at")).toISOString() : null,
    notes: s(f, "notes"), sort_order: s(f, "sort_order"),
  };
}

export async function addParticipantAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  const exp = s(f, "experiment_id");
  return run(async () => {
    const data = participantFromForm(f);
    if (data.model_id && !s(f, "model_name")) {
      const { data: m } = await sb.from("ai_models").select("name, version, platform, provider:ai_providers(name)").eq("id", data.model_id).single();
      if (m) {
        data.model_name = m.name;
        data.model_version ||= m.version;
        data.platform ||= m.platform;
        data.company ||= (m.provider as unknown as { name: string } | null)?.name ?? null;
      }
    }
    await svc.addParticipant(sb, exp, data);
    return "Participante adicionado.";
  }, [`/admin/experimentos/${exp}`]);
}

export async function updateParticipantAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  return run(async () => {
    await svc.updateParticipant(sb, s(f, "id"), participantFromForm(f));
    return "Participante atualizado.";
  }, [`/admin/experimentos/${s(f, "experiment_id")}`]);
}

export async function deleteParticipantAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  return run(async () => {
    await svc.deleteParticipant(sb, s(f, "id"));
    return "Participante removido.";
  }, [`/admin/experimentos/${s(f, "experiment_id")}`]);
}

// ---------------------------------------------------------------------------
// Materiais
// ---------------------------------------------------------------------------
export async function addMaterialAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  const exp = s(f, "experiment_id");
  return run(async () => {
    await svc.addMaterial(sb, exp, {
      participant_id: s(f, "participant_id"), title: s(f, "title"), description: s(f, "description"),
      type: s(f, "type") as svc.MaterialInputT["type"], url: s(f, "url"), storage_path: s(f, "storage_path"),
      mime_type: s(f, "mime_type"), size_bytes: s(f, "size_bytes") ? Number(s(f, "size_bytes")) : null,
      version: s(f, "version"), status: (s(f, "status") || "draft") as "draft",
    });
    return "Material cadastrado.";
  }, [`/admin/experimentos/${exp}`, "/admin/materiais"]);
}

export async function updateMaterialAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  return run(async () => {
    const patch: Record<string, unknown> = {};
    for (const k of ["title", "description", "url", "version", "type", "status", "sort_order"]) if (f.has(k)) patch[k] = s(f, k);
    if (f.has("participant_id")) patch.participant_id = s(f, "participant_id") || null;
    await svc.updateMaterial(sb, s(f, "id"), patch as Partial<svc.MaterialInputT>, nullable(f, "change_reason"));
    return "Material atualizado.";
  }, [`/admin/experimentos/${s(f, "experiment_id")}`, "/admin/materiais"]);
}

// ---------------------------------------------------------------------------
// Prompts
// ---------------------------------------------------------------------------
export async function createPromptAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  return run(async () => {
    // O conteúdo é lido sem trim/normalização para preservar o original byte a byte (após decodificação UTF-8).
    const p = await svc.createPrompt(sb, {
      title: s(f, "title"), slug: s(f, "slug") || undefined, description: s(f, "description"), category_id: s(f, "category_id"),
      content: promptContent(f),
      format: (s(f, "format") || "text") as "text", source_filename: s(f, "source_filename") || null,
    });
    const exp = s(f, "experiment_id");
    if (exp && p.version) await svc.linkPromptVersion(sb, exp, p.version.id, "original");
    return { message: `${p.code} criado.`, redirectTo: `/admin/prompts/${p.id}` };
  }, ["/admin/prompts"]);
}

export async function updatePromptMetaAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  const id = s(f, "id");
  return run(async () => {
    await svc.updatePromptMeta(sb, id, { title: s(f, "title"), slug: s(f, "slug"), description: s(f, "description"), category_id: s(f, "category_id") });
    await svc.setPromptModels(sb, id, f.getAll("model_ids").map(String).filter(Boolean));
    return "Metadados salvos.";
  }, [`/admin/prompts/${id}`]);
}

export async function addPromptVersionAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  const id = s(f, "id");
  return run(async () => {
    const content = promptContent(f);
    if (!content) throw new Error("Informe o conteúdo integral da nova versão.");
    const v = await svc.addPromptVersion(sb, id, { content, format: (s(f, "format") || "text") as "text", change_note: s(f, "change_note") || null, source_filename: s(f, "source_filename") || null });
    return `Versão ${v.version} criada (SHA-256 ${v.sha256.slice(0, 12)}…). As versões anteriores foram preservadas.`;
  }, [`/admin/prompts/${id}`]);
}

export async function setPromptStatusAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  const id = s(f, "id");
  return run(async () => {
    await svc.setPromptStatus(sb, id, s(f, "status") as "published");
    return "Status atualizado.";
  }, [`/admin/prompts/${id}`, "/admin/prompts"]);
}

export async function linkPromptAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  const exp = s(f, "experiment_id");
  return run(async () => {
    if (s(f, "unlink") === "1") await svc.unlinkPromptVersion(sb, exp, s(f, "prompt_version_id"));
    else await svc.linkPromptVersion(sb, exp, s(f, "prompt_version_id"), (s(f, "role") || "original") as "original");
    return s(f, "unlink") === "1" ? "Vínculo removido." : "Prompt vinculado.";
  }, [`/admin/experimentos/${exp}`]);
}

// ---------------------------------------------------------------------------
// Votações
// ---------------------------------------------------------------------------
export async function createPollAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  const exp = s(f, "experiment_id");
  return run(async () => {
    await svc.createPoll(sb, exp, { rules: s(f, "rules") || null });
    return "Votação criada em rascunho com todos os participantes.";
  }, [`/admin/experimentos/${exp}`, "/admin/votacoes"]);
}

export async function pollOptionsAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  return run(async () => {
    await svc.syncPollOptions(sb, s(f, "poll_id"), f.getAll("participant_ids").map(String));
    return "Participantes da votação atualizados.";
  }, [`/admin/experimentos/${s(f, "experiment_id")}`]);
}

/** Converte "AAAA-MM-DDTHH:mm" digitado no fuso de Recife (UTC−3, sem horário de verão) para Date UTC. */
function recifeToUtc(local: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) throw new Error("Data/hora inválida.");
  return new Date(`${local}:00-03:00`);
}

export async function schedulePollAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  return run(async () => {
    if (s(f, "confirm_authorized") !== "on") throw new Error("Confirme que a abertura foi autorizada pelo proprietário.");
    if (s(f, "mode") === "now") await svc.openPollNow(sb, s(f, "poll_id"), Number(s(f, "duration_days") || 7));
    else await svc.schedulePoll(sb, s(f, "poll_id"), recifeToUtc(s(f, "opens_at")), recifeToUtc(s(f, "closes_at")));
    return s(f, "mode") === "now" ? "Votação aberta." : "Votação agendada.";
  }, [`/admin/experimentos/${s(f, "experiment_id")}`, "/admin/votacoes"]);
}

export async function updatePollAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  return run(async () => {
    const poll = s(f, "poll_id");
    const reason = s(f, "change_reason");
    const op = s(f, "op");
    if (op === "close_now") await svc.closePollNow(sb, poll, reason);
    else if (op === "change_close") await svc.changePollClose(sb, poll, recifeToUtc(s(f, "closes_at")), reason);
    else if (op === "cancel") await svc.cancelPoll(sb, poll, reason);
    else if (op === "delete_draft") await svc.deleteDraftPoll(sb, poll);
    else await svc.updatePollSettings(sb, poll, { rules: s(f, "rules") || null }, reason || null);
    return { close_now: "Votação encerrada.", change_close: "Encerramento alterado e registrado no histórico.", cancel: "Votação cancelada.", delete_draft: "Votação em rascunho excluída." }[op] ?? "Configurações salvas.";
  }, [`/admin/experimentos/${s(f, "experiment_id")}`, "/admin/votacoes"]);
}

export async function moderateVoteAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  return run(async () => {
    await svc.moderateVote(sb, s(f, "vote_id"), s(f, "op") as "invalidate", s(f, "reason"));
    return s(f, "op") === "invalidate" ? "Voto invalidado e auditado." : "Voto restaurado e auditado.";
  }, [`/admin/votacoes/${s(f, "poll_id")}`]);
}

// ---------------------------------------------------------------------------
// Catálogo
// ---------------------------------------------------------------------------
export async function upsertProviderAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  return run(async () => {
    await svc.upsertProvider(sb, { name: s(f, "name"), slug: s(f, "slug") || undefined, website: s(f, "website"), status: (s(f, "status") || "active") as "active" }, s(f, "id") || undefined);
    return "Empresa salva.";
  }, ["/admin/modelos"]);
}

export async function upsertModelAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  return run(async () => {
    await svc.upsertModel(sb, {
      provider_id: s(f, "provider_id"), name: s(f, "name"), slug: s(f, "slug") || undefined, version: s(f, "version"), family: s(f, "family"),
      platform: s(f, "platform"), description: s(f, "description"), website: s(f, "website"), category: s(f, "category"),
      info_source: (s(f, "info_source") || "organizer") as "organizer", status: (s(f, "status") || "active") as "active",
    }, s(f, "id") || undefined);
    return "Modelo salvo.";
  }, ["/admin/modelos"]);
}

export async function upsertCategoryAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  return run(async () => {
    await svc.upsertCategory(sb, { name: s(f, "name"), slug: s(f, "slug") || undefined, description: s(f, "description"), sort_order: s(f, "sort_order"), status: (s(f, "status") || "active") as "active" }, s(f, "id") || undefined);
    return "Categoria salva.";
  }, ["/admin/modelos"]);
}

// ---------------------------------------------------------------------------
// Usuários e permissões
// ---------------------------------------------------------------------------
export async function blockUserAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  return run(async () => {
    const { error } = await sb.rpc("admin_set_user_blocked", { p_user_id: s(f, "user_id"), p_blocked: s(f, "blocked") === "1", p_reason: s(f, "reason") });
    if (error) throw new Error(error.message);
    return s(f, "blocked") === "1" ? "Conta bloqueada." : "Conta desbloqueada.";
  }, ["/admin/usuarios"]);
}

export async function setRoleAction(_p: Result, f: FormData): Promise<Result> {
  const { sb, role } = await requireStaff();
  return run(async () => {
    if (role !== "master") throw new Error("Somente o MASTER gerencia permissões.");
    const userId = s(f, "user_id");
    const newRole = s(f, "role");
    if (!newRole) {
      const { error } = await sb.from("admin_roles").delete().eq("user_id", userId);
      if (error) throw new Error(error.message);
      return "Permissão removida.";
    }
    if (!["master", "admin", "editor", "moderator", "analyst", "automation"].includes(newRole)) throw new Error("Papel inválido.");
    const { error } = await sb.from("admin_roles").upsert({ user_id: userId, role: newRole, note: s(f, "note") || null });
    if (error) throw new Error(error.message);
    return `Papel ${newRole} concedido.`;
  }, ["/admin/usuarios"]);
}

export async function processDeletionAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  return run(async () => {
    const { error } = await sb.rpc("admin_process_deletion", { p_request_id: s(f, "request_id"), p_note: s(f, "note") || null });
    if (error) throw new Error(error.message);
    return "Dados pessoais anonimizados. Conclua removendo a conta em Authentication → Users no Supabase.";
  }, ["/admin/usuarios"]);
}

// ---------------------------------------------------------------------------
// Configurações
// ---------------------------------------------------------------------------
export async function saveSettingsAction(_p: Result, f: FormData): Promise<Result> {
  const { sb } = await requireStaff();
  return run(async () => {
    const nullIfEmpty = (v: string) => (v.trim() === "" ? null : v.trim());
    const values: Record<string, unknown> = {
      "site.name": s(f, "site.name"),
      "site.tagline": s(f, "site.tagline"),
      "site.description": s(f, "site.description"),
      "site.logo_url": nullIfEmpty(s(f, "site.logo_url")),
      "site.og_image_url": nullIfEmpty(s(f, "site.og_image_url")),
      "site.contact_email": nullIfEmpty(s(f, "site.contact_email")),
      "site.social_links": lines(f, "site.social_links").map((l) => {
        const [platform, url, ...title] = l.split("|").map((x) => x.trim());
        return { platform, url, ...(title.length ? { title: title.join(" ") } : {}) };
      }),
      "home.sections": { featured: bool(f, "home.featured"), recent: bool(f, "home.recent"), prompts: bool(f, "home.prompts"), ranking: bool(f, "home.ranking") },
      "polls.default_duration_days": Number(s(f, "polls.default_duration_days") || 7),
      "pages.methodology_extra": s(f, "pages.methodology_extra"),
      "pages.privacy_extra": s(f, "pages.privacy_extra"),
      "pages.terms_extra": s(f, "pages.terms_extra"),
      "pages.about": s(f, "pages.about"),
    };
    for (const [k, v] of Object.entries(values)) await svc.setSetting(sb, k, v);
    return "Configurações salvas.";
  }, ["/admin/configuracoes"]);
}
