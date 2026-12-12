"use client";
import { ChevronDown, ChevronUp, Download, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { CopyButton } from "@/components/ui/copy-button";
import { track } from "@/components/site/tracker";

/**
 * Exibe o prompt EXATAMENTE como armazenado. O conteúdo é texto puro dentro de <pre>,
 * portanto HTML ou scripts do prompt nunca são interpretados.
 */
export function PromptBlock({
  promptId, slug, code, version, content, sha256, format, title,
}: {
  promptId: string; slug: string; code: string; version: number; content: string; sha256: string;
  format: string; title?: string;
}) {
  const long = content.length > 1400 || content.split("\n").length > 28;
  const [expanded, setExpanded] = useState(!long);
  const split = slug === "gta-ai-challenge-prompt-original" ? content.indexOf("DIRETRIZ COMPLEMENTAR — PRODUÇÃO GRÁFICA PROFISSIONAL") : -1;
  const download = (f: "txt" | "md") => `/api/prompts/${slug}/download?versao=${version}&formato=${f}`;
  return (
    <div className="overflow-hidden rounded-lg border border-navy-700 bg-navy-950">
      <div className="flex flex-col gap-3 border-b border-navy-700 bg-navy-900/80 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 px-1">
          {title && <p className="truncate text-sm font-medium text-ice">{title}</p>}
          <p className="font-mono text-[11px] text-muted">
            {code} · versão {version} · {format.toUpperCase()} · {content.length.toLocaleString("pt-BR")} caracteres
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <CopyButton text={content} label={split > 0 ? "Copiar prompt completo" : "Copiar prompt"} event={{ event_type: "prompt_copy", entity_type: "prompt", entity_id: promptId }} />
          <a href={download("txt")} onClick={() => track({ event_type: "prompt_download", entity_type: "prompt", entity_id: promptId })}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-navy-700 bg-navy-900 px-3 text-[13px] font-medium text-ice hover:bg-navy-800">
            <Download size={14} aria-hidden /> TXT
          </a>
          <a href={download("md")} onClick={() => track({ event_type: "prompt_download", entity_type: "prompt", entity_id: promptId })}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-navy-700 bg-navy-900 px-3 text-[13px] font-medium text-ice hover:bg-navy-800">
            <Download size={14} aria-hidden /> MD
          </a>
        </div>
      </div>
      <div className="relative">
        {split > 0 && expanded ? (
          <div className="divide-y divide-navy-700">
            <details open><summary className="cursor-pointer px-4 py-3 text-sm text-sky">Prompt mestre</summary>
              <pre className="whitespace-pre-wrap break-words p-4 font-mono text-[13px] leading-relaxed text-ice/90">{content.slice(0, split)}</pre>
            </details>
            <details><summary className="cursor-pointer px-4 py-3 text-sm text-sky">Diretriz de produção gráfica</summary>
              <pre className="whitespace-pre-wrap break-words p-4 font-mono text-[13px] leading-relaxed text-ice/90">{content.slice(split)}</pre>
            </details>
          </div>
        ) : <pre
          className={`overflow-x-auto whitespace-pre-wrap break-words p-4 font-mono text-[13px] leading-relaxed text-ice/90 ${expanded ? "" : "max-h-[22rem] overflow-hidden"}`}
          tabIndex={0}
          aria-label="Conteúdo integral do prompt"
        >
          {content}
        </pre>}
        {!expanded && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-navy-950 to-transparent" aria-hidden />}
      </div>
      <div className="flex flex-col gap-2 border-t border-navy-700 p-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex min-w-0 items-center gap-2 px-1 text-[11px] text-muted">
          <ShieldCheck size={14} className="shrink-0 text-success" aria-hidden />
          <span className="truncate">SHA-256 <code className="font-mono text-ice/80" title={sha256}>{sha256}</code></span>
        </p>
        {long && (
          <button type="button" onClick={() => setExpanded((v) => !v)} className="inline-flex items-center gap-1.5 self-start rounded-md px-2 py-1 text-[13px] text-sky hover:bg-navy-800">
            {expanded ? <><ChevronUp size={14} aria-hidden /> Recolher</> : <><ChevronDown size={14} aria-hidden /> Expandir prompt completo</>}
          </button>
        )}
      </div>
    </div>
  );
}
