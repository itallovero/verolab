import "server-only";
import { getCurrentUser } from "@/lib/auth";
import { EXPERIMENT_REVIEW_CRITERIA, type ExperimentReviewScores, type ExperimentReviewSummary } from "@/lib/experiment-reviews";
import { getPublicClient } from "@/lib/supabase/server";

export async function getExperimentReview(experimentId: string) {
  const sb = getPublicClient();
  if (!sb) return null;
  const { data, error } = await sb.rpc("get_experiment_review_summary", { p_experiment_id: experimentId }).maybeSingle();
  if (error) throw new Error(`Falha ao carregar avaliações: ${error.message}`);
  if (!data) return null;

  const summary = data as ExperimentReviewSummary;
  const session = await getCurrentUser();
  if (!session) return { summary, loggedIn: false, existing: null };
  const own = await session.sb.from("experiment_community_reviews")
    .select(EXPERIMENT_REVIEW_CRITERIA.map(({ key }) => key).join(","))
    .eq("experiment_id", experimentId).eq("user_id", session.user.id).maybeSingle();
  if (own.error) throw new Error(`Falha ao carregar sua avaliação: ${own.error.message}`);
  return { summary, loggedIn: true, existing: own.data as ExperimentReviewScores | null };
}
