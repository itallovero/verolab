import "server-only";
import { cache } from "react";
import { getPublicClient } from "@/lib/supabase/server";
import { sanitizeSearch } from "@/lib/data/experiments";
import type { Category, Prompt, PromptVersion } from "@/lib/types";

export const PROMPT_PAGE_SIZE = 18;

export interface PromptCardData extends Omit<Prompt, "category"> {
  category: Pick<Category, "id" | "slug" | "name"> | null;
  current: Pick<PromptVersion, "id" | "version" | "format" | "sha256" | "created_at"> & { length: number } | null;
}

export async function listPrompts(opts: { q?: string; category?: string; page?: number; limit?: number } = {}) {
  const sb = getPublicClient();
  if (!sb) return { items: [] as PromptCardData[], total: 0 };
  const page = Math.max(1, opts.page ?? 1);
  const limit = opts.limit ?? PROMPT_PAGE_SIZE;
  let b = sb.from("prompts").select("*, category:categories(id, slug, name)", { count: "exact" }).eq("status", "published");
  const q = sanitizeSearch(opts.q);
  if (q) b = b.or(`title.ilike.%${q}%,description.ilike.%${q}%,code.ilike.%${q}%`);
  if (opts.category) {
    const { data: cat } = await sb.from("categories").select("id").eq("slug", opts.category).maybeSingle();
    if (!cat) return { items: [], total: 0 };
    b = b.eq("category_id", cat.id);
  }
  const { data, count, error } = await b.order("published_at", { ascending: false }).range((page - 1) * limit, page * limit - 1);
  if (error) throw new Error(`Falha ao carregar prompts: ${error.message}`);
  const prompts = (data ?? []) as unknown as PromptCardData[];
  const versionIds = prompts.map((p) => p.current_version_id).filter(Boolean) as string[];
  const { data: versions } = versionIds.length
    ? await sb.from("prompt_versions").select("id, version, format, sha256, created_at, content").in("id", versionIds)
    : { data: [] };
  return {
    items: prompts.map((p) => {
      const v = (versions ?? []).find((x) => x.id === p.current_version_id);
      return { ...p, current: v ? { id: v.id, version: v.version, format: v.format, sha256: v.sha256, created_at: v.created_at, length: (v.content as string).length } : null };
    }),
    total: count ?? 0,
  };
}

export interface PromptDetail {
  prompt: Prompt & { category: Category | null };
  versions: PromptVersion[];
  models: { slug: string; name: string; version: string | null }[];
  experiments: { code: string; slug: string; title: string; version: number }[];
}

export const getPromptBySlug = cache(async (slug: string): Promise<PromptDetail | null> => {
  const sb = getPublicClient();
  if (!sb) return null;
  const { data: prompt } = await sb.from("prompts").select("*, category:categories(*)").eq("slug", slug).eq("status", "published").maybeSingle();
  if (!prompt) return null;
  const [versions, models, links] = await Promise.all([
    sb.from("prompt_versions").select("*").eq("prompt_id", prompt.id).order("version", { ascending: false }),
    sb.from("prompt_models").select("model:ai_models(slug, name, version)").eq("prompt_id", prompt.id),
    sb.from("experiment_prompts").select("version:prompt_versions!inner(version, prompt_id), experiment:experiments!inner(code, slug, title, status)")
      .eq("version.prompt_id", prompt.id).eq("experiment.status", "published"),
  ]);
  return {
    prompt: prompt as PromptDetail["prompt"],
    versions: (versions.data ?? []) as PromptVersion[],
    models: ((models.data ?? []) as unknown as { model: PromptDetail["models"][number] | null }[]).map((m) => m.model).filter(Boolean) as PromptDetail["models"],
    experiments: ((links.data ?? []) as unknown as { version: { version: number }; experiment: { code: string; slug: string; title: string } }[])
      .map((l) => ({ ...l.experiment, version: l.version.version })),
  };
});

export async function listPromptCategories(): Promise<Category[]> {
  const sb = getPublicClient();
  if (!sb) return [];
  const [{ data: cats }, { data: used }] = await Promise.all([
    sb.from("categories").select("*").eq("status", "active").order("sort_order"),
    sb.from("prompts").select("category_id").eq("status", "published"),
  ]);
  const usedIds = new Set((used ?? []).map((u) => u.category_id));
  return ((cats ?? []) as Category[]).filter((c) => usedIds.has(c.id));
}

export async function listAllPromptSlugs(): Promise<{ slug: string; updated_at: string }[]> {
  const sb = getPublicClient();
  if (!sb) return [];
  const { data } = await sb.from("prompts").select("slug, updated_at").eq("status", "published");
  return data ?? [];
}
