"use client";
import Link from "next/link";
import { CheckCircle2, CircleAlert, Lock, LogIn } from "lucide-react";
import { useState, useTransition } from "react";
import { castVoteAction } from "@/app/actions/vote";
import { track } from "@/components/site/tracker";
import { buttonClass } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import type { PollState } from "@/lib/types";

interface Option { id: string; label: string; sublabel?: string | null }

export function VotePanel({
  pollId, slug, state, options, loggedIn, existingVote, opensAt, closesAt, preselect, rules,
}: {
  pollId: string; slug: string; state: PollState; options: Option[]; loggedIn: boolean;
  existingVote: { participant_id: string; created_at: string; status: string } | null;
  opensAt: string | null; closesAt: string | null; preselect?: string | null; rules?: string | null;
}) {
  const [selected, setSelected] = useState<string | null>(preselect && options.some((o) => o.id === preselect) ? preselect : null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [vote, setVote] = useState(existingVote);
  const [pending, start] = useTransition();
  const label = (id: string) => options.find((o) => o.id === id)?.label ?? "Participante";
  const next = `/experimentos/${slug}?voto=${selected ?? ""}#votacao`;

  if (vote) {
    return (
      <div className="rounded-lg border border-success/30 bg-success/5 p-5" role="status">
        <p className="flex items-center gap-2 font-medium text-green-300"><CheckCircle2 size={18} aria-hidden /> Seu voto foi registrado</p>
        <p className="mt-2 text-sm text-ice/90">Você votou em <strong>{label(vote.participant_id)}</strong> em {formatDateTime(vote.created_at)}.</p>
        <p className="mt-1 text-xs text-muted">O voto é definitivo e não pode ser alterado. Os resultados serão divulgados conforme as regras da votação.</p>
      </div>
    );
  }

  if (state !== "open") {
    const msg = {
      draft: "A votação deste experimento ainda está em preparação.",
      scheduled: `A votação abre em ${formatDateTime(opensAt)}.`,
      closed: "A votação foi encerrada. Confira o resultado abaixo.",
      cancelled: "Esta votação foi cancelada.",
    }[state as Exclude<PollState, "open">];
    return (
      <div className="flex items-start gap-3 rounded-lg border border-navy-700 bg-navy-900/70 p-5 text-sm text-muted">
        <Lock size={16} className="mt-0.5 shrink-0" aria-hidden />
        <p>{msg}</p>
      </div>
    );
  }

  function submit() {
    if (!selected) return;
    setError(null);
    start(async () => {
      const res = await castVoteAction({ pollId, participantId: selected, slug });
      if (res.ok) {
        setVote({ participant_id: res.participantId, created_at: res.votedAt, status: "valid" });
      } else {
        setError(res.error);
        setConfirming(false);
      }
    });
  }

  return (
    <div className="rounded-lg border border-navy-700 bg-navy-900/70 p-5 sm:p-6">
      {rules && <p className="mb-5 whitespace-pre-line text-sm leading-relaxed text-muted">{rules}</p>}
      <fieldset disabled={pending}>
        <legend className="text-sm font-medium text-ice">Escolha seu favorito</legend>
        <p className="mt-1 text-xs text-muted">
          A ordem dos participantes é aleatória para cada visitante.{" "}
          {closesAt ? `Votação aberta até ${formatDateTime(closesAt)}.` : "Votação aberta até o encerramento pelo organizador."}
        </p>
        <div className="mt-4 grid gap-2">
          {options.map((o) => (
            <label
              key={o.id}
              className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-md border px-4 py-3 transition-colors ${
                selected === o.id ? "border-electric bg-royal/10" : "border-navy-700 bg-navy-950/50 hover:border-navy-600"
              }`}
            >
              <input
                type="radio" name="vote" value={o.id} checked={selected === o.id}
                onChange={() => { setSelected(o.id); setConfirming(false); setError(null); }}
                className="h-4 w-4 accent-[#3B82F6]"
              />
              <span className="flex-1">
                <span className="block text-sm font-medium text-ice">{o.label}</span>
                {o.sublabel && <span className="block text-xs text-muted">{o.sublabel}</span>}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {error && (
        <p className="mt-4 flex items-start gap-2 rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-red-200" role="alert">
          <CircleAlert size={16} className="mt-0.5 shrink-0" aria-hidden /> {error}
        </p>
      )}

      <div className="mt-5">
        {!loggedIn ? (
          <>
            <Link
              href={`/entrar?next=${encodeURIComponent(next)}`}
              onClick={() => track({ event_type: "vote_start" })}
              className={buttonClass("primary", "lg", `w-full ${selected ? "" : "pointer-events-none opacity-50"}`)}
              aria-disabled={!selected}
            >
              <LogIn size={17} aria-hidden /> Entrar para confirmar o voto
            </Link>
            <p className="mt-2 text-center text-xs text-muted">É necessário entrar apenas para votar. Você voltará para esta página.</p>
          </>
        ) : confirming && selected ? (
          <div className="rounded-md border border-electric/40 bg-royal/10 p-4">
            <p className="text-sm text-ice">Confirmar voto em <strong>{label(selected)}</strong>?</p>
            <p className="mt-1 text-xs text-muted">Depois de confirmado, o voto não poderá ser alterado.</p>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={submit} disabled={pending} className={buttonClass("primary", "md", "flex-1")}>
                {pending ? "Registrando…" : "Confirmar voto"}
              </button>
              <button type="button" onClick={() => setConfirming(false)} disabled={pending} className={buttonClass("secondary", "md")}>
                Voltar
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button" disabled={!selected}
            onClick={() => { setConfirming(true); track({ event_type: "vote_start" }); }}
            className={buttonClass("primary", "lg", "w-full")}
          >
            Votar
          </button>
        )}
      </div>
    </div>
  );
}
