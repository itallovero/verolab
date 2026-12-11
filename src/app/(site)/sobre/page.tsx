import type { Metadata } from "next";
import { StaticPage } from "@/components/site/static-page";
import { getSettings } from "@/lib/data/settings";

export const revalidate = 60;
export const metadata: Metadata = { title: "Sobre", description: "O VERO LAB é uma iniciativa de Itallo Vero.", alternates: { canonical: "/sobre" } };

const BASE = `
O VERO LAB é a plataforma de experimentos da marca pessoal **Itallo Vero**, dedicada a conteúdos sobre inteligência artificial, tecnologia, desenvolvimento, empreendedorismo e inovação.

Aqui ficam os experimentos mostrados nas redes sociais: competições entre inteligências artificiais, testes de ferramentas, criação de jogos, sites, aplicativos e sistemas, automações, agentes e comparações entre modelos — com os prompts, os códigos, os links e as evidências.

O diferencial é a transparência: nós realizamos os experimentos, disponibilizamos os resultados e as evidências, e a comunidade participa das votações para definir os vencedores.
`;

export default async function AboutPage() {
  const s = await getSettings();
  return (
    <StaticPage eyebrow="Institucional" title="Sobre o VERO LAB" intro={s.tagline} body={s.about || BASE}>
      <section className="mt-10 rounded-lg border border-navy-700 bg-navy-900/60 p-5">
        <h2 className="font-semibold text-ice">Contato</h2>
        {s.contactEmail ? (
          <p className="mt-2 text-sm text-muted">E-mail: <a className="text-sky underline" href={`mailto:${s.contactEmail}`}>{s.contactEmail}</a></p>
        ) : (
          <p className="mt-2 text-sm text-muted">O canal de contato oficial será publicado em breve.</p>
        )}
        {s.socialLinks.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2 text-sm">
            {s.socialLinks.map((l) => <li key={l.url}><a className="text-sky underline" href={l.url} target="_blank" rel="noopener noreferrer">{l.title || l.platform}</a></li>)}
          </ul>
        )}
      </section>
    </StaticPage>
  );
}
