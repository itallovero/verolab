import type { Metadata } from "next";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { RankingTable } from "@/components/experiments/ranking-table";
import { Container, EmptyState, Eyebrow } from "@/components/ui/primitives";
import { listCategoriesWithContent } from "@/lib/data/experiments";
import { getRanking } from "@/lib/data/models";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Ranking da comunidade",
  description: "Ranking comunitário dos modelos de IA, calculado automaticamente a partir das votações encerradas do VERO LAB.",
  alternates: { canonical: "/ranking" },
};

export default async function RankingPage({ searchParams }: { searchParams: Promise<{ categoria?: string }> }) {
  const { categoria = "" } = await searchParams;
  const [rows, categories] = await Promise.all([getRanking(categoria), listCategoriesWithContent()]);
  const withResults = rows.filter((r) => r.valid_results > 0);
  const pending = rows.filter((r) => r.valid_results === 0);
  return (
    <Container className="py-12 sm:py-16">
      <Eyebrow>Comunidade</Eyebrow>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ice sm:text-4xl">Ranking da comunidade</h1>
      <p className="mt-3 max-w-2xl text-muted">
        Calculado automaticamente a partir das votações encerradas. Ordenação por vitórias, com taxa de vitórias e experimentos válidos como critérios complementares. Nenhuma posição é editada manualmente.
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
        {withResults.length ? (
          <RankingTable rows={withResults} />
        ) : (
          <EmptyState icon={<Trophy size={18} />} title="Ainda não há resultados válidos"
            description="O ranking será formado automaticamente quando as votações forem encerradas com votos válidos. Experimentos em andamento, cancelados ou sem votos não contam." />
        )}
      </div>

      {pending.length > 0 && (
        <section className="mt-10">
          <h2 className="text-sm font-medium text-ice">Modelos em experimentos ainda sem resultado</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {pending.map((r) => (
              <li key={r.model_id}><Link href={`/modelos/${r.model_slug}`} className="inline-flex rounded-md border border-navy-700 px-3 py-1.5 text-sm text-muted hover:text-ice">{r.model_name}{r.model_version ? ` ${r.model_version}` : ""} · {r.disputed} em andamento</Link></li>
            ))}
          </ul>
        </section>
      )}

      <aside className="mt-10 grid gap-4 text-sm text-muted sm:grid-cols-3">
        <p className="rounded-lg border border-navy-700 p-4"><strong className="block text-ice">Amostra pequena</strong>Modelos com poucos experimentos válidos têm resultados pouco conclusivos. Sempre observe a coluna &quot;Válidos&quot;.</p>
        <p className="rounded-lg border border-navy-700 p-4"><strong className="block text-ice">Versões separadas</strong>Versões diferentes de um modelo são contabilizadas separadamente.</p>
        <p className="rounded-lg border border-navy-700 p-4"><strong className="block text-ice">Preferência, não benchmark</strong>O ranking reflete a preferência da comunidade VERO LAB. <Link href="/metodologia#ranking" className="text-sky underline underline-offset-2">Metodologia</Link>.</p>
      </aside>
    </Container>
  );
}
