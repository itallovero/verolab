/**
 * VERO LAB — CLI de administração assistida (Codex).
 *
 * Usa a MESMA camada de serviço do painel (src/lib/admin/service.ts), o MESMO banco e a MESMA
 * auditoria. Autentica com a conta dedicada de automação (papel "automation"), que NÃO pode
 * moderar votos, alterar permissões nem acessar dados pessoais. Nunca usa a chave secreta.
 *
 * Uso: npm run admin -- <comando> [args]
 *   validate <arquivo.json>                  Valida o arquivo de importação (offline, sem banco)
 *   whoami                                   Conta e papel autenticados
 *   import <arquivo.json> [--update-draft]   Importa o rascunho; a opção atualiza dados de um rascunho existente
 *   status <EXP-0001>                        Resumo e pendências do experimento
 *   check-links <EXP-0001>                   Verifica se os links do experimento respondem
 *   publish <EXP-0001>                       Publica (somente com autorização do proprietário)
 *   unpublish <EXP-0001>                     Volta para rascunho
 *   prompt:create <arquivo> --title "..." [--experiment EXP-0001] [--format text|markdown|json]
 *   prompt:version <slug-do-prompt> <arquivo> [--note "..."] [--format ...]
 *   prompt:publish <slug-do-prompt>
 *   export [arquivo.json]                    Backup lógico (sem votos individuais)
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve, dirname, basename } from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import * as svc from "../../src/lib/admin/service.ts";

function loadEnv() {
  for (const f of [".env.local", ".env"]) {
    const p = resolve(process.cwd(), f);
    if (!existsSync(p)) continue;
    for (const line of readFileSync(p, "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}

function arg(name: string, args: string[]): string | undefined {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
}

async function connect(): Promise<SupabaseClient> {
  loadEnv();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const email = process.env.VEROLAB_AUTOMATION_EMAIL;
  const password = process.env.VEROLAB_AUTOMATION_PASSWORD;
  if (!url || !key) throw new Error("Configure NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY em .env.local");
  if (key.startsWith("sb_secret_")) throw new Error("Use a chave publicável, nunca a secreta.");
  if (!email || !password) throw new Error("Configure VEROLAB_AUTOMATION_EMAIL e VEROLAB_AUTOMATION_PASSWORD em .env.local (conta de automação).");
  const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Falha ao autenticar a conta de automação: ${error.message}`);
  const { data: role } = await sb.rpc("current_admin_role");
  if (!role) throw new Error("A conta autenticada não possui papel administrativo. Peça ao MASTER para conceder o papel 'automation'.");
  return sb;
}

async function experimentByCode(sb: SupabaseClient, code: string) {
  const { data } = await sb.from("experiments").select("*").eq("code", code.toUpperCase()).maybeSingle();
  if (!data) throw new Error(`Experimento ${code} não encontrado.`);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- linha genérica do banco no CLI
  return data as Record<string, any>;
}

const site = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

async function main() {
  const [cmd, ...args] = process.argv.slice(2);
  if (!cmd || cmd === "help") {
    console.log(readFileSync(new URL(import.meta.url), "utf8").split("*/")[0]);
    return;
  }
  if (cmd === "validate") {
    const json = JSON.parse(readFileSync(resolve(args[0] ?? ""), "utf8"));
    const r = svc.ImportSchema.safeParse(json);
    if (!r.success) {
      r.error.issues.forEach((i) => console.error(`  ✗ ${i.path.join(".")}: ${i.message}`));
      process.exit(1);
    }
    console.log(`OK: ${basename(args[0])} é válido.`);
    return;
  }
  const sb = await connect();

  switch (cmd) {
    case "whoami": {
      const { data } = await sb.auth.getUser();
      const { data: role } = await sb.rpc("current_admin_role");
      console.log(`${data.user?.email} · papel: ${role}`);
      break;
    }
    case "import": {
      const file = resolve(args[0] ?? "");
      const json = JSON.parse(readFileSync(file, "utf8"));
      if (json.prompt?.content_file && !json.prompt.content) {
        const pf = resolve(dirname(file), json.prompt.content_file);
        if (existsSync(pf)) json.prompt.content = readFileSync(pf, "utf8");
      }
      const report = await svc.importExperiment(sb, json, { updateDraft: args.includes("--update-draft") });
      console.log(`\n${report.experiment.code} — ${report.experiment.created ? "criado" : "já existente"}`);
      report.created.forEach((x) => console.log(`  + ${x}`));
      report.skipped.forEach((x) => console.log(`  = ${x}`));
      if (report.pending.length) { console.log("\nPendências:"); report.pending.forEach((x) => console.log(`  ! ${x}`)); }
      console.log(`\nPainel: ${site()}/admin/experimentos/${report.experiment.id}`);
      console.log(`Pré-visualização: ${site()}/experimentos/${report.experiment.slug}?previa=1`);
      break;
    }
    case "status": {
      const e = await experimentByCode(sb, args[0]);
      const [{ data: parts }, { data: mats }, { data: links }, { data: poll }] = await Promise.all([
        sb.from("experiment_participants").select("model_name, project_name, play_url, repo_url, model_id").eq("experiment_id", e.id),
        sb.from("experiment_materials").select("title, status").eq("experiment_id", e.id),
        sb.from("experiment_prompts").select("prompt_version_id").eq("experiment_id", e.id),
        sb.from("polls").select("id, status, opens_at, closes_at").eq("experiment_id", e.id).maybeSingle(),
      ]);
      console.log(`${e.code} · ${e.title}\nstatus: ${e.status} · etapa: ${e.stage} · URL: ${site()}/experimentos/${e.slug}`);
      console.log(`participantes: ${parts?.length ?? 0} · materiais: ${mats?.length ?? 0} · prompts vinculados: ${links?.length ?? 0}`);
      console.log(`votação: ${poll ? `${poll.status} ${poll.opens_at ?? ""} → ${poll.closes_at ?? ""}` : "nenhuma"}`);
      const pend: string[] = [];
      if (!links?.length) pend.push("prompt original não vinculado");
      if (!e.cover_url) pend.push("sem capa (usa composição tipográfica)");
      (parts ?? []).forEach((p) => { if (!p.model_id) pend.push(`${p.model_name}: sem modelo vinculado`); });
      if (pend.length) console.log("pendências:\n  ! " + pend.join("\n  ! "));
      break;
    }
    case "check-links": {
      const e = await experimentByCode(sb, args[0]);
      const { data: parts } = await sb.from("experiment_participants").select("model_name, play_url, repo_url").eq("experiment_id", e.id);
      const { data: mats } = await sb.from("experiment_materials").select("title, url").eq("experiment_id", e.id).not("url", "is", null);
      const urls = [...(parts ?? []).flatMap((p) => [[p.model_name, p.play_url], [p.model_name, p.repo_url]]), ...(mats ?? []).map((m) => [m.title, m.url])].filter(([, u]) => u);
      for (const [label, url] of urls) {
        try {
          const r = await fetch(url as string, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(15000) });
          console.log(`${r.ok ? "ok " : "ERR"} ${r.status} ${label} ${url}`);
        } catch (err) {
          console.log(`ERR ${label} ${url} (${(err as Error).message})`);
        }
      }
      break;
    }
    case "publish":
    case "unpublish": {
      const e = await experimentByCode(sb, args[0]);
      await svc.setExperimentStatus(sb, e.id, cmd === "publish" ? "published" : "draft");
      console.log(`${e.code} ${cmd === "publish" ? "publicado" : "voltou a rascunho"}: ${site()}/experimentos/${e.slug}`);
      break;
    }
    case "prompt:create": {
      const file = resolve(args[0]);
      const content = readFileSync(file, "utf8");
      const title = arg("title", args);
      if (!title) throw new Error("Informe --title");
      const p = await svc.createPrompt(sb, { title, content, format: (arg("format", args) ?? "text") as "text", source_filename: basename(file), change_note: "Versão original" });
      const code = arg("experiment", args);
      if (code && p.version) {
        const e = await experimentByCode(sb, code);
        await svc.linkPromptVersion(sb, e.id, p.version.id, "original");
        console.log(`Vinculado a ${e.code}.`);
      }
      console.log(`${p.code} v${p.version?.version} criado · SHA-256 ${p.version?.sha256}`);
      break;
    }
    case "prompt:version": {
      const { data: prompt } = await sb.from("prompts").select("id, code").eq("slug", args[0]).single();
      if (!prompt) throw new Error("Prompt não encontrado.");
      const file = resolve(args[1]);
      const v = await svc.addPromptVersion(sb, prompt.id, { content: readFileSync(file, "utf8"), format: (arg("format", args) ?? "text") as "text", change_note: arg("note", args) ?? null, source_filename: basename(file) });
      console.log(`${prompt.code} v${v.version} · SHA-256 ${v.sha256}`);
      break;
    }
    case "prompt:publish": {
      const { data: prompt } = await sb.from("prompts").select("id, code, slug").eq("slug", args[0]).single();
      if (!prompt) throw new Error("Prompt não encontrado.");
      await svc.setPromptStatus(sb, prompt.id, "published");
      console.log(`${prompt.code} publicado: ${site()}/prompts/${prompt.slug}`);
      break;
    }
    case "export": {
      const data = await svc.exportAll(sb);
      const out = resolve(args[0] ?? `verolab-backup-${new Date().toISOString().slice(0, 10)}.json`);
      writeFileSync(out, JSON.stringify(data, null, 2));
      console.log(`Backup salvo em ${out}`);
      break;
    }
    default:
      throw new Error(`Comando desconhecido: ${cmd}. Use "npm run admin -- help".`);
  }
  await sb.auth.signOut();
}

main().catch((e) => {
  console.error(`Erro: ${e instanceof Error ? svc.friendlyError(e.message) : e}`);
  if (e?.issues) console.error(JSON.stringify(e.issues, null, 2));
  process.exit(1);
});
