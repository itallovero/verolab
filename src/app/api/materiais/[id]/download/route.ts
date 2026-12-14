import { NextResponse, type NextRequest } from "next/server";
import { getPublicClient } from "@/lib/supabase/server";

// Gera URL assinada de curta duração para arquivo de material publicado.
// A política de Storage só permite assinar arquivos de materiais publicados.
export async function GET(req: NextRequest, ctx: RouteContext<"/api/materiais/[id]/download">) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const sb = getPublicClient();
  if (!sb) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const { data: m } = await sb.from("experiment_materials").select("storage_path, url, type, mime_type").eq("id", id).eq("status", "published").maybeSingle();
  if (!m) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (m.url) return NextResponse.redirect(m.url);
  const playInline = req.nextUrl.searchParams.get("reproduzir") === "1" && m.type === "video" && m.mime_type === "video/mp4";
  const { data, error } = await sb.storage.from("materials").createSignedUrl(m.storage_path, 300, { download: !playInline });
  if (error || !data) return NextResponse.json({ error: "unavailable" }, { status: 404 });
  return NextResponse.redirect(data.signedUrl);
}
