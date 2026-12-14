"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { EXPERIMENT_REVIEW_CRITERIA } from "@/lib/experiment-reviews";

const Input = z.object({
  slug: z.string().max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  scores: z.array(z.coerce.number().int().min(1).max(5)).length(EXPERIMENT_REVIEW_CRITERIA.length),
});

type ReviewResult = { ok: true } | { ok: false; message: string } | null;

export async function submitExperimentReview(slug: string, _previous: ReviewResult, form: FormData): Promise<ReviewResult> {
  const input = Input.safeParse({ slug, scores: EXPERIMENT_REVIEW_CRITERIA.map(({ key }) => form.get(key)) });
  if (!input.success) return { ok: false, message: "Selecione uma nota de 1 a 5 para cada critério." };
  const session = await getCurrentUser();
  if (!session) return { ok: false, message: "Entre na sua conta para avaliar." };

  const scores = Object.fromEntries(EXPERIMENT_REVIEW_CRITERIA.map(({ key }, index) => [`p_${key}`, input.data.scores[index]]));
  const { error } = await session.sb.rpc("submit_experiment_review", { p_slug: input.data.slug, ...scores });
  if (error) {
    const message = error.message.includes("account_blocked")
      ? "Esta conta não pode avaliar."
      : error.message.includes("review_unavailable")
        ? "A avaliação está indisponível para este experimento."
        : "Não foi possível salvar sua avaliação. Tente novamente.";
    return { ok: false, message };
  }
  revalidatePath(`/experimentos/${input.data.slug}`);
  return { ok: true };
}
