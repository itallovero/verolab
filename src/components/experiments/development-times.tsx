import { formatDuration } from "@/lib/format";
import type { Participant } from "@/lib/types";

const secondsPerUnit = { seconds: 1, minutes: 60, hours: 3_600, days: 86_400 };

export function DevelopmentTimes({ participants }: { participants: Participant[] }) {
  const entries = participants.flatMap((p) => {
    if (p.dev_time_value == null || !p.dev_time_unit) return [];
    return [{
      id: p.id,
      label: p.model_name,
      duration: formatDuration(p.dev_time_value, p.dev_time_unit, p.dev_time_approximate),
      seconds: p.dev_time_value * secondsPerUnit[p.dev_time_unit],
    }];
  });
  if (entries.length < 2) return null;
  const max = Math.max(1, ...entries.map((entry) => entry.seconds));

  return (
    <figure className="mt-6 rounded-lg border border-navy-700 bg-navy-900/70 p-5 sm:p-6">
      <figcaption>
        <h3 className="text-base font-semibold text-ice">Tempo de desenvolvimento</h3>
        <p className="mt-1 text-sm text-muted">Tempos informados pelo organizador. O comparativo mede apenas a duração do desenvolvimento.</p>
      </figcaption>
      <ul className="mt-5 grid gap-4">
        {entries.map((entry) => (
          <li key={entry.id}>
            <div className="flex items-baseline justify-between gap-4 text-sm">
              <span className="font-medium text-ice">{entry.label}</span>
              <span className="shrink-0 font-mono text-xs text-muted">{entry.duration}</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-navy-700/70" aria-hidden>
              <div className="h-full rounded-full bg-sky" style={{ width: `${(entry.seconds / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </figure>
  );
}
