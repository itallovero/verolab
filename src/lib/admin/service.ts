/**
 * VERO LAB — camada única de operações administrativas.
 *
 * Usada tanto pelo painel (/admin, via Server Actions) quanto pela administração assistida
 * pelo Codex (scripts/admin/cli.ts). As duas origens usam o MESMO banco, as MESMAS validações
 * e o MESMO sistema de auditoria (triggers). A autorização é sempre do banco (RLS + papéis).
 *
 * Este arquivo não usa aliases de import para poder ser executado diretamente pelo Node.
 */
import { z } from "zod";
import { technicalEvaluationSchema } from "../technical-evaluation.ts";
import type { SupabaseClient } from "@supabase/supabase-js";

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------
export class AdminError extends Error {
  readonly details?: unknown;
  constructor(message: string, details?: unknown) {
    super(message);
    this.details = details;
  }
}

const DB_MESSAGES: [RegExp, string][] = [
  [/change_reason_required/, "Esta alteração exige uma justificativa (mínimo de 5 caracteres)."],
  [/poll_options_locked/, "As opções da votação não podem mudar depois da abertura."],
  [/poll_needs_at_least_two_options/, "A votação precisa de pelo menos dois participantes."],
  [/poll_closed_is_final/, "A votação já foi encerrada e não pode ser alterada."],
  [/poll_cancelled_is_final/, "A votação foi cancelada e não pode ser alterada."],
  [/poll_opens_at_locked_after_start/, "A data de abertura não pode mudar depois do início."],
  [/poll_started_cannot_return_to_draft/, "Uma votação iniciada não pode voltar a rascunho."],
  [/poll_closes_at_must_be_in_future|poll_closes_at_cannot_be_in_the_past/, "A data de encerramento precisa estar no futuro."],
  [/poll_dates/, "O encerramento precisa ser depois da abertura."],
  [/participant_delivery_locked_after_poll_start/, "Dados de entrega dos participantes ficam congelados depois da abertura da votação. Publique uma nova versão como material."],
  [/participant_locked_after_poll_start/, "Participantes não podem ser removidos depois da abertura da votação."],
  [/experiment_prompt_locked_after_poll_start/, "O prompt vinculado não pode mudar depois da abertura da votação."],
  [/prompt_without_version_cannot_be_published/, "Adicione o conteúdo do prompt antes de publicar."],
  [/only_draft_polls_can_be_deleted/, "Somente votações em rascunho podem ser excluídas."],
  [/cannot_remove_last_master/, "Não é possível remover o último MASTER."],
  [/duplicate key value.*slug/, "Já existe um registro com este slug."],
  [/duplicate key value.*ai_models_identity/, "Este modelo (empresa + nome + versão) já está cadastrado."],
  [/duplicate key value.*experiments_one_featured/, "Já existe outro experimento em destaque."],
  [/duplicate key value/, "Registro duplicado."],
  [/row-level security|permission denied|forbidden/, "Você não tem permissão para esta operação."],
  [/violates foreign key/, "Referência inválida (registro relacionado inexistente ou de outro experimento)."],
  [/violates check constraint/, "Algum campo tem formato inválido (ex.: URLs devem começar com https://)."],
];

export function friendlyError(message: string): string {
  for (const [re, msg] of DB_MESSAGES) if (re.test(message)) return msg;
  return message;
}

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new AdminError(friendlyError(res.error.message), res.error);
  return res.data as T;
}

export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

const optText = (max = 20000) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().max(max).nullable().optional());
const optUrl = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? null : typeof v === "string" ? v.trim() : v),
  z.string().url().regex(/^https:\/\//, "Use uma URL https://").max(2000).nullable().optional(),
);
const slugSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug inválido (use letras minúsculas, números e hífens)").max(120);
const reasonSchema = z.string().trim().min(5, "Justificativa muito curta").max(1000);

// ---------------------------------------------------------------------------
// Experimentos
// ---------------------------------------------------------------------------
export const ExperimentInput = z.object({
  slug: slugSchema.optional(),
  name: z.string().trim().min(1).max(160),
  title: z.string().trim().min(1).max(200),
  summary: optText(600),
  description: optText(),
  kind: z.enum(["competition", "individual_test", "news", "demo", "study", "informative"]).default("competition"),
  category_id: z.string().uuid().nullable().optional(),
  stage: z.enum(["planned", "in_progress", "completed", "cancelled"]).optional(),
  experiment_date: z.preprocess((v) => (v === "" ? null : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional()),
  duration_label: optText(120),
  cover_url: optUrl,
  cover_alt: optText(300),
  what_was_tested: optText(),
  motivation: optText(),
  objective: optText(),
  conditions: optText(),
  methodology: optText(),
  rules: optText(),
  deadline_label: optText(300),
  budget_label: optText(300),
  tools: optText(2000),
  resources: optText(2000),
  human_intervention: optText(2000),
  execution_conditions: optText(2000),
  limitations: optText(),
  organizer_note: optText(2000),
  technical_evaluation: technicalEvaluationSchema.nullable().optional(),
  requires_desktop: z.boolean().optional(),
  social_links: z.array(z.object({ platform: z.string().max(40), url: z.string().url().regex(/^https:\/\//), title: z.string().max(120).optional() })).optional(),
  related_experiment_ids: z.array(z.string().uuid()).optional(),
});
export type ExperimentInputT = z.input<typeof ExperimentInput>;

export async function createExperiment(sb: SupabaseClient, input: ExperimentInputT) {
  const data = ExperimentInput.parse(input);
  const slug = data.slug ?? slugify(data.title);
  return check(await sb.from("experiments").insert({ ...data, slug, status: "draft" }).select("id, code, slug").single()) as {
    id: string; code: string; slug: string;
  };
}

export async function updateExperiment(sb: SupabaseClient, id: string, patch: Partial<ExperimentInputT>, reason?: string | null) {
  const data = ExperimentInput.partial().parse(patch);
  const row: Record<string, unknown> = { ...data };
  if (reason) row.change_reason = reasonSchema.parse(reason);
  check(await sb.from("experiments").update(row).eq("id", id).select("id").single());
}

export async function setExperimentStatus(sb: SupabaseClient, id: string, status: "draft" | "published" | "archived") {
  if (status === "published") {
    const { data: exp } = await sb.from("experiments").select("title, slug").eq("id", id).single();
    if (!exp) throw new AdminError("Experimento não encontrado.");
  }
  const patch: Record<string, unknown> = { status };
  if (status !== "published") patch.is_featured = false;
  check(await sb.from("experiments").update(patch).eq("id", id).select("id").single());
}

export async function setFeaturedExperiment(sb: SupabaseClient, id: string | null) {
  check(await sb.from("experiments").update({ is_featured: false }).eq("is_featured", true).select("id"));
  if (id) {
    const { data } = await sb.from("experiments").select("status").eq("id", id).single();
    if (data?.status !== "published") throw new AdminError("Somente experimentos publicados podem ficar em destaque.");
    check(await sb.from("experiments").update({ is_featured: true }).eq("id", id).select("id").single());
  }
}

/** Duplica como NOVO rascunho (novo identificador EXP). Não copia votação, votos nem materiais. */
export async function duplicateExperiment(sb: SupabaseClient, id: string) {
  const src = check(await sb.from("experiments").select("*").eq("id", id).single()) as Record<string, unknown>;
  const omit = ["id", "code", "slug", "status", "is_featured", "published_at", "created_at", "updated_at", "created_by", "change_reason"];
  const copy = Object.fromEntries(Object.entries(src).filter(([k]) => !omit.includes(k)));
  const created = check(await sb.from("experiments").insert({
    ...copy, slug: `${src.slug}-copia-${Date.now().toString(36)}`, title: `${src.title} (cópia)`, status: "draft",
  }).select("id, code, slug").single()) as { id: string; code: string; slug: string };
  const parts = check(await sb.from("experiment_participants").select("*").eq("experiment_id", id)) as Record<string, unknown>[];
  if (parts.length) {
    check(await sb.from("experiment_participants").insert(parts.map((p) => {
      const { id: _i, experiment_id: _e, created_at: _c, updated_at: _u, ...rest } = p;
      void _i; void _e; void _c; void _u;
      return { ...rest, experiment_id: created.id };
    })));
  }
  return created;
}

export async function deleteDraftExperiment(sb: SupabaseClient, id: string) {
  check(await sb.from("experiments").delete().eq("id", id).eq("status", "draft").select("id").single());
}

// ---------------------------------------------------------------------------
// Participantes
// ---------------------------------------------------------------------------
export const ParticipantInput = z.object({
  model_id: z.string().uuid().nullable().optional(),
  company: optText(120),
  model_name: z.string().trim().min(1).max(120),
  model_version: optText(60),
  platform: optText(120),
  project_name: optText(160),
  description: optText(5000),
  features: z.array(z.string().trim().min(1).max(200)).max(40).optional(),
  dev_time_value: z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().nonnegative().nullable().optional()),
  dev_time_unit: z.preprocess((v) => (v === "" ? null : v), z.enum(["seconds", "minutes", "hours", "days"]).nullable().optional()),
  dev_time_approximate: z.boolean().optional(),
  cost_amount: z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().nonnegative().nullable().optional()),
  cost_currency: z.preprocess((v) => (v === "" ? null : typeof v === "string" ? v.toUpperCase() : v), z.string().regex(/^[A-Z]{3}$/).nullable().optional()),
  play_url: optUrl,
  repo_url: optUrl,
  commit_sha: z.preprocess((v) => (v === "" ? null : typeof v === "string" ? v.trim().toLowerCase() : v), z.string().regex(/^[0-9a-f]{7,40}$/, "Commit SHA inválido").nullable().optional()),
  delivered_version: optText(60),
  delivered_at: z.preprocess((v) => (v === "" ? null : v), z.string().nullable().optional()),
  notes: optText(2000),
  sort_order: z.preprocess((v) => (v === "" || v == null ? undefined : Number(v)), z.number().int().optional()),
});
export type ParticipantInputT = z.input<typeof ParticipantInput>;

export async function addParticipant(sb: SupabaseClient, experimentId: string, input: ParticipantInputT) {
  const data = ParticipantInput.parse(input);
  if (data.sort_order === undefined) {
    const { count } = await sb.from("experiment_participants").select("id", { count: "exact", head: true }).eq("experiment_id", experimentId);
    data.sort_order = (count ?? 0) + 1;
  }
  return check(await sb.from("experiment_participants").insert({ ...data, experiment_id: experimentId }).select("id").single()) as { id: string };
}

export async function updateParticipant(sb: SupabaseClient, id: string, patch: Partial<ParticipantInputT>) {
  check(await sb.from("experiment_participants").update(ParticipantInput.partial().parse(patch)).eq("id", id).select("id").single());
}

export async function deleteParticipant(sb: SupabaseClient, id: string) {
  check(await sb.from("experiment_participants").delete().eq("id", id).select("id").single());
}

// ---------------------------------------------------------------------------
// Materiais
// ---------------------------------------------------------------------------
export const MATERIAL_TYPES = ["game", "site", "app", "repository", "pdf", "document", "spreadsheet", "presentation", "report", "image", "video", "zip", "code", "automation", "link", "other"] as const;
export const ALLOWED_UPLOAD_MIME = [
  "application/pdf", "application/zip", "application/json", "text/plain", "text/markdown", "text/csv",
  "image/png", "image/jpeg", "image/webp",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
];
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

export const MaterialInput = z.object({
  participant_id: z.preprocess((v) => (v === "" ? null : v), z.string().uuid().nullable().optional()),
  title: z.string().trim().min(1).max(200),
  description: optText(2000),
  type: z.enum(MATERIAL_TYPES),
  url: optUrl,
  storage_path: z.preprocess((v) => (v === "" ? null : v), z.string().regex(/^[A-Za-z0-9/_.-]+$/).refine((s) => !s.includes(".."), "Caminho inválido").nullable().optional()),
  mime_type: optText(120),
  size_bytes: z.number().int().nonnegative().max(MAX_UPLOAD_BYTES).nullable().optional(),
  version: optText(60),
  supersedes_id: z.preprocess((v) => (v === "" ? null : v), z.string().uuid().nullable().optional()),
  sort_order: z.preprocess((v) => (v === "" || v == null ? undefined : Number(v)), z.number().int().optional()),
  status: z.enum(["draft", "published", "archived"]).optional(),
});
export type MaterialInputT = z.input<typeof MaterialInput>;

export async function addMaterial(sb: SupabaseClient, experimentId: string, input: MaterialInputT) {
  const data = MaterialInput.parse(input);
  if (!data.url && !data.storage_path) throw new AdminError("Informe uma URL ou envie um arquivo.");
  if (data.mime_type && data.storage_path && !ALLOWED_UPLOAD_MIME.includes(data.mime_type)) throw new AdminError("Tipo de arquivo não permitido.");
  return check(await sb.from("experiment_materials").insert({ ...data, experiment_id: experimentId }).select("id").single()) as { id: string };
}

export async function updateMaterial(sb: SupabaseClient, id: string, patch: Partial<MaterialInputT>, reason?: string | null) {
  const row: Record<string, unknown> = { ...MaterialInput.partial().parse(patch) };
  if (reason) row.change_reason = reasonSchema.parse(reason);
  check(await sb.from("experiment_materials").update(row).eq("id", id).select("id").single());
}

// ---------------------------------------------------------------------------
// Prompts (conteúdo nunca é alterado: cada mudança cria nova versão)
// ---------------------------------------------------------------------------
export const PromptInput = z.object({
  slug: slugSchema.optional(),
  title: z.string().trim().min(1).max(200),
  description: optText(2000),
  category_id: z.preprocess((v) => (v === "" ? null : v), z.string().uuid().nullable().optional()),
});
// O conteúdo NÃO é aparado nem normalizado: é armazenado exatamente como recebido.
const PromptContent = z.string().min(1, "O conteúdo do prompt é obrigatório").max(500000);
const PromptFormat = z.enum(["text", "markdown", "json"]).default("text");

export async function createPrompt(
  sb: SupabaseClient,
  input: z.input<typeof PromptInput> & { content?: string | null; format?: "text" | "markdown" | "json"; change_note?: string | null; source_filename?: string | null },
) {
  const meta = PromptInput.parse(input);
  const slug = meta.slug ?? slugify(meta.title);
  const prompt = check(await sb.from("prompts").insert({ ...meta, slug }).select("id, code, slug").single()) as { id: string; code: string; slug: string };
  let version: { id: string; version: number; sha256: string } | null = null;
  if (input.content) {
    version = await addPromptVersion(sb, prompt.id, { content: input.content, format: input.format, change_note: input.change_note ?? "Versão original", source_filename: input.source_filename });
  }
  return { ...prompt, version };
}

export async function addPromptVersion(
  sb: SupabaseClient, promptId: string,
  input: { content: string; format?: "text" | "markdown" | "json"; change_note?: string | null; source_filename?: string | null },
) {
  const content = PromptContent.parse(input.content);
  const format = PromptFormat.parse(input.format);
  if (format === "json") {
    try { JSON.parse(content); } catch { throw new AdminError("O conteúdo marcado como JSON não é um JSON válido."); }
  }
  return check(await sb.from("prompt_versions").insert({
    prompt_id: promptId, content, format, change_note: input.change_note ?? null, source_filename: input.source_filename ?? null,
  }).select("id, version, sha256").single()) as { id: string; version: number; sha256: string };
}

export async function updatePromptMeta(sb: SupabaseClient, id: string, patch: Partial<z.input<typeof PromptInput>>) {
  check(await sb.from("prompts").update(PromptInput.partial().parse(patch)).eq("id", id).select("id").single());
}

export async function setPromptStatus(sb: SupabaseClient, id: string, status: "draft" | "published" | "archived") {
  check(await sb.from("prompts").update({ status }).eq("id", id).select("id").single());
}

export async function setPromptModels(sb: SupabaseClient, promptId: string, modelIds: string[]) {
  check(await sb.from("prompt_models").delete().eq("prompt_id", promptId).select("prompt_id"));
  if (modelIds.length) check(await sb.from("prompt_models").insert(modelIds.map((model_id) => ({ prompt_id: promptId, model_id }))));
}

export async function linkPromptVersion(sb: SupabaseClient, experimentId: string, promptVersionId: string, role: "original" | "auxiliary" = "original") {
  check(await sb.from("experiment_prompts").upsert({ experiment_id: experimentId, prompt_version_id: promptVersionId, role }));
}

export async function unlinkPromptVersion(sb: SupabaseClient, experimentId: string, promptVersionId: string) {
  check(await sb.from("experiment_prompts").delete().eq("experiment_id", experimentId).eq("prompt_version_id", promptVersionId).select("experiment_id"));
}

// ---------------------------------------------------------------------------
// Votações
// ---------------------------------------------------------------------------
export async function createPoll(sb: SupabaseClient, experimentId: string, opts: { rules?: string | null } = {}) {
  const poll = check(await sb.from("polls").insert({
    experiment_id: experimentId, rules: opts.rules ?? null,
  }).select("id").single()) as { id: string };
  const parts = check(await sb.from("experiment_participants").select("id").eq("experiment_id", experimentId)) as { id: string }[];
  if (parts.length) {
    check(await sb.from("poll_options").insert(parts.map((p) => ({ poll_id: poll.id, experiment_id: experimentId, participant_id: p.id }))));
  }
  return poll;
}

export async function syncPollOptions(sb: SupabaseClient, pollId: string, participantIds: string[]) {
  const poll = check(await sb.from("polls").select("experiment_id").eq("id", pollId).single()) as { experiment_id: string };
  const current = (check(await sb.from("poll_options").select("participant_id").eq("poll_id", pollId)) as { participant_id: string }[]).map((o) => o.participant_id);
  const add = participantIds.filter((id) => !current.includes(id));
  const remove = current.filter((id) => !participantIds.includes(id));
  if (add.length) check(await sb.from("poll_options").insert(add.map((participant_id) => ({ poll_id: pollId, experiment_id: poll.experiment_id, participant_id }))));
  if (remove.length) check(await sb.from("poll_options").delete().eq("poll_id", pollId).in("participant_id", remove).select("poll_id"));
}

export async function updatePollSettings(sb: SupabaseClient, pollId: string, patch: { rules?: string | null }, reason?: string | null) {
  const row: Record<string, unknown> = { ...patch };
  if (reason) row.change_reason = reasonSchema.parse(reason);
  check(await sb.from("polls").update(row).eq("id", pollId).select("id").single());
}

/** Agenda a votação (datas em UTC). Exige autorização humana explícita na primeira abertura — ver AGENTS.md. */
export async function schedulePoll(sb: SupabaseClient, pollId: string, opensAt: Date, closesAt: Date) {
  if (!(closesAt > opensAt)) throw new AdminError("O encerramento precisa ser depois da abertura.");
  check(await sb.from("polls").update({ status: "scheduled", opens_at: opensAt.toISOString(), closes_at: closesAt.toISOString() }).eq("id", pollId).select("id").single());
}

export async function openPollNow(sb: SupabaseClient, pollId: string, durationDays: number) {
  if (!(durationDays > 0 && durationDays <= 90)) throw new AdminError("Duração inválida (1 a 90 dias).");
  const now = new Date();
  await schedulePoll(sb, pollId, now, new Date(now.getTime() + durationDays * 86400000));
}

export async function changePollClose(sb: SupabaseClient, pollId: string, closesAt: Date, reason: string) {
  check(await sb.from("polls").update({ closes_at: closesAt.toISOString(), change_reason: reasonSchema.parse(reason) }).eq("id", pollId).select("id").single());
}

export async function closePollNow(sb: SupabaseClient, pollId: string, reason: string) {
  await changePollClose(sb, pollId, new Date(), reason);
}

export async function cancelPoll(sb: SupabaseClient, pollId: string, reason: string) {
  check(await sb.from("polls").update({ status: "cancelled", change_reason: reasonSchema.parse(reason) }).eq("id", pollId).select("id").single());
}

export async function deleteDraftPoll(sb: SupabaseClient, pollId: string) {
  check(await sb.from("poll_options").delete().eq("poll_id", pollId).select("poll_id"));
  check(await sb.from("polls").delete().eq("id", pollId).eq("status", "draft").select("id").single());
}

export async function moderateVote(sb: SupabaseClient, voteId: string, action: "invalidate" | "restore", reason: string) {
  check(await sb.rpc("moderate_vote", { p_vote_id: voteId, p_action: action, p_reason: reasonSchema.parse(reason) }));
}

// ---------------------------------------------------------------------------
// Catálogo
// ---------------------------------------------------------------------------
export const ProviderInput = z.object({
  slug: slugSchema.optional(),
  name: z.string().trim().min(1).max(80),
  website: optUrl,
  logo_url: optUrl,
  status: z.enum(["active", "archived"]).optional(),
});
export const ModelInput = z.object({
  slug: slugSchema.optional(),
  provider_id: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  family: optText(80),
  version: optText(60),
  platform: optText(120),
  description: optText(5000),
  logo_url: optUrl,
  website: optUrl,
  category: optText(80),
  info_source: z.enum(["organizer", "verified"]).optional(),
  status: z.enum(["active", "archived"]).optional(),
});
export const CategoryInput = z.object({
  slug: slugSchema.optional(),
  name: z.string().trim().min(1).max(80),
  description: optText(1000),
  sort_order: z.preprocess((v) => (v === "" || v == null ? undefined : Number(v)), z.number().int().optional()),
  status: z.enum(["active", "archived"]).optional(),
});

export async function upsertProvider(sb: SupabaseClient, input: z.input<typeof ProviderInput>, id?: string) {
  const data = ProviderInput.parse(input);
  if (id) return check(await sb.from("ai_providers").update(data).eq("id", id).select("id, slug").single()) as { id: string; slug: string };
  return check(await sb.from("ai_providers").insert({ ...data, slug: data.slug ?? slugify(data.name) }).select("id, slug").single()) as { id: string; slug: string };
}

export async function upsertModel(sb: SupabaseClient, input: z.input<typeof ModelInput>, id?: string) {
  const data = ModelInput.parse(input);
  if (id) return check(await sb.from("ai_models").update(data).eq("id", id).select("id, slug").single()) as { id: string; slug: string };
  const slug = data.slug ?? slugify(`${data.name}${data.version ? `-${data.version}` : ""}`);
  return check(await sb.from("ai_models").insert({ ...data, slug }).select("id, slug").single()) as { id: string; slug: string };
}

export async function upsertCategory(sb: SupabaseClient, input: z.input<typeof CategoryInput>, id?: string) {
  const data = CategoryInput.parse(input);
  if (id) return check(await sb.from("categories").update(data).eq("id", id).select("id, slug").single()) as { id: string; slug: string };
  return check(await sb.from("categories").insert({ ...data, slug: data.slug ?? slugify(data.name) }).select("id, slug").single()) as { id: string; slug: string };
}

// ---------------------------------------------------------------------------
// Configurações (somente MASTER; valores JSON, nunca scripts)
// ---------------------------------------------------------------------------
export const SETTINGS_SCHEMA: Record<string, z.ZodTypeAny> = {
  "site.name": z.string().min(1).max(60),
  "site.tagline": z.string().min(1).max(120),
  "site.description": z.string().min(1).max(300),
  "site.logo_url": z.string().url().regex(/^https:\/\//).nullable(),
  "site.og_image_url": z.string().url().regex(/^https:\/\//).nullable(),
  "site.contact_email": z.string().email().nullable(),
  "site.social_links": z.array(z.object({ platform: z.string().max(40), url: z.string().url().regex(/^https:\/\//), title: z.string().max(60).optional() })).max(12),
  "home.sections": z.object({ featured: z.boolean(), recent: z.boolean(), prompts: z.boolean(), ranking: z.boolean() }),
  "polls.default_duration_days": z.number().int().min(1).max(90),
  "admin.timezone": z.string().max(60),
  "pages.methodology_extra": z.string().max(20000),
  "pages.privacy_extra": z.string().max(20000),
  "pages.terms_extra": z.string().max(20000),
  "pages.about": z.string().max(20000),
};

export async function setSetting(sb: SupabaseClient, key: string, value: unknown) {
  const schema = SETTINGS_SCHEMA[key];
  if (!schema) throw new AdminError(`Configuração desconhecida: ${key}`);
  const parsed = schema.parse(value);
  check(await sb.from("platform_settings").upsert({ key, value: parsed, is_public: true }).select("key").single());
}

// ---------------------------------------------------------------------------
// Importação estruturada (fluxo do Codex: "Novo experimento: ... Cadastre na plataforma.")
// ---------------------------------------------------------------------------
export const ImportSchema = z.object({
  experiment: ExperimentInput.extend({ category_slug: z.string().optional() }),
  participants: z.array(ParticipantInput.extend({
    provider: z.object({ name: z.string(), slug: slugSchema.optional(), website: optUrl }).optional(),
    model: z.object({ name: z.string(), version: z.string().nullable().optional(), family: z.string().nullable().optional(), platform: z.string().nullable().optional(), slug: slugSchema.optional() }).optional(),
    materials: z.array(MaterialInput.omit({ participant_id: true })).optional(),
  })).default([]),
  materials: z.array(MaterialInput.omit({ participant_id: true })).default([]),
  prompt: z.object({
    title: z.string(),
    slug: slugSchema.optional(),
    description: z.string().nullable().optional(),
    content: z.string().nullable().optional(),
    content_file: z.string().optional(),
    format: z.enum(["text", "markdown", "json"]).optional(),
  }).optional(),
  poll: z.object({ create: z.boolean().default(true), rules: z.string().nullable().optional() }).optional(),
});
export type ImportData = z.input<typeof ImportSchema>;

export interface ImportReport {
  experiment: { id: string; code: string; slug: string; created: boolean };
  created: string[];
  skipped: string[];
  pending: string[];
}

/**
 * Importa um experimento de forma idempotente (por slug). Sempre cria/atualiza como RASCUNHO.
 * Nunca toca em votos ou resultados. Nunca abre votação. Prompts só são criados com conteúdo integral fornecido.
 */
export async function importExperiment(sb: SupabaseClient, raw: ImportData, { updateDraft = false } = {}): Promise<ImportReport> {
  const input = ImportSchema.parse(raw);
  const report: ImportReport = { experiment: { id: "", code: "", slug: "", created: false }, created: [], skipped: [], pending: [] };
  const { category_slug, ...exp } = input.experiment;
  const slug = exp.slug ?? slugify(exp.title);

  let categoryId = exp.category_id ?? null;
  if (category_slug) {
    const { data: cat } = await sb.from("categories").select("id").eq("slug", category_slug).maybeSingle();
    if (!cat) throw new AdminError(`Categoria não encontrada: ${category_slug}`);
    categoryId = cat.id;
  }

  const { data: existing } = await sb.from("experiments").select("id, code, slug, status").eq("slug", slug).maybeSingle();
  if (existing) {
    report.experiment = { id: existing.id, code: existing.code, slug: existing.slug, created: false };
    if (updateDraft) {
      if (existing.status !== "draft") throw new AdminError("A atualização por arquivo exige um experimento em rascunho.");
      const patch = ExperimentInput.partial().parse({ ...exp, ...(category_slug ? { category_id: categoryId } : {}) });
      check(await sb.from("experiments").update(patch).eq("id", existing.id).eq("status", "draft").select("id").single());
      report.created.push(`Experimento ${existing.code} atualizado em rascunho.`);
    } else {
      report.skipped.push(`Experimento ${existing.code} já existe (${existing.status}); dados básicos não foram sobrescritos.`);
    }
  } else {
    const created = await createExperiment(sb, { ...exp, slug, category_id: categoryId });
    report.experiment = { ...created, created: true };
    report.created.push(`Experimento ${created.code} (rascunho)`);
  }
  const experimentId = report.experiment.id;
  const linkedModels = new Set<string>();

  const { data: currentParts } = await sb.from("experiment_participants").select("id, model_name, model_version, project_name").eq("experiment_id", experimentId);
  for (const [i, p] of input.participants.entries()) {
    const { provider, model, materials, ...pdata } = p;
    let modelId = pdata.model_id ?? null;
    if (provider && model) {
      const provSlug = provider.slug ?? slugify(provider.name);
      let { data: prov } = await sb.from("ai_providers").select("id").eq("slug", provSlug).maybeSingle();
      if (!prov) {
        prov = await upsertProvider(sb, { name: provider.name, slug: provSlug, website: provider.website ?? null });
        report.created.push(`Empresa ${provider.name}`);
      }
      const modelSlug = model.slug ?? slugify(`${model.name}${model.version ? `-${model.version}` : ""}`);
      let { data: m } = await sb.from("ai_models").select("id").eq("slug", modelSlug).maybeSingle();
      if (!m) {
        m = await upsertModel(sb, { provider_id: prov!.id, name: model.name, version: model.version ?? null, family: model.family ?? null, platform: model.platform ?? null, slug: modelSlug, info_source: "organizer" });
        report.created.push(`Modelo ${model.name}${model.version ? ` ${model.version}` : ""}`);
      }
      modelId = m!.id;
    }
    const dup = (currentParts ?? []).find((c) => c.model_name === pdata.model_name && (c.project_name ?? null) === (pdata.project_name ?? null));
    let participantId: string;
    if (dup) {
      participantId = dup.id;
      if (updateDraft) {
        await updateParticipant(sb, participantId, { ...pdata, ...(modelId ? { model_id: modelId } : {}) });
        report.created.push(`Participante ${pdata.model_name} atualizado.`);
      } else {
        report.skipped.push(`Participante ${pdata.model_name} já cadastrado.`);
      }
    } else {
      participantId = (await addParticipant(sb, experimentId, { ...pdata, model_id: modelId, sort_order: pdata.sort_order ?? i + 1 })).id;
      report.created.push(`Participante ${pdata.model_name}${pdata.project_name ? ` — ${pdata.project_name}` : ""}`);
    }
    if (modelId) linkedModels.add(modelId);
    for (const mat of materials ?? []) {
      const { data: same } = await sb.from("experiment_materials").select("id").eq("experiment_id", experimentId).eq("participant_id", participantId).eq("url", mat.url ?? "").maybeSingle();
      if (same) { report.skipped.push(`Material ${mat.title} já existe.`); continue; }
      await addMaterial(sb, experimentId, { ...mat, participant_id: participantId, status: mat.status ?? "draft" });
      report.created.push(`Material ${mat.title} (${pdata.model_name})`);
    }
    if (!pdata.play_url && !(materials ?? []).length) report.pending.push(`Participante ${pdata.model_name}: sem link para testar nem materiais.`);
  }

  for (const mat of input.materials) {
    const { data: same } = await sb.from("experiment_materials").select("id").eq("experiment_id", experimentId).is("participant_id", null).eq("url", mat.url ?? "").maybeSingle();
    if (same) { report.skipped.push(`Material ${mat.title} já existe.`); continue; }
    await addMaterial(sb, experimentId, { ...mat, status: mat.status ?? "draft" });
    report.created.push(`Material ${mat.title}`);
  }

  if (input.prompt) {
    if (!input.prompt.content) {
      report.pending.push("Prompt original: conteúdo integral ainda não fornecido. Nada foi inventado ou reconstruído.");
    } else {
      const pslug = input.prompt.slug ?? slugify(input.prompt.title);
      const { data: existingPrompt, error: promptError } = await sb.from("prompts").select("id, code").eq("slug", pslug).maybeSingle();
      if (promptError) throw new AdminError(promptError.message);
      if (existingPrompt && !updateDraft) {
        report.skipped.push(`Prompt ${pslug} já existe; para alterar o conteúdo crie uma nova versão explicitamente.`);
      } else {
        const versionInput = { content: input.prompt.content, format: input.prompt.format, source_filename: input.prompt.content_file };
        let prompt = existingPrompt;
        let version: { id: string; version: number; sha256: string } | null;
        if (prompt) {
          const { data: firstVersion, error } = await sb.from("prompt_versions").select("id, version, sha256, content")
            .eq("prompt_id", prompt.id).eq("version", 1).maybeSingle();
          if (error) throw new AdminError(error.message);
          if (firstVersion && firstVersion.content !== input.prompt.content) {
            throw new AdminError("A primeira versão cadastrada do prompt diverge do arquivo original.");
          }
          version = firstVersion ?? await addPromptVersion(sb, prompt.id, versionInput);
        } else {
          const created = await createPrompt(sb, { ...versionInput, title: input.prompt.title, slug: pslug, description: input.prompt.description ?? null, category_id: categoryId });
          prompt = created;
          version = created.version;
        }
        if (!version) throw new AdminError("Não foi possível confirmar a versão original do prompt.");
        if (linkedModels.size) {
          check(await sb.from("prompt_models").upsert(
            [...linkedModels].map((model_id) => ({ prompt_id: prompt.id, model_id })),
            { onConflict: "prompt_id,model_id", ignoreDuplicates: true },
          ));
        }
        await linkPromptVersion(sb, experimentId, version.id, "original");
        report.created.push(`Prompt ${prompt.code} v${version.version} (SHA-256 ${version.sha256.slice(0, 12)}…) vinculado ao experimento`);
      }
    }
  }

  if (input.poll?.create) {
    const { data: poll } = await sb.from("polls").select("id, status").eq("experiment_id", experimentId).maybeSingle();
    if (poll?.status === "draft" && updateDraft && input.poll.rules !== undefined) {
      check(await sb.from("polls").update({ rules: input.poll.rules }).eq("id", poll.id).eq("status", "draft").select("id").single());
      report.created.push("Orientação da votação atualizada em rascunho.");
    } else if (poll) report.skipped.push("Votação já existe.");
    else {
      await createPoll(sb, experimentId, { rules: input.poll.rules ?? null });
      report.created.push("Votação em rascunho (não aberta)");
    }
    report.pending.push("Abertura da votação: requer autorização explícita do proprietário.");
  }
  if (!input.experiment.cover_url) report.pending.push("Capa: sem imagem real; a página usa composição tipográfica neutra.");
  return report;
}

// ---------------------------------------------------------------------------
// Exportação (backup lógico). Nunca exporta votos individuais nem dados pessoais.
// ---------------------------------------------------------------------------
export async function exportAll(sb: SupabaseClient) {
  const [experiments, participants, materials, prompts, versions, links, polls, options, providers, models, categories, settings] = await Promise.all([
    sb.from("experiments").select("*").order("code"),
    sb.from("experiment_participants").select("*").order("sort_order"),
    sb.from("experiment_materials").select("*"),
    sb.from("prompts").select("*").order("code"),
    sb.from("prompt_versions").select("*").order("version"),
    sb.from("experiment_prompts").select("*"),
    sb.from("polls").select("*"),
    sb.from("poll_options").select("*"),
    sb.from("ai_providers").select("*"),
    sb.from("ai_models").select("*"),
    sb.from("categories").select("*"),
    sb.from("platform_settings").select("key, value, is_public, description"),
  ]);
  const pollRows = check(polls) as { id: string }[];
  const results: Record<string, unknown> = {};
  for (const p of pollRows) {
    const { data } = await sb.rpc("get_poll_results", { p_poll_id: p.id });
    results[p.id] = data;
  }
  return {
    exported_at: new Date().toISOString(),
    format_version: 1,
    experiments: check(experiments), participants: check(participants), materials: check(materials),
    prompts: check(prompts), prompt_versions: check(versions), experiment_prompts: check(links),
    polls: pollRows, poll_options: check(options), poll_results: results,
    ai_providers: check(providers), ai_models: check(models), categories: check(categories), platform_settings: check(settings),
  };
}
