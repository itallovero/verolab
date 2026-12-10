import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PromptBlock } from "@/components/experiments/prompt-block";
import { EntityViewTracker } from "@/components/site/tracker";
import { Badge, Container } from "@/components/ui/primitives";
import { ShareButton } from "@/components/ui/share-button";
import { getPromptBySlug } from "@/lib/data/prompts";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";
type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const d = await getPromptBySlug(slug);
  if (!d) return { title: "Prompt não encontrado", robots: { index: false } };
  return {
    title: `${d.prompt.code} · ${d.prompt.title}`,
    description: d.prompt.description ?? undefined,
    alternates: { canonical: `/prompts/${d.prompt.slug}` },
    openGraph: { title: d.prompt.title, description: d.prompt.description ?? undefined },
  };
}

export default async function PromptPage({ params, searchParams }: { params: Params; searchParams: Promise<{ versao?: string }> }) {
  const { slug } = await params;
  const { versao } = await searchParams;
  const d = await getPromptBySlug(slug);
  if (!d || d.versions.length === 0) notFound();
  const selected = d.versions.find((v) => String(v.version) === versao) ?? d.versions[0];
  const latest = d.versions[0];
  return (
    <Container className="max-w-4xl py-10 sm:py-14">
      <EntityViewTracker type="prompt" id={d.prompt.id} />
      <Link href="/prompts" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ice"><ArrowLeft size={15} aria-hidden /> Prompts</Link>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm text-sky">{d.prompt.code}</span>
        {d.prompt.category && <Badge tone="blue">{d.prompt.category.name}</Badge>}
      </div>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ice">{d.prompt.title}</h1>
      {d.prompt.description && <p className="mt-3 text-muted">{d.prompt.description}</p>}
      <div className="mt-5 flex flex-wrap items-center gap-3 text-sm text-muted">
        <span>Publicado em {formatDate(d.prompt.published_at)}</span>
        <ShareButton url={`/prompts/${d.prompt.slug}`} title={d.prompt.title} entity={{ type: "prompt", id: d.prompt.id }} />
      </div>

      {(d.models.length > 0 || d.experiments.length > 0) && (
        <div className="mt-6 grid gap-4 rounded-lg border border-navy-700 bg-navy-900/60 p-4 text-sm sm:grid-cols-2">
          {d.experiments.length > 0 && (
            <div>
              <p className="text-xs text-muted">Experimentos</p>
              <ul className="mt-1 space-y-1">
                {d.experiments.map((x) => (
                  <li key={x.slug}><Link className="text-ice hover:underline" href={`/experimentos/${x.slug}`}><span className="font-mono text-sky">{x.code}</span> {x.title}</Link> <span className="text-muted">(v{x.version})</span></li>
                ))}
              </ul>
            </div>
          )}
          {d.models.length > 0 && (
            <div>
              <p className="text-xs text-muted">Modelos relacionados</p>
              <ul className="mt-1 flex flex-wrap gap-2">
                {d.models.map((m) => <li key={m.slug}><Link href={`/modelos/${m.slug}`} className="text-ice hover:underline">{m.name}{m.version ? ` ${m.version}` : ""}</Link></li>)}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="mt-8">
        {selected.id !== latest.id && (
          <p className="mb-3 rounded-md border border-warning/30 bg-warning/10 p-3 text-sm text-amber-200">
            Você está vendo a versão {selected.version}. A versão mais recente é a {latest.version}.
          </p>
        )}
        <PromptBlock promptId={d.prompt.id} slug={d.prompt.slug} code={d.prompt.code} version={selected.version}
          content={selected.content} sha256={selected.sha256} format={selected.format} />
        {selected.change_note && <p className="mt-2 text-xs text-muted">Nota da versão: {selected.change_note}</p>}
      </div>

      <section id="historico" className="mt-10 scroll-mt-20">
        <h2 className="text-lg font-semibold text-ice">Histórico de versões</h2>
        <ol className="mt-4 divide-y divide-navy-700/60 rounded-lg border border-navy-700">
          {d.versions.map((v) => (
            <li key={v.id} className="flex flex-col gap-1 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
              <div>
                <Link href={`/prompts/${d.prompt.slug}?versao=${v.version}`} className={`font-medium ${v.id === selected.id ? "text-sky" : "text-ice hover:underline"}`}>
                  Versão {v.version}
                </Link>
                <span className="text-muted"> · {formatDate(v.created_at, true)}</span>
                {v.change_note && <p className="text-xs text-muted">{v.change_note}</p>}
              </div>
              <code className="truncate font-mono text-[11px] text-muted" title={v.sha256}>{v.sha256.slice(0, 16)}…</code>
            </li>
          ))}
        </ol>
      </section>
    </Container>
  );
}
