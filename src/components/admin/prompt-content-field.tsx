"use client";
import { useState } from "react";
import { FileUp } from "lucide-react";

function toB64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/**
 * Campo de conteúdo do prompt. O valor é enviado em base64 para que nenhuma normalização
 * de formulário altere quebras de linha ou caracteres. Arquivos .txt/.md/.json são lidos sem modificação.
 */
export function PromptContentField({ required = true }: { required?: boolean }) {
  const [typed, setTyped] = useState("");
  const [fileText, setFileText] = useState<{ name: string; text: string } | null>(null);
  const value = fileText?.text ?? typed;

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 2_000_000) return alert("Arquivo muito grande para um prompt (máx. 2 MB).");
    const text = await f.text();
    setFileText({ name: f.name, text });
  }

  return (
    <div className="space-y-2">
      <input type="hidden" name="content_b64" value={value ? toB64(value) : ""} />
      <input type="hidden" name="source_filename" value={fileText?.name ?? ""} />
      <label className="block">
        <span className="mb-1.5 block text-[13px] font-medium text-ice">Conteúdo integral do prompt</span>
        {fileText ? (
          <div className="rounded-md border border-success/30 bg-success/5 p-3 text-sm text-green-200">
            Conteúdo carregado de <strong>{fileText.name}</strong> — {fileText.text.length.toLocaleString("pt-BR")} caracteres, preservado exatamente.
            <button type="button" onClick={() => setFileText(null)} className="ml-3 text-sky underline">Descartar arquivo</button>
            <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap rounded bg-navy-950 p-3 font-mono text-[12px] text-ice/80">{fileText.text.slice(0, 4000)}{fileText.text.length > 4000 ? "\n…" : ""}</pre>
          </div>
        ) : (
          <textarea value={typed} onChange={(e) => setTyped(e.target.value)} rows={14} required={required}
            className="field font-mono text-[13px]" spellCheck={false} placeholder="Cole aqui o prompt EXATAMENTE como foi utilizado. Nada será corrigido ou reformatado." />
        )}
      </label>
      <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-sky">
        <FileUp size={15} aria-hidden /> Carregar de arquivo (.txt, .md, .json)
        <input type="file" accept=".txt,.md,.markdown,.json,text/plain,text/markdown,application/json" className="sr-only" onChange={onFile} />
      </label>
    </div>
  );
}
