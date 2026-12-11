import type { ExperimentKind, ExperimentStage, MaterialType, PollState, PublicationStatus } from "@/lib/types";

const TZ = "America/Recife";

export function formatDate(value: string | null | undefined, withTime = false): string {
  if (!value) return "—";
  const d = new Date(value.length === 10 ? `${value}T12:00:00Z` : value);
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(d);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  return `${formatDate(value, true)} (horário de Recife)`;
}

export function formatNumber(n: number | null | undefined): string {
  return new Intl.NumberFormat("pt-BR").format(n ?? 0);
}

const UNIT: Record<string, [string, string]> = {
  seconds: ["segundo", "segundos"],
  minutes: ["minuto", "minutos"],
  hours: ["hora", "horas"],
  days: ["dia", "dias"],
};

export function formatDuration(value: number | null, unit: string | null, approximate = true): string | null {
  if (value == null || !unit) return null;
  const [s, p] = UNIT[unit] ?? [unit, unit];
  return `${approximate ? "≈ " : ""}${formatNumber(value)} ${value === 1 ? s : p}`;
}

export function formatMoney(amount: number | null, currency: string | null): string | null {
  if (amount == null) return null;
  try {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: currency ?? "BRL" }).format(amount);
  } catch {
    return `${amount} ${currency ?? ""}`.trim();
  }
}

export const KIND_LABEL: Record<ExperimentKind, string> = {
  competition: "Competição",
  individual_test: "Teste individual",
  news: "Notícia",
  demo: "Demonstração",
  study: "Estudo",
  informative: "Conteúdo informativo",
};

export const STAGE_LABEL: Record<ExperimentStage, string> = {
  planned: "Planejado",
  in_progress: "Em andamento",
  completed: "Concluído",
  cancelled: "Cancelado",
};

export const STATUS_LABEL: Record<PublicationStatus, string> = {
  draft: "Rascunho",
  published: "Publicado",
  archived: "Arquivado",
};

export const POLL_STATE_LABEL: Record<PollState, string> = {
  draft: "Votação em preparação",
  scheduled: "Votação agendada",
  open: "Votação aberta",
  closed: "Votação encerrada",
  cancelled: "Votação cancelada",
};

export const MATERIAL_TYPE_LABEL: Record<MaterialType, string> = {
  game: "Jogo",
  site: "Site",
  app: "Aplicação",
  repository: "Repositório",
  pdf: "PDF",
  document: "Documento",
  spreadsheet: "Planilha",
  presentation: "Apresentação",
  report: "Relatório",
  image: "Imagem",
  video: "Vídeo",
  zip: "Arquivo ZIP",
  code: "Código",
  automation: "Fluxo de automação",
  link: "Link externo",
  other: "Outro",
};

export function pollStateFrom(status: string, opensAt: string | null, closesAt: string | null, now = Date.now()): PollState {
  if (status === "cancelled") return "cancelled";
  if (status === "draft" || !opensAt || !closesAt) return "draft";
  if (now < Date.parse(opensAt)) return "scheduled";
  if (now < Date.parse(closesAt)) return "open";
  return "closed";
}

export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

export function hostOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return null;
  }
}

/** Embaralhamento determinístico por semente (ordem aleatória por sessão, estável durante a visita). */
export function seededShuffle<T>(items: T[], seed: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const rand = () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function pollHasStarted(p: { status: string; opens_at: string | null } | null, now = Date.now()): boolean {
  return Boolean(p && p.status !== "draft" && p.opens_at && Date.parse(p.opens_at) <= now);
}
