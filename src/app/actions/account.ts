"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";

export async function requestDeletionAction(_prev: unknown, form: FormData): Promise<{ ok: boolean; message: string }> {
  const session = await getCurrentUser();
  if (!session) return { ok: false, message: "Entre na sua conta." };
  const note = z.string().max(1000).optional().parse(form.get("note")?.toString() || undefined);
  const { error } = await session.sb.rpc("request_data_deletion", { p_note: note ?? null });
  if (error) return { ok: false, message: "Não foi possível registrar a solicitação." };
  revalidatePath("/conta");
  return { ok: true, message: "Solicitação registrada. Ela será processada pela equipe." };
}

export async function updateDisplayNameAction(_prev: unknown, form: FormData): Promise<{ ok: boolean; message: string }> {
  const session = await getCurrentUser();
  if (!session) return { ok: false, message: "Entre na sua conta." };
  const parsed = z.string().trim().max(80).safeParse(form.get("display_name")?.toString() ?? "");
  if (!parsed.success) return { ok: false, message: "Nome inválido (máximo de 80 caracteres)." };
  const { error } = await session.sb.from("profiles").update({ display_name: parsed.data || null }).eq("id", session.user.id);
  if (error) return { ok: false, message: "Não foi possível salvar." };
  revalidatePath("/conta");
  return { ok: true, message: "Nome atualizado." };
}
