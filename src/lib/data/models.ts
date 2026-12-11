import "server-only";
import { cache } from "react";
import { getPublicClient } from "@/lib/supabase/server";
import type { AiModel, ModelHistoryRow, Provider, RankingRow } from "@/lib/types";

export type ModelWithProvider = AiModel & { provider: Provider | null };

export async function listModels(): Promise<ModelWithProvider[]> {
  const sb = getPublicClient();
  if (!sb) return [];
  const { data, error } = await sb.from("ai_models").select("*, provider:ai_providers(*)").eq("status", "active").order("name");
  if (error) throw new Error(`Falha ao carregar modelos: ${error.message}`);
  return (data ?? []) as ModelWithProvider[];
}

export const getModelBySlug = cache(async (slug: string) => {
  const sb = getPublicClient();
  if (!sb) return null;
  const { data: model } = await sb.from("ai_models").select("*, provider:ai_providers(*)").eq("slug", slug).eq("status", "active").maybeSingle();
  if (!model) return null;
  const [history, ranking, participations] = await Promise.all([
    sb.rpc("get_model_history", { p_model_id: model.id }),
    sb.rpc("get_ranking", { p_category_slug: null }),
    sb.from("experiment_participants")
      .select("id, project_name, dev_time_value, dev_time_unit, dev_time_approximate, experiment:experiments!inner(code, slug, title, status, kind)")
      .eq("model_id", model.id).eq("experiment.status", "published"),
  ]);
  return {
    model: model as ModelWithProvider,
    history: (history.data ?? []) as ModelHistoryRow[],
    stats: ((ranking.data ?? []) as RankingRow[]).find((r) => r.model_id === model.id) ?? null,
    participations: (participations.data ?? []) as unknown as {
      id: string; project_name: string | null; dev_time_value: number | null; dev_time_unit: string | null; dev_time_approximate: boolean;
      experiment: { code: string; slug: string; title: string; kind: string };
    }[],
  };
});

export async function getRanking(category?: string): Promise<RankingRow[]> {
  const sb = getPublicClient();
  if (!sb) return [];
  const { data, error } = await sb.rpc("get_ranking", { p_category_slug: category || null });
  if (error) throw new Error(`Falha ao calcular ranking: ${error.message}`);
  return (data ?? []) as RankingRow[];
}

export async function listAllModelSlugs(): Promise<{ slug: string; updated_at: string }[]> {
  const sb = getPublicClient();
  if (!sb) return [];
  const { data } = await sb.from("ai_models").select("slug, updated_at").eq("status", "active");
  return data ?? [];
}
