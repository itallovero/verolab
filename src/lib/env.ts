// Variáveis públicas (seguras para o navegador). Nunca coloque chaves secretas com prefixo NEXT_PUBLIC_.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

if (SUPABASE_PUBLISHABLE_KEY.startsWith("sb_secret_")) {
  // Proteção contra configuração acidental de chave secreta no frontend.
  throw new Error("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY contém uma chave secreta. Use a chave publicável.");
}

export const ADMIN_TIMEZONE = "America/Recife";
