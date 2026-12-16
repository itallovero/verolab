import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { ArrowLeft, CalendarDays, Clock, History, Monitor, Users } from "lucide-react";
import { ExperimentCard } from "@/components/experiments/experiment-card";
import { ExperimentCover } from "@/components/experiments/cover";
import { ExperimentReviewPanel } from "@/components/experiments/experiment-review-panel";
import { DevelopmentTimes } from "@/components/experiments/development-times";
import { MaterialList } from "@/components/experiments/material-list";
import { ParticipantCard } from "@/components/experiments/participant-card";
import { PollBadge } from "@/components/experiments/poll-badge";
import { PromptBlock } from "@/components/experiments/prompt-block";
import { ResultsPanel } from "@/components/experiments/results-panel";
import { TechnicalResults } from "@/components/experiments/technical-results";
import { VotePanel } from "@/components/experiments/vote-panel";
import { EntityViewTracker } from "@/components/site/tracker";
import { Markdown } from "@/components/ui/markdown";
import { Badge, Container, DefinitionList, Eyebrow } from "@/components/ui/primitives";
import { ShareButton } from "@/components/ui/share-button";
import { getAdminPanelSession, getCurrentUser } from "@/lib/auth";
import { getExperimentBySlug, getPollResults } from "@/lib/data/experiments";
import { getExperimentEditorial } from "@/lib/data/experiment-editorial";
import { getExperimentReview } from "@/lib/data/experiment-reviews";
import { KIND_LABEL, STAGE_LABEL, formatDate, seededShuffle } from "@/lib/format";
import type { PollResults } from "@/lib/types";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const data = await getExperimentBySlug(slug);
  if (!data) return { title: "Experimento não encontrado", robots: { index: false } };
  const e = data.experiment;
  const editorial = getExperimentEditorial(e.code);
  const title = editorial?.seoTitle ?? `${e.code} · ${e.title}`;
  const shareTitle = editorial?.seoTitle ?? `${e.title} — ${e.code}`;
  const description = editorial?.seoDescription ?? e.summary ?? e.description?.slice(0, 180) ?? undefined;
  return {
    title: editorial ? { absolute: title } : title,
    description,
    alternates: { canonical: `/experimentos/${e.slug}` },
    openGraph: { type: "article", url: `/experimentos/${e.slug}`, title: shareTitle, description, ...(e.cover_url ? { images: [{ url: e.cover_url, alt: e.cover_alt ?? e.title }] } : {}) },
    twitter: { card: "summary_large_image", title: shareTitle, description, ...(e.cover_url ? { images: [e.cover_url] } : {}) },
  };
}

function Section({ id, title, eyebrow, children }: { id: string; title: string; eyebrow?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 border-t border-navy-700/60 py-10 sm:py-12">
      {eyebrow && <Eyebrow className="mb-2">{eyebrow}</Eyebrow>}
      <h2 className="mb-6 text-xl font-semibold tracking-tight text-ice sm:text-2xl">{title}</h2>
      {children}
    </section>
  );
}

export default async function ExperimentPage({ params, searchParams }: { params: Params; searchParams: Promise<Record<string, string | undefined>> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const preview = sp.previa === "1" ? await getAdminPanelSession() : null;
  const data = await getExperimentBySlug(slug, preview?.sb ?? null);
  if (!data) notFound();
  const { experiment: e, participants, materials, prompts, poll, changelog, related } = data;
  const editorial = getExperimentEditorial(e.code);
  const technical = e.technical_evaluation;
  const communityReview = e.kind === "individual_test" && !preview ? await getExperimentReview(e.id) : null;
  const individualGame = e.kind === "individual_test" && e.category?.slug === "desenvolvimento-de-jogos";

  // Ordem aleatória estável por visitante (semente de sessão) — nenhum participante recebe posição privilegiada.
  const seed = (await cookies()).get("vl_seed")?.value ?? crypto.randomUUID();
  const ordered = seededShuffle(participants, `${seed}:${e.id}`);

  let results: PollResults | null = null;
  let myVote: { participant_id: string; created_at: string; status: string } | null = null;
  let loggedIn = false;
  if (poll) {
    results = await getPollResults(poll.id);
    const session = await getCurrentUser();
    loggedIn = Boolean(session);
    if (session) {
      const { data: v } = await session.sb.from("votes").select("participant_id, created_at, status").eq("poll_id", poll.id).maybeSingle();
      myVote = v;
    }
  }
  const state = results?.state ?? "draft";
  const optionIds = new Set(poll?.option_ids ?? []);
  const voteOptions = ordered.filter((p) => optionIds.has(p.id)).map((p) => ({
    id: p.id,
    label: technical?.entries.find((entry) => entry.model_slug === p.model?.slug)?.label ?? `${p.model_name}${p.model_version ? ` ${p.model_version}` : ""}`,
    sublabel: technical ? p.project_name?.split(" — ")[0] : p.project_name,
  }));

  const originalPdf = technical ? materials.find((m) => !m.participant_id && m.type === "pdf" && m.version === "prompt-original") : undefined;
  const general = materials.filter((m) => !m.participant_id && m.id !== originalPdf?.id);
  const byParticipant = (id: string) => materials.filter((m) => m.participant_id === id);

  const context = [e.what_was_tested, e.motivation, e.objective, e.conditions].some(Boolean);
  const methodItems = [
    { label: "Prazo", value: e.deadline_label },
    { label: "Orçamento", value: e.budget_label },
    { label: "Ferramentas", value: e.tools },
    { label: "Recursos", value: e.resources },
    { label: "Limites de intervenção humana", value: e.human_intervention },
    { label: "Condições de execução", value: e.execution_conditions },
  ];
  const hasMethod = Boolean(e.methodology || e.rules || e.limitations || methodItems.some((i) => i.value));

  const nav = [
    participants.length > 0 && ["participantes", editorial || technical ? "Jogos" : "Participantes"],
    technical && ["avaliacao-tecnica", "Avaliação técnica"],
    (prompts.length > 0 || technical) && ["prompt", "Prompt"],
    (poll || editorial || technical) && ["votacao", "Votação"],
    communityReview && ["avaliacao", "Avaliação da comunidade"],
    context && ["contexto", "Contexto"],
    hasMethod && ["metodologia", "Metodologia"],
    general.length > 0 && ["materiais", "Materiais"],
  ].filter(Boolean) as [string, string][];

  return (
    <>
      {preview ? (
        <div className="border-b border-warning/30 bg-warning/10 py-2 text-center text-sm text-amber-200">
          Pré-visualização administrativa · status: {e.status}. Rascunhos não são visíveis ao público.
        </div>
      ) : (
        <EntityViewTracker type="experiment" id={e.id} />
      )}
      <div className="border-b border-navy-700/60">
        <Container className="pt-6">
          <Link href="/experimentos" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ice">
            <ArrowLeft size={15} aria-hidden /> Experimentos
          </Link>
        </Container>
        <Container className="grid gap-8 py-8 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:py-12">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm tracking-[0.12em] text-sky">{e.code}</span>
              {e.category && <Badge tone="blue">{e.category.name}</Badge>}
              <Badge>{KIND_LABEL[e.kind]}</Badge>
              <Badge tone={e.stage === "cancelled" ? "danger" : "neutral"}>{STAGE_LABEL[e.stage]}</Badge>
            </div>
            <h1 className="mt-4 text-3xl font-semibold leading-tight tracking-tight text-ice sm:text-[42px] sm:leading-[1.1]">{e.title}</h1>
            {e.name !== e.title && <p className="mt-2 text-sm text-muted">{e.name}</p>}
            {e.summary && <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">{e.summary}</p>}
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
              <li className="flex items-center gap-1.5"><CalendarDays size={15} aria-hidden /> {formatDate(e.experiment_date ?? e.published_at)}</li>
              {e.duration_label && <li className="flex items-center gap-1.5"><Clock size={15} aria-hidden /> {e.duration_label}</li>}
              {participants.length > 0 && <li className="flex items-center gap-1.5"><Users size={15} aria-hidden /> {participants.length} participantes</li>}
            </ul>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {(editorial || technical) && participants.length > 0 && <a href="#participantes" className="rounded-md bg-royal px-4 py-2 text-sm font-medium text-white hover:bg-electric">Testar os jogos</a>}
              <ShareButton url={`/experimentos/${e.slug}`} title={e.title} entity={{ type: "experiment", id: e.id }} />
              {poll && <a href="#votacao" className="text-sm text-sky hover:underline"><PollBadge poll={poll} /></a>}
              {communityReview && <a href="#avaliacao" className="rounded-md bg-royal px-4 py-2 text-sm font-medium text-white hover:bg-electric">Avaliar experimento</a>}
            </div>
          </div>
          <div className="overflow-hidden rounded-xl border border-navy-700">
            <ExperimentCover code={e.code} title={e.title} coverUrl={e.cover_url} coverAlt={e.cover_alt}
              caption={e.kind === "individual_test" && e.name !== e.title ? e.name : undefined}
              participants={participants.map((p) => p.model_name)} priority />
          </div>
        </Container>
        {nav.length > 1 && (
          <Container>
            <nav aria-label="Seções do experimento" className="-mb-px flex gap-1 overflow-x-auto">
              {nav.map(([id, label]) => (
                <a key={id} href={`#${id}`} className="whitespace-nowrap border-b-2 border-transparent px-3 py-3 text-sm text-muted hover:border-navy-600 hover:text-ice">{label}</a>
              ))}
            </nav>
          </Container>
        )}
      </div>

      <Container className="max-w-5xl">
        {participants.length > 0 && (
          <Section id="participantes" title={editorial || technical ? "Jogos do desafio" : "Resultados individuais"}>
            {e.requires_desktop && (
              <p className="mb-5 flex items-start gap-2 rounded-md border border-navy-700 bg-navy-900/60 p-3 text-sm text-muted">
                <Monitor size={16} className="mt-0.5 shrink-0 text-sky" aria-hidden />
                {technical ? "Os jogos foram feitos prioritariamente para computadores com teclado e mouse. Use “Copiar link” para jogar depois." : "Alguns projetos podem exigir teclado ou computador. Use “Copiar link” para testar depois em um computador."}
              </p>
            )}
            <div className={`grid gap-4 ${ordered.length === 3 ? "lg:grid-cols-3" : ""} ${ordered.length >= 2 ? "sm:grid-cols-2" : ""}`}>
              {ordered.map((p) => <ParticipantCard key={p.id} p={p} materials={byParticipant(p.id)} game={Boolean(editorial)}
                contest={Boolean(technical)} standaloneGame={individualGame && Boolean(p.play_url)} />)}
            </div>
            {editorial && <DevelopmentTimes participants={ordered} />}
          </Section>
        )}

        {technical && (
          <Section id="avaliacao-tecnica" title="Avaliação técnica">
            <TechnicalResults evaluation={technical} participants={participants} />
          </Section>
        )}

        {(prompts.length > 0 || technical) && (
          <Section id="prompt" title={prompts.length > 1 ? "Prompts utilizados" : "Prompt original"}>
            {originalPdf && <p className="mb-4 rounded-lg border border-navy-700 bg-navy-900 p-4 text-sm text-muted">
              <a className="font-semibold text-sky underline underline-offset-4" href={originalPdf.url ?? `/api/materiais/${originalPdf.id}/download`} download>{originalPdf.title}</a>
              {originalPdf.description && <span className="mt-1 block">{originalPdf.description}</span>}
            </p>}
            {prompts.length === 0 && <p className="text-sm text-muted">O texto integral do prompt aguarda disponibilização.</p>}
            <div className="space-y-6">
              {prompts.map((lp) => (
                <div key={lp.version.id}>
                  <PromptBlock promptId={lp.prompt.id} slug={lp.prompt.slug} code={lp.prompt.code} version={lp.version.version}
                    content={lp.version.content} sha256={lp.version.sha256} format={lp.version.format} title={lp.prompt.title} />
                  <p className="mt-2 text-xs text-muted">
                    Versão efetivamente utilizada neste experimento: v{lp.version.version}.
                    {lp.totalVersions > 1 && <> Existem {lp.totalVersions} versões — <Link className="text-sky underline underline-offset-2" href={`/prompts/${lp.prompt.slug}#historico`}>ver histórico</Link>.</>}
                  </p>
                </div>
              ))}
            </div>
          </Section>
        )}

        {(poll || editorial || technical) && (
          <Section id="votacao" title={technical?.question ?? (editorial ? e.title : "Votação popular")} eyebrow="Votação popular">
            {editorial && <p className="mb-4 text-sm text-muted">{editorial.pollDescription}</p>}
            <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
              {poll ? <VotePanel
                pollId={poll.id} slug={e.slug} state={state} options={voteOptions} loggedIn={loggedIn}
                existingVote={myVote} opensAt={poll.opens_at} closesAt={poll.closes_at}
                preselect={sp.voto ?? null} rules={poll.rules}
              /> : (
                <p className="rounded-lg border border-navy-700 bg-navy-900/70 p-5 text-sm text-muted">
                  A votação deste experimento ainda está em preparação.
                </p>
              )}
              <div className="space-y-4">
                {results?.visible ? (
                  <ResultsPanel results={results} participants={participants} />
                ) : (
                  <div className="rounded-lg border border-navy-700 bg-navy-900/70 p-5 text-sm text-muted">
                    <p className="font-medium text-ice">Resultados ocultos até o encerramento</p>
                    <p className="mt-1">Para não influenciar a decisão, nenhuma parcial é divulgada enquanto a votação estiver aberta.</p>
                  </div>
                )}
                <ul className="space-y-1.5 text-xs text-muted">
                  <li>• Um voto por conta autenticada, por experimento. O voto não pode ser alterado.</li>
                  <li>• Não é obrigatório testar os projetos para votar, mas recomendamos uma avaliação responsável.</li>
                  <li>• Datas em horário de Recife (UTC−3). <Link href="/metodologia" className="text-sky underline underline-offset-2">Regras completas</Link>.</li>
                </ul>
              </div>
            </div>
          </Section>
        )}

        {communityReview && (
          <Section id="avaliacao" title="Avaliação da comunidade">
            <ExperimentReviewPanel slug={e.slug} {...communityReview} />
          </Section>
        )}

        {e.description && (
          <section className="py-10"><Markdown>{e.description}</Markdown></section>
        )}

        {context && (
          <Section id="contexto" title="Contexto e desafio">
            <div className="grid gap-6 sm:grid-cols-2">
              {[["O que foi testado", e.what_was_tested], ["Por que o teste foi realizado", e.motivation], ["Objetivo", e.objective], ["Condições", e.conditions]]
                .filter(([, v]) => v)
                .map(([label, v]) => (
                  <div key={label as string}>
                    <h3 className="text-sm font-medium text-sky">{label}</h3>
                    <Markdown className="mt-2">{v as string}</Markdown>
                  </div>
                ))}
            </div>
          </Section>
        )}

        {hasMethod && (
          <Section id="metodologia" title="Metodologia">
            {e.methodology && <Markdown className="mb-6">{e.methodology}</Markdown>}
            {e.rules && (<><h3 className="mb-2 text-sm font-medium text-sky">Regras</h3><Markdown className="mb-6">{e.rules}</Markdown></>)}
            <DefinitionList items={methodItems} />
            {e.limitations && (
              <div className="mt-6 rounded-lg border border-warning/25 bg-warning/5 p-4">
                <h3 className="text-sm font-medium text-amber-300">Limitações metodológicas</h3>
                <Markdown className="mt-2 text-sm">{e.limitations}</Markdown>
              </div>
            )}
            {e.organizer_note && <p className="mt-6 text-xs text-muted">{e.organizer_note}</p>}
          </Section>
        )}

        {general.length > 0 && (
          <Section id="materiais" title="Materiais e evidências">
            <MaterialList materials={general} />
          </Section>
        )}

        {(e.social_links?.length > 0 || related.length > 0) && (
          <Section id="relacionados" title="Conteúdos relacionados">
            {e.social_links?.length > 0 && (
              <ul className="mb-6 flex flex-wrap gap-2">
                {e.social_links.filter((l) => /^https:\/\//.test(l.url)).map((l) => (
                  <li key={l.url}>
                    <a href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center rounded-md border border-navy-700 bg-navy-900 px-3 text-sm text-ice hover:bg-navy-800">
                      {l.title || l.platform}
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {related.length > 0 && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{related.map((r) => <ExperimentCard key={r.id} item={r} />)}</div>}
          </Section>
        )}

        {changelog.length > 0 && (
          <Section id="historico" title="Histórico de alterações relevantes">
            <ol className="space-y-3">
              {changelog.map((c) => (
                <li key={c.id} className="flex gap-3 text-sm">
                  <History size={15} className="mt-0.5 shrink-0 text-muted" aria-hidden />
                  <div><p className="text-ice/90">{c.summary}</p><p className="text-xs text-muted">{formatDate(c.created_at, true)}</p></div>
                </li>
              ))}
            </ol>
          </Section>
        )}
      </Container>
    </>
  );
}
