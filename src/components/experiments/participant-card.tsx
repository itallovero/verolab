/* eslint-disable @next/next/no-img-element */
import { Code2, ExternalLink, GitCommitHorizontal, Gamepad2 } from "lucide-react";
import { TrackedLink } from "@/components/site/tracker";
import { CopyButton } from "@/components/ui/copy-button";
import { MaterialList } from "@/components/experiments/material-list";
import { formatDate, formatDuration, formatMoney, hostOf } from "@/lib/format";
import type { Material, Participant } from "@/lib/types";

/** Card idêntico para todos os participantes: mesma hierarquia, mesma estrutura, sem destaque privilegiado. */
export function ParticipantCard({ p, materials, game = false, contest = false, standaloneGame = false }: {
  p: Participant; materials: Material[]; game?: boolean; contest?: boolean; standaloneGame?: boolean;
}) {
  const duration = formatDuration(p.dev_time_value, p.dev_time_unit, p.dev_time_approximate);
  const cost = formatMoney(p.cost_amount, p.cost_currency);
  const company = p.company ?? p.model?.provider?.name ?? null;
  const gallery = materials.filter((m): m is Material & { url: string } => m.type === "image" && Boolean(m.url));
  const attachments = materials.filter((m) => m.type !== "image" || !m.url);
  const directGameLinks = contest || standaloneGame;
  return (
    <article id={`participante-${p.id}`} className="flex flex-col rounded-lg border border-navy-700 bg-navy-900/70">
      <header className="border-b border-navy-700/60 p-5">
        <h3 className="text-lg font-semibold tracking-tight text-ice">
          {p.model_name}
          {p.model_version && <span className="font-normal text-muted"> {p.model_version}</span>}
        </h3>
        <p className="mt-0.5 text-sm text-muted">
          {[company, p.platform ? `via ${p.platform}` : null].filter(Boolean).join(" · ")}
        </p>
      </header>
      <div className="flex flex-1 flex-col gap-5 p-5">
        {p.project_name && (
          <div>
            <p className="text-xs text-muted">Projeto entregue</p>
            <p className="mt-0.5 text-[15px] font-medium text-ice">{p.project_name}</p>
          </div>
        )}
        <div className="flex flex-col gap-2">
          {p.play_url && (
            <TrackedLink href={p.play_url} event="play_click" entityType="participant" entityId={p.id}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-royal px-4 text-sm font-medium text-white transition-colors hover:bg-electric">
              <Gamepad2 size={16} aria-hidden /> {directGameLinks ? "Jogar agora" : game && p.project_name ? `Jogar ${p.project_name}` : "Testar projeto"} <ExternalLink size={13} className="opacity-70" aria-hidden />
            </TrackedLink>
          )}
          <div className="flex gap-2">
            {p.repo_url && (
              <TrackedLink href={p.repo_url} event="repo_click" entityType="participant" entityId={p.id}
                className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-md border border-navy-700 bg-navy-900 px-3 text-[13px] font-medium text-ice hover:border-navy-600 hover:bg-navy-800">
                <Code2 size={15} aria-hidden /> {directGameLinks ? "Ver código-fonte" : "Consultar código-fonte"}
              </TrackedLink>
            )}
            {p.play_url && <CopyButton text={p.play_url} label="Copiar link" copiedLabel="Link copiado" className="flex-1 justify-center" />}
          </div>
          {p.play_url && <p className="text-center text-[11px] text-muted">{hostOf(p.play_url)}</p>}
        </div>
        {(duration || cost || p.delivered_version || p.delivered_at) && (
          <dl className="grid grid-cols-2 gap-3 text-sm">
            {duration && <div><dt className="text-xs text-muted">Tempo de desenvolvimento</dt><dd className="mt-0.5 text-ice">{duration}</dd></div>}
            {cost && <div><dt className="text-xs text-muted">Custo efetivo</dt><dd className="mt-0.5 text-ice">{cost}</dd></div>}
            {p.delivered_version && <div><dt className="text-xs text-muted">Versão entregue</dt><dd className="mt-0.5 text-ice">{p.delivered_version}</dd></div>}
            {p.delivered_at && <div><dt className="text-xs text-muted">Data de entrega</dt><dd className="mt-0.5 text-ice">{formatDate(p.delivered_at)}</dd></div>}
          </dl>
        )}
        {p.description && <p className="text-sm leading-relaxed text-ice/85">{p.description}</p>}
        {p.features.length > 0 && (
          <div>
            <p className="text-xs text-muted">Características informadas</p>
            <ul className="mt-2 space-y-1.5 text-sm text-ice/90">
              {p.features.map((f) => (
                <li key={f} className="flex gap-2"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-sky" aria-hidden />{f}</li>
              ))}
            </ul>
          </div>
        )}
        {p.commit_sha && (
          <p className="flex items-center gap-2 text-xs text-muted">
            <GitCommitHorizontal size={14} aria-hidden /> Commit da entrega <code className="font-mono text-ice">{p.commit_sha.slice(0, 12)}</code>
          </p>
        )}
        {p.notes && <p className="rounded-md border border-navy-700 bg-navy-950/60 p-3 text-xs text-muted">{p.notes}</p>}
        {gallery.length > 0 && (
          <div>
            <h4 className="mb-2 text-xs text-muted">{game || directGameLinks ? "Capturas do jogo" : "Capturas do projeto"}</h4>
            <ul className="grid grid-cols-2 gap-2">
              {gallery.map((m) => (
                <li key={m.id}>
                  <TrackedLink href={m.url} event="material_click" entityType="material" entityId={m.id}
                    className="block rounded-md border border-navy-700 hover:border-sky">
                    <img src={m.url} alt={m.description ?? m.title} loading="lazy" decoding="async"
                      className="aspect-[16/10] w-full rounded-t-md bg-navy-950 object-contain" />
                    <span className="block px-2 py-1.5 text-xs text-ice">{m.title}</span>
                  </TrackedLink>
                </li>
              ))}
            </ul>
          </div>
        )}
        {attachments.length > 0 && <MaterialList materials={attachments} compact />}
      </div>
    </article>
  );
}
