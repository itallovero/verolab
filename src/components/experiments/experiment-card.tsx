import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ExperimentCover } from "@/components/experiments/cover";
import { PollBadge } from "@/components/experiments/poll-badge";
import { Badge } from "@/components/ui/primitives";
import type { ExperimentCardData } from "@/lib/data/experiments";
import { KIND_LABEL, STAGE_LABEL, formatDate } from "@/lib/format";

export function ExperimentCard({ item }: { item: ExperimentCardData }) {
  const names = item.participants.map((p) => p.model_name);
  return (
    <Link
      href={`/experimentos/${item.slug}`}
      className="group flex flex-col overflow-hidden rounded-lg border border-navy-700 bg-navy-900/70 transition-colors duration-200 hover:border-navy-600 hover:bg-navy-900"
    >
      <ExperimentCover code={item.code} title={item.title} coverUrl={item.cover_url} coverAlt={item.cover_alt}
        caption={item.kind === "individual_test" && item.name !== item.title ? item.name : undefined} participants={names} />
      <div className="flex flex-1 flex-col p-5">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {item.category && <Badge tone="blue">{item.category.name}</Badge>}
          <Badge>{KIND_LABEL[item.kind]}</Badge>
        </div>
        <h3 className="text-[17px] font-semibold leading-snug tracking-tight text-ice">{item.title}</h3>
        {item.summary && <p className="mt-2 line-clamp-2 text-sm text-muted">{item.summary}</p>}
        <div className="mt-auto flex items-center justify-between gap-3 pt-5 text-xs text-muted">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sky">{item.code}</span>
            <span aria-hidden>·</span>
            <span>{item.poll ? null : STAGE_LABEL[item.stage]}{item.poll ? formatDate(item.experiment_date ?? item.published_at) : null}</span>
          </div>
          <span className="flex items-center gap-2">
            <PollBadge poll={item.poll} />
            <ArrowUpRight size={16} className="text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ice" aria-hidden />
          </span>
        </div>
      </div>
    </Link>
  );
}
