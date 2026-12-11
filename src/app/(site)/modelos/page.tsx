import type { Metadata } from "next";
import Link from "next/link";
import { Cpu } from "lucide-react";
import { Container, EmptyState, Eyebrow } from "@/components/ui/primitives";
import { listModels } from "@/lib/data/models";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Modelos de IA",
  description: "Perfis dos modelos de inteligência artificial que participaram dos experimentos do VERO LAB.",
  alternates: { canonical: "/modelos" },
};

export default async function ModelsPage() {
  const models = await listModels();
  const byProvider = new Map<string, typeof models>();
  for (const m of models) {
    const key = m.provider?.name ?? "Outros";
    byProvider.set(key, [...(byProvider.get(key) ?? []), m]);
  }
  return (
    <Container className="py-12 sm:py-16">
      <Eyebrow>Participantes</Eyebrow>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ice sm:text-4xl">Modelos de IA</h1>
      <p className="mt-3 max-w-2xl text-muted">Perfis dos modelos que participaram dos experimentos, com histórico de resultados. Informações marcadas como &quot;informado pelo organizador&quot; não foram verificadas independentemente.</p>
      {models.length === 0 ? (
        <div className="mt-8"><EmptyState icon={<Cpu size={18} />} title="Nenhum modelo cadastrado ainda" /></div>
      ) : (
        <div className="mt-10 space-y-10">
          {[...byProvider.entries()].map(([provider, list]) => (
            <section key={provider}>
              <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-muted">{provider}</h2>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((m) => (
                  <li key={m.id}>
                    <Link href={`/modelos/${m.slug}`} className="flex h-full flex-col rounded-lg border border-navy-700 bg-navy-900/70 p-5 hover:border-navy-600 hover:bg-navy-900">
                      <span className="font-semibold text-ice">{m.name}{m.version && <span className="font-normal text-muted"> {m.version}</span>}</span>
                      <span className="mt-1 text-xs text-muted">{[m.family, m.platform && `via ${m.platform}`].filter(Boolean).join(" · ") || " "}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Container>
  );
}
