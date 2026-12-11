import { NextResponse, type NextRequest } from "next/server";
import { exportAll } from "@/lib/admin/service";
import { createSessionClient } from "@/lib/supabase/server";

function csvCell(v: unknown): string {
  const s = v == null ? "" : Array.isArray(v) ? v.join("; ") : String(v);
  // Neutraliza fórmulas (CSV injection) e escapa aspas
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET(_req: NextRequest, ctx: RouteContext<"/admin/exportar/[formato]">) {
  const { formato } = await ctx.params;
  const sb = await createSessionClient();
  if (!sb) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const { data: user } = await sb.auth.getUser();
  const { data: role } = await sb.rpc("current_admin_role");
  if (!user.user || !role) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const data = await exportAll(sb);
  const stamp = new Date().toISOString().slice(0, 10);
  const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

  if (formato === "json") {
    return new NextResponse(JSON.stringify(data, null, 2), { headers: { ...headers, "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="verolab-backup-${stamp}.json"` } });
  }
  if (formato === "csv") {
    const exps = data.experiments as Record<string, unknown>[];
    const parts = data.participants as Record<string, unknown>[];
    const cols = ["experiment_code", "experiment_title", "status", "stage", "model_name", "model_version", "company", "project_name", "dev_time_value", "dev_time_unit", "play_url", "repo_url", "commit_sha"];
    const rows = parts.map((p) => {
      const e = exps.find((x) => x.id === p.experiment_id) ?? {};
      return [e.code, e.title, e.status, e.stage, p.model_name, p.model_version, p.company, p.project_name, p.dev_time_value, p.dev_time_unit, p.play_url, p.repo_url, p.commit_sha].map(csvCell).join(",");
    });
    return new NextResponse("﻿" + [cols.join(","), ...rows].join("\n"), { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="verolab-participantes-${stamp}.csv"` } });
  }
  if (formato === "md") {
    const exps = data.experiments as Record<string, string>[];
    const parts = data.participants as Record<string, string>[];
    const md = [`# VERO LAB — relatório (${stamp})`, ""];
    for (const e of exps) {
      md.push(`## ${e.code} · ${e.title}`, "", `- Status: ${e.status} · Etapa: ${e.stage}`, `- URL: /experimentos/${e.slug}`, "");
      for (const p of parts.filter((x) => x.experiment_id === e.id)) md.push(`- **${p.model_name}${p.model_version ? ` ${p.model_version}` : ""}** — ${p.project_name ?? "—"} ${p.play_url ? `(${p.play_url})` : ""}`);
      const poll = (data.polls as Record<string, string>[]).find((x) => x.experiment_id === e.id);
      const res = poll ? (data.poll_results as Record<string, { visible?: boolean; total_valid?: number; state?: string } | null>)[poll.id] : null;
      if (res) md.push("", `Votação: ${res.state}${res.visible ? ` · ${res.total_valid} votos válidos` : ""}`);
      md.push("");
    }
    return new NextResponse(md.join("\n"), { headers: { ...headers, "Content-Type": "text/markdown; charset=utf-8", "Content-Disposition": `attachment; filename="verolab-relatorio-${stamp}.md"` } });
  }
  return NextResponse.json({ error: "formato_invalido" }, { status: 400 });
}
