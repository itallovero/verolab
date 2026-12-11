import { NextResponse, type NextRequest } from "next/server";
import { getPublicClient } from "@/lib/supabase/server";

// Download do conteúdo ORIGINAL (bytes idênticos ao armazenado). Formato .md apenas muda a extensão/tipo.
export async function GET(req: NextRequest, ctx: RouteContext<"/api/prompts/[slug]/download">) {
  const { slug } = await ctx.params;
  const version = Number.parseInt(req.nextUrl.searchParams.get("versao") ?? "", 10);
  const format = req.nextUrl.searchParams.get("formato") === "md" ? "md" : "txt";
  const sb = getPublicClient();
  if (!sb) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const { data: prompt } = await sb.from("prompts").select("id, code, slug, current_version_id").eq("slug", slug).eq("status", "published").maybeSingle();
  if (!prompt) return NextResponse.json({ error: "not_found" }, { status: 404 });
  let q = sb.from("prompt_versions").select("version, content, sha256").eq("prompt_id", prompt.id);
  q = Number.isFinite(version) ? q.eq("version", version) : q.eq("id", prompt.current_version_id);
  const { data: v } = await q.maybeSingle();
  if (!v) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const filename = `${prompt.code}-${prompt.slug}-v${v.version}.${format}`;
  return new NextResponse(v.content, {
    headers: {
      "Content-Type": `${format === "md" ? "text/markdown" : "text/plain"}; charset=utf-8`,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "X-Content-SHA256": v.sha256,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=300",
    },
  });
}
