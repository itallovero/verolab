import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getPublicClient } from "@/lib/supabase/server";
import type {
  Category, ChangelogEntry, Experiment, Material, Participant, Poll, PollResults, Prompt, PromptVersion,
} from "@/lib/types";

export const PAGE_SIZE = 12;

const EXPERIMENT_CARD_FIELDS =
  "id, code, slug, name, title, summary, kind, status, stage, experiment_date, cover_url, cover_alt, is_featured, published_at, created_at, updated_at, category_id, requires_desktop, category:categories(id, slug, name)";

export interface ExperimentCardData extends Pick<Experiment,
  "id" | "code" | "slug" | "name" | "title" | "summary" | "kind" | "status" | "stage" | "experiment_date" |
  "cover_url" | "cover_alt" | "is_featured" | "published_at" | "created_at" | "updated_at" | "category_id" | "requires_desktop"> {
  category: Pick<Category, "id" | "slug" | "name"> | null;
  participants: { id: string; model_name: string; company: string | null }[];
  poll: Pick<Poll, "id" | "status" | "opens_at" | "closes_at"> | null;
}

/** Remove caracteres que alteram a sintaxe do filtro PostgREST. */
export function sanitizeSearch(q: string | undefined | null): string {
  return (q ?? "").replace(/[%,()*\\:."']/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}

async function attachCardExtras(rows: Omit<ExperimentCardData, "participants" | "poll">[]): Promise<ExperimentCardData[]> {
  const sb = getPublicClient();
  if (!sb || rows.length === 0) return rows.map((r) => ({ ...r, participants: [], poll: null }));
  const ids = rows.map((r) => r.id);
  const [{ data: parts }, { data: polls }] = await Promise.all([
    sb.from("experiment_participants").select("id, experiment_id, model_name, company, sort_order").in("experiment_id", ids).order("sort_order"),
    sb.from("polls").select("id, experiment_id, status, opens_at, closes_at").in("experiment_id", ids),
  ]);
  return rows.map((r) => ({
    ...r,
    participants: (parts ?? []).filter((p) => p.experiment_id === r.id),
    poll: (polls ?? []).find((p) => p.experiment_id === r.id) ?? null,
  }));
}

export interface ExperimentQuery {
  q?: string;
  category?: string;
  model?: string;
  stage?: string;
  sort?: "recent" | "oldest";
  page?: number;
}

export async function listExperiments(query: ExperimentQuery = {}): Promise<{ items: ExperimentCardData[]; total: number }> {
  const sb = getPublicClient();
  if (!sb) return { items: [], total: 0 };
  const page = Math.max(1, query.page ?? 1);

  let builder = sb
    .from("experiments")
    .select(EXPERIMENT_CARD_FIELDS, { count: "exact" })
    .eq("status", "published");

  const q = sanitizeSearch(query.q);
  if (q) builder = builder.or(`title.ilike.%${q}%,name.ilike.%${q}%,summary.ilike.%${q}%,code.ilike.%${q}%`);

  if (query.category) {
    const { data: cat } = await sb.from("categories").select("id").eq("slug", query.category).maybeSingle();
    if (!cat) return { items: [], total: 0 };
    builder = builder.eq("category_id", cat.id);
  }
  if (query.model) {
    const { data: model } = await sb.from("ai_models").select("id").eq("slug", query.model).maybeSingle();
    if (!model) return { items: [], total: 0 };
    const { data: ps } = await sb.from("experiment_participants").select("experiment_id").eq("model_id", model.id);
    const ids = [...new Set((ps ?? []).map((p) => p.experiment_id as string))];
    if (ids.length === 0) return { items: [], total: 0 };
    builder = builder.in("id", ids);
  }
  if (query.stage && ["planned", "in_progress", "completed", "cancelled"].includes(query.stage)) {
    builder = builder.eq("stage", query.stage);
  }

  const ascending = query.sort === "oldest";
  const { data, count, error } = await builder
    .order("published_at", { ascending, nullsFirst: false })
    .order("code", { ascending })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (error) throw new Error(`Falha ao carregar experimentos: ${error.message}`);
  const items = await attachCardExtras((data ?? []) as unknown as Omit<ExperimentCardData, "participants" | "poll">[]);
  return { items, total: count ?? 0 };
}

export async function getFeaturedExperiment(): Promise<ExperimentCardData | null> {
  const sb = getPublicClient();
  if (!sb) return null;
  const { data: featured } = await sb.from("experiments").select(EXPERIMENT_CARD_FIELDS)
    .eq("status", "published").eq("is_featured", true).limit(1);
  let row = featured?.[0];
  if (!row) {
    const { data: latest } = await sb.from("experiments").select(EXPERIMENT_CARD_FIELDS)
      .eq("status", "published").order("published_at", { ascending: false }).limit(1);
    row = latest?.[0];
  }
  if (!row) return null;
  const [item] = await attachCardExtras([row as unknown as Omit<ExperimentCardData, "participants" | "poll">]);
  return item;
}

export interface LinkedPrompt {
  role: string;
  version: PromptVersion;
  prompt: Pick<Prompt, "id" | "code" | "slug" | "title" | "description">;
  totalVersions: number;
}

export interface ExperimentDetail {
  experiment: Experiment;
  participants: Participant[];
  materials: Material[];
  prompts: LinkedPrompt[];
  poll: (Poll & { option_ids: string[] }) | null;
  changelog: ChangelogEntry[];
  related: ExperimentCardData[];
}

/**
 * Carrega um experimento publicado. Com `previewClient` (sessão de um administrador), também
 * carrega rascunhos para pré-visualização — o RLS garante que só a equipe enxerga.
 */
export const getExperimentBySlug = cache(async (slug: string, previewClient?: SupabaseClient | null): Promise<ExperimentDetail | null> => {
  const sb = previewClient ?? getPublicClient();
  if (!sb) return null;
  let expQuery = sb
    .from("experiments")
    .select("*, category:categories(id, slug, name, description, sort_order, status)")
    .eq("slug", slug);
  if (!previewClient) expQuery = expQuery.eq("status", "published");
  const { data: exp, error } = await expQuery.maybeSingle();
  if (error) throw new Error(`Falha ao carregar experimento: ${error.message}`);
  if (!exp) return null;
  const experiment = exp as unknown as Experiment;

  const [parts, mats, links, poll, changelog] = await Promise.all([
    sb.from("experiment_participants")
      .select("*, model:ai_models(id, slug, name, version, family, platform, info_source, status, provider:ai_providers(id, slug, name, website))")
      .eq("experiment_id", experiment.id).order("sort_order"),
    sb.from("experiment_materials").select("*").eq("experiment_id", experiment.id).in("status", previewClient ? ["published", "draft"] : ["published"]).order("sort_order"),
    sb.from("experiment_prompts")
      .select("role, version:prompt_versions(id, prompt_id, version, content, format, sha256, change_note, source_filename, created_at, prompt:prompts!prompt_versions_prompt_id_fkey(id, code, slug, title, description, status))")
      .eq("experiment_id", experiment.id),
    (previewClient
      ? sb.from("polls").select("*, poll_options(participant_id)").eq("experiment_id", experiment.id)
      : sb.from("polls").select("*, poll_options(participant_id)").eq("experiment_id", experiment.id).neq("status", "draft")).maybeSingle(),
    sb.from("experiment_changelog").select("id, experiment_id, summary, fields, created_at").eq("experiment_id", experiment.id).order("created_at", { ascending: false }),
  ]);

  const prompts: LinkedPrompt[] = [];
  for (const link of (links.data ?? []) as unknown as { role: string; version: (PromptVersion & { prompt: Prompt | null }) | null }[]) {
    if (!link.version?.prompt || (link.version.prompt.status !== "published" && !previewClient)) continue;
    const { count } = await sb.from("prompt_versions").select("id", { count: "exact", head: true }).eq("prompt_id", link.version.prompt_id);
    const { prompt, ...version } = link.version;
    prompts.push({ role: link.role, version, prompt, totalVersions: count ?? 1 });
  }

  let related: ExperimentCardData[] = [];
  if (experiment.related_experiment_ids?.length) {
    const { data } = await sb.from("experiments").select(EXPERIMENT_CARD_FIELDS)
      .in("id", experiment.related_experiment_ids).eq("status", "published");
    related = await attachCardExtras((data ?? []) as unknown as Omit<ExperimentCardData, "participants" | "poll">[]);
  }

  const pollRow = poll.data as (Poll & { poll_options: { participant_id: string }[] }) | null;
  return {
    experiment,
    participants: (parts.data ?? []) as unknown as Participant[],
    materials: (mats.data ?? []) as Material[],
    prompts,
    poll: pollRow ? { ...pollRow, option_ids: pollRow.poll_options.map((o) => o.participant_id) } : null,
    changelog: (changelog.data ?? []) as ChangelogEntry[],
    related,
  };
});

export async function getPollResults(pollId: string): Promise<PollResults | null> {
  const sb = getPublicClient();
  if (!sb) return null;
  const { data, error } = await sb.rpc("get_poll_results", { p_poll_id: pollId });
  if (error) return null;
  return data as PollResults | null;
}

export async function listCategoriesWithContent(): Promise<Category[]> {
  const sb = getPublicClient();
  if (!sb) return [];
  const [{ data: cats }, { data: used }] = await Promise.all([
    sb.from("categories").select("*").eq("status", "active").order("sort_order"),
    sb.from("experiments").select("category_id").eq("status", "published"),
  ]);
  const usedIds = new Set((used ?? []).map((u) => u.category_id));
  return ((cats ?? []) as Category[]).filter((c) => usedIds.has(c.id));
}

export async function listAllPublishedSlugs(): Promise<{ slug: string; updated_at: string }[]> {
  const sb = getPublicClient();
  if (!sb) return [];
  const { data } = await sb.from("experiments").select("slug, updated_at").eq("status", "published");
  return data ?? [];
}
