"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createSessionClient } from "@/lib/supabase/server";

const Input = z.object({ pollId: z.uuid(), participantId: z.uuid(), slug: z.string().max(120) });

const MESSAGES: Record<string, string> = {
  auth_required: "Entre na sua conta para votar.",
  account_blocked: "Esta conta não pode votar.",
  profile_missing: "Seu perfil ainda não está pronto. Saia e entre novamente.",
  poll_not_found: "Votação não encontrada.",
  poll_cancelled: "Esta votação foi cancelada.",
  poll_not_open_yet: "A votação ainda não foi aberta.",
  poll_closed: "A votação já foi encerrada.",
  invalid_option: "Opção inválida para esta votação.",
  already_voted: "Você já votou neste experimento. O voto não pode ser alterado.",
};

export type VoteResult = { ok: true; votedAt: string; participantId: string } | { ok: false; error: string; code?: string };

/** Registra o voto. Todas as regras são aplicadas pela função cast_vote no banco. */
export async function castVoteAction(input: z.input<typeof Input>): Promise<VoteResult> {
  const parsed = Input.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Dados inválidos." };
  const sb = await createSessionClient();
  if (!sb) return { ok: false, error: "O banco de dados ainda não está configurado." };
  const { data: userData } = await sb.auth.getUser();
  if (!userData.user) return { ok: false, error: MESSAGES.auth_required, code: "auth_required" };

  const { data, error } = await sb.rpc("cast_vote", { p_poll_id: parsed.data.pollId, p_participant_id: parsed.data.participantId });
  if (error) {
    const code = Object.keys(MESSAGES).find((k) => error.message.includes(k));
    return { ok: false, error: code ? MESSAGES[code] : "Não foi possível registrar o voto. Tente novamente.", code };
  }
  revalidatePath(`/experimentos/${parsed.data.slug}`);
  return { ok: true, votedAt: data.created_at, participantId: data.participant_id };
}
