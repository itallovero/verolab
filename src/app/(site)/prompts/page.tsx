import type { Metadata } from "next";
import Link from "next/link";
import { FileText, Search } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { Badge, Container, EmptyState, Eyebrow } from "@/components/ui/primitives";
import { PROMPT_PAGE_SIZE, listPromptCategories, listPrompts } from "@/lib/data/prompts";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = {
  title: "Biblioteca de prompts",
  description: "Prompts originais usados nos experimentos do VERO LAB, com versões e hash SHA-256 de integridade.",
  alternates: { canonical: "/prompts" },
};

type SP = Promise<Record<string, string | undefined>>;

export default async function PromptsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const q = sp.q ?? "";
  const categoria = sp.categoria ?? "";
  const page = Math.max(1, Number.parseInt(sp.pagina ?? "1", 10) || 1);
  const [{ items, total }, categories] = await Promise.all([listPrompts({ q, category: categoria, page }), listPromptCategories()]);
  const pages = Math.max(1, Math.ceil(total / PROMPT_PAGE_SIZE));
  const link = (p: number) => `/prompts?${new URLSearchParams({ ...(q && { q }), ...(categoria && { categoria }), pagina: String(p) })}`;

  return (
    <Container className="py-12 sm:py-16">
      <Eyebrow>Biblioteca</Eyebrow>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ice sm:text-4xl">Prompts</h1>
      <p className="mt-3 max-w-2xl text-muted">
        Os prompts usados nos conteúdos, preservados exatamente como foram utilizados. Toda alteração gera uma nova versão com seu próprio hash SHA-256.
      </p>
      <form action="/prompts" className="mt-8 grid gap-3 rounded-lg border border-navy-700 bg-navy-900/60 p-3 sm:grid-cols-[2fr_1fr_auto]" role="search">
        <label className="relative">
          <span className="sr-only">Buscar prompts</span>
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input name="q" defaultValue={q} placeholder="Buscar prompts" className="field h-10 pl-9" maxLength={80} />
        </label>
        <label>
          <span className="sr-only">Categoria</span>
          <select name="categoria" defaultValue={categoria} className="field h-10">
            <option value="">Todas as categorias</option>
            {categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
          </select>
        </label>
        <button className={buttonClass("primary", "md", "h-10")} type="submit">Buscar</button>
      </form>

      <p className="mt-6 text-sm text-muted">{total === 1 ? "1 prompt" : `${total} prompts`}</p>
      {items.length ? (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((p) => (
            <li key={p.id}>
              <Link href={`/prompts/${p.slug}`} className="flex h-full flex-col rounded-lg border border-navy-700 bg-navy-900/70 p-5 transition-colors hover:border-navy-600 hover:bg-navy-900">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-sky">{p.code}</span>
                  <FileText size={16} className="text-muted" aria-hidden />
                </div>
                <h2 className="mt-3 font-semibold tracking-tight text-ice">{p.title}</h2>
                {p.description && <p className="mt-1.5 line-clamp-3 text-sm text-muted">{p.description}</p>}
                <div className="mt-auto flex flex-wrap items-center gap-2 pt-4 text-xs text-muted">
                  {p.category && <Badge tone="blue">{p.category.name}</Badge>}
                  <span>v{p.current?.version ?? 1}</span>
                  {p.current && <span>· {p.current.length.toLocaleString("pt-BR")} caracteres</span>}
                  <span>· {formatDate(p.published_at)}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-4">
          <EmptyState title={q || categoria ? "Nenhum prompt encontrado" : "Nenhum prompt publicado ainda"} icon={<FileText size={18} />}
            description="Os prompts originais são publicados junto com os experimentos." />
        </div>
      )}
      {pages > 1 && (
        <nav className="mt-10 flex items-center justify-center gap-2" aria-label="Paginação">
          {page > 1 && <Link className={buttonClass("secondary", "sm")} href={link(page - 1)}>Anterior</Link>}
          <span className="px-3 text-sm text-muted">Página {page} de {pages}</span>
          {page < pages && <Link className={buttonClass("secondary", "sm")} href={link(page + 1)}>Próxima</Link>}
        </nav>
      )}
    </Container>
  );
}
