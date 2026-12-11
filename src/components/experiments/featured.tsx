import Link from "next/link";
import { ArrowRight, Monitor } from "lucide-react";
import { ExperimentCover } from "@/components/experiments/cover";
import { PollBadge } from "@/components/experiments/poll-badge";
import { Badge } from "@/components/ui/primitives";
import { buttonClass } from "@/components/ui/button";
import type { ExperimentCardData } from "@/lib/data/experiments";
import { getExperimentEditorial } from "@/lib/data/experiment-editorial";
import { KIND_LABEL, STAGE_LABEL, formatDate } from "@/lib/format";

export function FeaturedExperiment({ item }: { item: ExperimentCardData }) {
  const editorial = getExperimentEditorial(item.code);
  const href = `/experimentos/${item.slug}`;
  return (
    <article className="overflow-hidden rounded-xl border border-navy-700 bg-navy-900/70">
      <div className="grid lg:grid-cols-[1.25fr_1fr]">
        <Link href={`/experimentos/${item.slug}`} className="block lg:border-r lg:border-navy-700/60" tabIndex={-1} aria-hidden>
          <ExperimentCover
            code={item.code} title={item.title} coverUrl={item.cover_url} coverAlt={item.cover_alt}
            participants={item.participants.map((p) => p.model_name)} size="hero" priority
          />
        </Link>
        <div className="flex flex-col p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs tracking-[0.12em] text-sky">{item.code}</span>
            {item.category && <Badge tone="blue">{item.category.name}</Badge>}
            <Badge>{KIND_LABEL[item.kind]}</Badge>
          </div>
          <h3 className="mt-4 text-2xl font-semibold leading-tight tracking-tight text-ice sm:text-[28px]">
            <Link href={`/experimentos/${item.slug}`} className="hover:underline hover:decoration-navy-600 hover:underline-offset-4">
              {editorial?.featuredTitle ?? item.title}
            </Link>
          </h3>
          {(editorial || item.summary) && <p className="mt-3 text-[15px] leading-relaxed text-muted">{editorial?.featuredDescription ?? item.summary}</p>}

          {item.participants.length > 0 && (
            <div className="mt-6">
              <p className="text-xs text-muted">Participantes</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {item.participants.map((p) => (
                  <li key={p.id} className="rounded-md border border-navy-700 bg-navy-950/60 px-2.5 py-1 text-sm text-ice">
                    {p.model_name}
                    {p.company && <span className="text-muted"> · {p.company}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-navy-700/60 pt-5 text-sm">
            <div>
              <dt className="text-xs text-muted">Status</dt>
              <dd className="mt-1 text-ice">{STAGE_LABEL[item.stage]}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Data</dt>
              <dd className="mt-1 text-ice">{formatDate(item.experiment_date ?? item.published_at)}</dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link href={editorial ? `${href}#participantes` : href} className={buttonClass("primary", "md")}>
              {editorial ? "Testar os jogos" : "Acessar experimento"} <ArrowRight size={16} aria-hidden />
            </Link>
            {editorial && <>
              <Link href={href} className={buttonClass("secondary", "md")}>Conhecer o experimento</Link>
              <Link href={`${href}#prompt`} className="text-sm text-sky hover:underline">Prompt original</Link>
            </>}
            <PollBadge poll={item.poll} />
          </div>
          {item.requires_desktop && (
            <p className="mt-4 flex items-center gap-2 text-xs text-muted">
              <Monitor size={14} aria-hidden /> Os projetos podem exigir teclado ou computador.
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
