import Link from "next/link";
import { ArrowRight, FileText, Trophy } from "lucide-react";
import { ExperimentCard } from "@/components/experiments/experiment-card";
import { FeaturedExperiment } from "@/components/experiments/featured";
import { RankingRefresh } from "@/components/experiments/ranking-refresh";
import { RankingTable } from "@/components/experiments/ranking-table";
import { buttonClass } from "@/components/ui/button";
import { Container, EmptyState, Eyebrow, SectionHeader } from "@/components/ui/primitives";
import { getFeaturedExperiment, listExperiments } from "@/lib/data/experiments";
import { getRanking } from "@/lib/data/models";
import { listPrompts } from "@/lib/data/prompts";
import { getSettings } from "@/lib/data/settings";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const settings = await getSettings();
  const sections = settings.homeSections;
  const [featured, recent, prompts, ranking] = await Promise.all([
    sections.featured ? getFeaturedExperiment() : null,
    sections.recent ? listExperiments({ page: 1 }) : { items: [], total: 0 },
    sections.prompts ? listPrompts({ limit: 4 }) : { items: [], total: 0 },
    sections.ranking ? getRanking() : [],
  ]);
  const recentItems = recent.items.filter((e) => e.id !== featured?.id).slice(0, 6);
  const topRanked = ranking.filter((r) => r.votes_received > 0).slice(0, 5);

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-navy-700/60">
        <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
        <div className="pointer-events-none absolute -top-40 right-[-10%] h-[420px] w-[620px] rounded-full bg-royal/15 blur-3xl" aria-hidden />
        <Container className="relative py-16 sm:py-24">
          <Eyebrow>Laboratório independente de inteligência artificial</Eyebrow>
          <h1 className="mt-5 max-w-3xl text-[40px] font-semibold leading-[1.04] tracking-[-0.03em] text-ice sm:text-6xl">
            Nós testamos.
            <br />
            <span className="text-sky">Você decide.</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
            Experimentos reais com inteligência artificial. Explore os resultados, acesse as evidências e participe das decisões.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/experimentos" className={buttonClass("primary", "lg")}>
              Explorar experimentos <ArrowRight size={17} aria-hidden />
            </Link>
            <Link href="/ranking" className={buttonClass("secondary", "lg")}>
              Ver ranking
            </Link>
          </div>
          <ol className="mt-14 grid max-w-3xl gap-px overflow-hidden rounded-lg border border-navy-700 bg-navy-700 sm:grid-cols-3">
            {[
              ["01", "Testamos", "Mesmas condições para todos os participantes."],
              ["02", "Publicamos", "Prompts, códigos, links e evidências abertos."],
              ["03", "Você decide", "A comunidade vota e define os vencedores."],
            ].map(([n, t, d]) => (
              <li key={n} className="bg-navy-950/90 p-4">
                <span className="font-mono text-[11px] text-sky">{n}</span>
                <p className="mt-1 text-sm font-medium text-ice">{t}</p>
                <p className="mt-0.5 text-[13px] text-muted">{d}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {sections.featured && (
        <Container className="pt-14 sm:pt-20">
          <SectionHeader eyebrow="Em destaque" title="Experimento em destaque" />
          {featured ? (
            <FeaturedExperiment item={featured} />
          ) : (
            <EmptyState
              title="O primeiro experimento está sendo preparado"
              description="Assim que for publicado, ele aparecerá aqui com todos os participantes, materiais e a votação."
            />
          )}
        </Container>
      )}

      {sections.recent && recentItems.length > 0 && (
        <Container className="pt-16 sm:pt-20">
          <SectionHeader
            eyebrow="Biblioteca"
            title="Experimentos recentes"
            action={<Link href="/experimentos" className={buttonClass("ghost", "sm")}>Ver todos <ArrowRight size={14} aria-hidden /></Link>}
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recentItems.map((item) => <ExperimentCard key={item.id} item={item} />)}
          </div>
        </Container>
      )}

      <Container className="grid gap-10 pt-16 sm:pt-20 lg:grid-cols-2">
        {sections.prompts && (
          <section>
            <SectionHeader
              eyebrow="Prompts"
              title="Biblioteca de prompts"
              description="Os prompts originais usados nos experimentos, preservados com versão e hash."
              action={<Link href="/prompts" className={buttonClass("ghost", "sm")}>Biblioteca <ArrowRight size={14} aria-hidden /></Link>}
            />
            {prompts.items.length ? (
              <ul className="divide-y divide-navy-700/60 overflow-hidden rounded-lg border border-navy-700 bg-navy-900/70">
                {prompts.items.map((p) => (
                  <li key={p.id}>
                    <Link href={`/prompts/${p.slug}`} className="flex items-center gap-4 p-4 transition-colors hover:bg-navy-800/60">
                      <FileText size={18} className="shrink-0 text-sky" aria-hidden />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ice">{p.title}</p>
                        <p className="mt-0.5 text-xs text-muted">
                          <span className="font-mono">{p.code}</span> · v{p.current?.version ?? 1} · {formatDate(p.published_at)}
                        </p>
                      </div>
                      <ArrowRight size={15} className="text-muted" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="Nenhum prompt publicado ainda" description="Os prompts serão publicados junto com os experimentos." icon={<FileText size={18} />} />
            )}
          </section>
        )}
        {sections.ranking && (
          <section>
            <RankingRefresh />
            <SectionHeader
              eyebrow="Comunidade"
              title="Ranking da comunidade"
              description="Atualizado automaticamente com os votos válidos da comunidade."
              action={<Link href="/ranking" className={buttonClass("ghost", "sm")}>Ranking completo <ArrowRight size={14} aria-hidden /></Link>}
            />
            {topRanked.length > 0 ? (
              <RankingTable rows={topRanked} compact />
            ) : (
              <EmptyState
                title="Ainda não há votos válidos"
                description="Os primeiros votos válidos já aparecem no ranking."
                icon={<Trophy size={18} />}
              />
            )}
          </section>
        )}
      </Container>
    </>
  );
}
