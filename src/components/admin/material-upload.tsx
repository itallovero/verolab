"use client";
import { useState } from "react";
import { UploadCloud } from "lucide-react";
import { addMaterialAction } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { getBrowserClient } from "@/lib/supabase/browser";
import { MATERIAL_TYPE_LABEL } from "@/lib/format";

const ALLOWED = [
  "application/pdf", "application/zip", "application/json", "text/plain", "text/markdown", "text/csv", "image/png", "image/jpeg", "image/webp", "video/mp4",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
];
const MAX = 50 * 1024 * 1024;

/** Cadastro de material por URL ou upload para o bucket privado "materials". */
export function MaterialForm({ experimentId, participants }: { experimentId: string; participants: { id: string; label: string }[] }) {
  const [file, setFile] = useState<{ path: string; mime: string; size: number; name: string } | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    setFile(null);
    setStatus(null);
    if (!f) return;
    const mime = f.type || (f.name.endsWith(".md") ? "text/markdown" : "");
    if (!ALLOWED.includes(mime)) return setStatus("Tipo de arquivo não permitido.");
    if (f.size > MAX) return setStatus("Arquivo maior que 50 MB. Prefira hospedar externamente e cadastrar o link.");
    const sb = getBrowserClient();
    if (!sb) return setStatus("Banco não configurado.");
    setBusy(true);
    const safe = f.name.normalize("NFD").replace(/[^A-Za-z0-9._-]+/g, "-").slice(-80);
    const path = `${experimentId}/${crypto.randomUUID()}-${safe}`;
    const { error } = await sb.storage.from("materials").upload(path, f, { contentType: mime, upsert: false });
    setBusy(false);
    if (error) return setStatus(`Falha no upload: ${error.message}`);
    setFile({ path, mime, size: f.size, name: f.name });
    setStatus("Arquivo enviado. Complete os dados e salve o material.");
  }

  return (
    <ActionForm action={addMaterialAction} submitLabel="Cadastrar material" resetOnSuccess>
      <input type="hidden" name="experiment_id" value={experimentId} />
      <input type="hidden" name="storage_path" value={file?.path ?? ""} />
      <input type="hidden" name="mime_type" value={file?.mime ?? ""} />
      <input type="hidden" name="size_bytes" value={file?.size ?? ""} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="block"><span className="mb-1.5 block text-[13px] font-medium text-ice">Título</span><input name="title" required className="field" defaultValue={file?.name ?? ""} key={file?.name} /></label>
        <label className="block"><span className="mb-1.5 block text-[13px] font-medium text-ice">Tipo</span>
          <select name="type" className="field" defaultValue="link">{Object.entries(MATERIAL_TYPE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label className="block"><span className="mb-1.5 block text-[13px] font-medium text-ice">Participante</span>
          <select name="participant_id" className="field" defaultValue=""><option value="">Material geral do experimento</option>{participants.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
        <label className="block sm:col-span-2"><span className="mb-1.5 block text-[13px] font-medium text-ice">URL (https) — prefira links externos</span><input name="url" type="url" className="field" disabled={Boolean(file)} placeholder={file ? "Usando arquivo enviado" : "https://"} /></label>
        <label className="block"><span className="mb-1.5 block text-[13px] font-medium text-ice">Versão</span><input name="version" className="field" /></label>
        <label className="block sm:col-span-2"><span className="mb-1.5 block text-[13px] font-medium text-ice">Descrição</span><input name="description" className="field" /></label>
        <label className="block"><span className="mb-1.5 block text-[13px] font-medium text-ice">Status</span>
          <select name="status" className="field" defaultValue="draft"><option value="draft">Rascunho</option><option value="published">Publicado</option></select></label>
        <div className="sm:col-span-2 lg:col-span-3">
          <label className="flex cursor-pointer items-center gap-3 rounded-md border border-dashed border-navy-700 p-4 text-sm text-muted hover:border-navy-600">
            <UploadCloud size={18} className="text-sky" aria-hidden />
            <span>{busy ? "Enviando…" : "Ou envie um arquivo (PDF, ZIP, imagens, MP4, documentos; até 50 MB). Arquivos ficam privados até o material ser publicado."}</span>
            <input type="file" className="sr-only" onChange={onFile} accept={ALLOWED.join(",") + ",.md"} />
          </label>
          {status && <p className="mt-2 text-xs text-muted" role="status">{status}</p>}
        </div>
      </div>
    </ActionForm>
  );
}
