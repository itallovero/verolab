import type { Metadata } from "next";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { RankingRefresh } from "@/components/experiments/ranking-refresh";
import { RankingTable } from "@/components/experiments/ranking-table";
import { Container, EmptyState, Eyebrow } from "@/components/ui/primitives";
import { listCategoriesWithContent } from "@/lib/data/experiments";
import { getRanking } from "@/lib/data/models";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Ranking da comunidade",
  description: "Ranking comunitário dos modelos de IA pelos votos válidos recebidos nas votações abertas e encerradas do VERO LAB.",
  alternates: { canonical: "/ranking" },
};

export default async function RankingPage({ searchParams }: { searchParams: Promise<{ categoria?: string }> }) {
  const { categoria = "" } = await searchParams;
  const [rows, categories] = await Promise.all([getRanking(categoria), listCategoriesWithContent()]);
  const withVotesOrResults = rows.filter((r) => r.votes_received > 0 || r.valid_results > 0);
  const pending = rows.filter((r) => r.votes_received === 0 && r.valid_results === 0);
  return (
    <Container className="py-12 sm:py-16">
      <RankingRefresh />
      <Eyebrow>Comunidade</Eyebrow>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ice sm:text-4xl">Ranking da comunidade</h1>
      <p className="mt-3 max-w-2xl text-muted">
        Classificação pelo total de votos válidos recebidos, incluindo as votações abertas. Os totais são atualizados automaticamente.
      </p>

      <nav aria-label="Filtrar por categoria" className="mt-8 flex flex-wrap gap-2">
        <Link href="/ranking" className={`rounded-md border px-3 py-1.5 text-sm ${!categoria ? "border-electric bg-royal/10 text-ice" : "border-navy-700 text-muted hover:text-ice"}`}>Geral</Link>
        {categories.map((c) => (
          <Link key={c.id} href={`/ranking?categoria=${c.slug}`}
            className={`rounded-md border px-3 py-1.5 text-sm ${categoria === c.slug ? "border-electric bg-royal/10 text-ice" : "border-navy-700 text-muted hover:text-ice"}`}>
            {c.name}
          </Link>
        ))}
      </nav>

      <div className="mt-6">
        {withVotesOrResults.length ? (
          <RankingTable rows={withVotesOrResults} />
        ) : (
          <EmptyState icon={<Trophy size={18} />} title="Ainda não há votos válidos"
            description="Os modelos entram no ranking assim que recebem votos válidos da comunidade." />
        )}
      </div>

      {pending.length > 0 && (
        <section className="mt-10">
          <h2 className="text-sm font-medium text-ice">Modelos sem votos válidos</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {pending.map((r) => (
              <li key={r.model_id}><Link href={`/modelos/${r.model_slug}`} className="inline-flex rounded-md border border-navy-700 px-3 py-1.5 text-sm text-muted hover:text-ice">{r.model_name}{r.model_version ? ` ${r.model_version}` : ""}</Link></li>
            ))}
          </ul>
        </section>
      )}

      <aside className="mt-10 grid gap-4 text-sm text-muted sm:grid-cols-3">
        <p className="rounded-lg border border-navy-700 p-4"><strong className="block text-ice">Resultados oficiais</strong>Vitórias, derrotas e empates são registrados após o encerramento de cada votação.</p>
        <p className="rounded-lg border border-navy-700 p-4"><strong className="block text-ice">Versões separadas</strong>Versões diferentes de um modelo são contabilizadas separadamente.</p>
        <p className="rounded-lg border border-navy-700 p-4"><strong className="block text-ice">Preferência, não benchmark</strong>O ranking reflete a preferência da comunidade VERO LAB. <Link href="/metodologia#ranking" className="text-sky underline underline-offset-2">Metodologia</Link>.</p>
      </aside>
    </Container>
  );
}
