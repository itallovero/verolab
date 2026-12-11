import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createSessionClient } from "@/lib/supabase/server";

export type AdminRole = "master" | "admin" | "editor" | "moderator" | "analyst" | "automation";

/** Usuário autenticado, verificado no servidor de Auth (getUser faz validação remota da sessão). */
export const getCurrentUser = cache(async (): Promise<{ user: User; sb: SupabaseClient } | null> => {
  const sb = await createSessionClient();
  if (!sb) return null;
  const { data, error } = await sb.auth.getUser();
  if (error || !data.user) return null;
  return { user: data.user, sb };
});

/**
 * Exige papel administrativo. O papel vem de public.admin_roles (via RPC current_admin_role),
 * nunca de metadados editáveis pelo usuário. Toda escrita é novamente validada por RLS no banco.
 */
export const requireStaff = cache(async (): Promise<{ user: User; sb: SupabaseClient; role: AdminRole }> => {
  const session = await getCurrentUser();
  if (!session) redirect("/entrar?next=/admin");
  const { data: role } = await session.sb.rpc("current_admin_role");
  if (!role) redirect("/sem-acesso");
  return { ...session, role: role as AdminRole };
});

export function canEditContent(role: AdminRole) {
  return ["master", "admin", "editor", "automation"].includes(role);
}
