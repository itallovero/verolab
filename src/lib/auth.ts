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

/** O banco verifica o e-mail confirmado e o papel MASTER da sessão. */
export const getAdminPanelSession = cache(async () => {
  const session = await getCurrentUser();
  if (!session) return null;
  const { data } = await session.sb.rpc("has_admin_panel_access");
  return data === true ? { ...session, role: "master" as const } : null;
});

export const requireStaff = cache(async (): Promise<{ user: User; sb: SupabaseClient; role: AdminRole }> => {
  if (!(await getCurrentUser())) redirect("/entrar?next=/admin");
  const session = await getAdminPanelSession();
  if (!session) redirect("/sem-acesso");
  return session;
});

export function canEditContent(role: AdminRole) {
  return ["master", "admin", "editor", "automation"].includes(role);
}
