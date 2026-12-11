/** Aceita apenas caminhos internos para evitar redirecionamento aberto. */
export function safeNext(next: string | null | undefined, fallback = "/conta"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next.slice(0, 300);
}

export function isInAppBrowser(ua: string | null | undefined): boolean {
  return /Instagram|FBAN|FBAV|FB_IAB|Line\/|TikTok|musical_ly|BytedanceWebview|Twitter/i.test(ua ?? "");
}
