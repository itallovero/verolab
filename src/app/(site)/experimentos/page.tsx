import type { Metadata } from "next";
import Link from "next/link";
import { Search, SlidersHorizontal } from "lucide-react";
import { ExperimentCard } from "@/components/experiments/experiment-card";
import { buttonClass } from "@/components/ui/button";
import { Container, EmptyState, Eyebrow } from "@/components/ui/primitives";
import { PAGE_SIZE, listCategoriesWithContent, listExperiments } from "@/lib/data/experiments";
import { listModels } from "@/lib/data/models";
import { STAGE_LABEL } from "@/lib/format";

export const metadata: Metadata = {
  title: "Experimentos",
  description: "Todos os experimentos do VERO LAB com inteligência artificial: competições, testes, estudos e demonstrações.",
  alternates: { canonical: "/experimentos" },
};

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function ExperimentsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const q = one(sp.q);
  const categoria = one(sp.categoria);
  const modelo = one(sp.modelo);
  const status = one(sp.status);
  const ordem = one(sp.ordem) === "antigos" ? "oldest" : "recent";
  const page = Math.max(1, Number.parseInt(one(sp.pagina) || "1", 10) || 1);

  const [{ items, total }, categories, models] = await Promise.all([
    listExperiments({ q, category: categoria, model: modelo, stage: status, sort: ordem, page }),
    listCategoriesWithContent(),
    listModels(),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasFilters = Boolean(q || categoria || modelo || status);
  const qs = (patch: Record<string, string>) => {
    const p = new URLSearchParams();
    const all = { q, categoria, modelo, status, ordem: ordem === "oldest" ? "antigos" : "", ...patch };
    for (const [k, v] of Object.entries(all)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/experimentos?${s}` : "/experimentos";
  };

  return (
    <Container className="py-12 sm:py-16">
      <Eyebrow>Biblioteca</Eyebrow>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ice sm:text-4xl">Experimentos</h1>
      <p className="mt-3 max-w-2xl text-muted">
        Competições, testes, estudos e demonstrações com inteligência artificial. Cada experimento tem um identificador permanente e reúne as evidências publicadas.
      </p>

      <form id="busca" action="/experimentos" method="get" className="mt-8 grid gap-3 rounded-lg border border-navy-700 bg-navy-900/60 p-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto_auto]" role="search">
        <label className="relative sm:col-span-2 lg:col-span-1">
          <span className="sr-only">Buscar</span>
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input name="q" defaultValue={q} placeholder="Buscar por título, código ou tema" className="field h-10 pl-9" maxLength={80} />
        </label>
        <label>
          <span className="sr-only">Categoria</span>
          <select name="categoria" defaultValue={categoria} className="field h-10">
            <option value="">Todas as categorias</option>
            {categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Modelo de IA</span>
          <select name="modelo" defaultValue={modelo} className="field h-10">
            <option value="">Todos os modelos</option>
            {models.map((m) => <option key={m.id} value={m.slug}>{m.name}{m.version ? ` ${m.version}` : ""}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Status</span>
          <select name="status" defaultValue={status} className="field h-10">
            <option value="">Qualquer status</option>
            {Object.entries(STAGE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Ordenação</span>
          <select name="ordem" defaultValue={ordem === "oldest" ? "antigos" : ""} className="field h-10">
            <option value="">Mais recentes</option>
            <option value="antigos">Mais antigos</option>
          </select>
        </label>
        <button type="submit" className={buttonClass("primary", "md", "h-10")}>
          <SlidersHorizontal size={15} aria-hidden /> Filtrar
        </button>
      </form>

      <div className="mt-6 flex items-center justify-between text-sm text-muted">
        <p aria-live="polite">{total === 1 ? "1 experimento" : `${total} experimentos`}</p>
        {hasFilters && <Link href="/experimentos" className="text-sky hover:underline">Limpar filtros</Link>}
      </div>

      {items.length ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => <ExperimentCard key={item.id} item={item} />)}
        </div>
      ) : (
        <div className="mt-4">
          <EmptyState
            title={hasFilters ? "Nenhum experimento encontrado" : "Nenhum experimento publicado ainda"}
            description={hasFilters ? "Tente outros termos ou remova alguns filtros." : "Os experimentos aparecerão aqui assim que forem publicados."}
            action={hasFilters ? <Link href="/experimentos" className={buttonClass("secondary", "sm")}>Limpar filtros</Link> : undefined}
          />
        </div>
      )}

      {pages > 1 && (
        <nav className="mt-10 flex items-center justify-center gap-2" aria-label="Paginação">
          {page > 1 && <Link className={buttonClass("secondary", "sm")} href={qs({ pagina: String(page - 1) })}>Anterior</Link>}
          <span className="px-3 text-sm text-muted">Página {page} de {pages}</span>
          {page < pages && <Link className={buttonClass("secondary", "sm")} href={qs({ pagina: String(page + 1) })}>Próxima</Link>}
        </nav>
      )}
    </Container>
  );
}
