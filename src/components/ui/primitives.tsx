import type { ComponentProps, ReactNode } from "react";
import { Inbox } from "lucide-react";

export function Container({ className = "", ...props }: ComponentProps<"div">) {
  return <div className={`mx-auto w-full max-w-6xl px-4 sm:px-6 ${className}`} {...props} />;
}

type Tone = "neutral" | "blue" | "success" | "warning" | "danger";
const tones: Record<Tone, string> = {
  neutral: "border-navy-700 bg-navy-900 text-muted",
  blue: "border-royal/40 bg-royal/10 text-sky",
  success: "border-success/30 bg-success/10 text-green-300",
  warning: "border-warning/30 bg-warning/10 text-amber-300",
  danger: "border-danger/30 bg-danger/10 text-red-300",
};

export function Badge({ tone = "neutral", children, className = "" }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em] ${tones[tone]} ${className}`}>
      {children}
    </span>
  );
}

export function Dot({ tone = "blue", pulse = false }: { tone?: Tone; pulse?: boolean }) {
  const color = { neutral: "bg-muted", blue: "bg-sky", success: "bg-success", warning: "bg-warning", danger: "bg-danger" }[tone];
  return (
    <span className="relative inline-flex h-1.5 w-1.5">
      {pulse && <span className={`absolute inset-0 animate-ping rounded-full opacity-60 ${color}`} />}
      <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${color}`} />
    </span>
  );
}

export function Card({ className = "", ...props }: ComponentProps<"div">) {
  return <div className={`rounded-lg border border-navy-700 bg-navy-900/70 ${className}`} {...props} />;
}

export function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`font-mono text-[11px] uppercase tracking-[0.14em] text-sky ${className}`}>{children}</p>;
}

export function SectionHeader({
  eyebrow, title, description, action,
}: { eyebrow?: string; title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {eyebrow && <Eyebrow className="mb-2">{eyebrow}</Eyebrow>}
        <h2 className="text-xl font-semibold tracking-tight text-ice sm:text-2xl">{title}</h2>
        {description && <p className="mt-1.5 text-sm text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  title, description, action, icon,
}: { title: string; description?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-lg border border-dashed border-navy-700 bg-navy-900/40 px-6 py-12 text-center">
      <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-md border border-navy-700 bg-navy-800 text-sky">
        {icon ?? <Inbox size={18} aria-hidden />}
      </div>
      <p className="font-medium text-ice">{title}</p>
      {description && <p className="mt-1.5 max-w-md text-sm text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-navy-800 ${className}`} aria-hidden />;
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="rounded-lg border border-navy-700 bg-navy-900/70 p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-ice">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function DefinitionList({ items }: { items: { label: string; value: ReactNode }[] }) {
  const visible = items.filter((i) => i.value !== null && i.value !== undefined && i.value !== "");
  if (!visible.length) return null;
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
      {visible.map((i) => (
        <div key={i.label} className="border-b border-navy-700/60 pb-3">
          <dt className="text-xs text-muted">{i.label}</dt>
          <dd className="mt-0.5 text-sm text-ice">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}
