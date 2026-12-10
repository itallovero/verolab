import Link from "next/link";
import { Container } from "@/components/ui/primitives";
import { Logo } from "@/components/site/logo";
import type { SiteSettings } from "@/lib/data/settings";
import { isSupabaseConfigured } from "@/lib/env";

const SOCIAL_LABEL: Record<string, string> = {
  instagram: "Instagram", youtube: "YouTube", tiktok: "TikTok", x: "X", twitter: "X", linkedin: "LinkedIn", github: "GitHub", threads: "Threads",
};

export function SiteFooter({ settings }: { settings: SiteSettings }) {
  return (
    <footer className="mt-24 border-t border-navy-700/70 bg-navy-900/40">
      <Container className="grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-sm text-sm text-muted">{settings.description}</p>
          <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.16em] text-sky">{settings.tagline}</p>
        </div>
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted">Plataforma</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link className="text-ice/85 hover:text-ice" href="/experimentos">Experimentos</Link></li>
            <li><Link className="text-ice/85 hover:text-ice" href="/prompts">Prompts</Link></li>
            <li><Link className="text-ice/85 hover:text-ice" href="/ranking">Ranking da comunidade</Link></li>
            <li><Link className="text-ice/85 hover:text-ice" href="/metodologia">Metodologia</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted">Institucional</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link className="text-ice/85 hover:text-ice" href="/sobre">Sobre e contato</Link></li>
            <li><Link className="text-ice/85 hover:text-ice" href="/privacidade">Política de privacidade</Link></li>
            <li><Link className="text-ice/85 hover:text-ice" href="/termos">Termos de utilização</Link></li>
            <li><Link className="text-ice/85 hover:text-ice" href="/conta#exclusao">Exclusão de dados</Link></li>
            {settings.socialLinks.map((l) => (
              <li key={l.url}>
                <a className="text-ice/85 hover:text-ice" href={l.url} target="_blank" rel="noopener noreferrer">
                  {l.title || SOCIAL_LABEL[l.platform] || l.platform}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </Container>
      <Container className="flex flex-col gap-2 border-t border-navy-700/60 py-6 text-xs text-muted sm:flex-row sm:justify-between">
        <p>VERO LAB · Uma iniciativa de Itallo Vero.</p>
        {!isSupabaseConfigured && <p className="text-warning">Ambiente local sem banco conectado.</p>}
      </Container>
    </footer>
  );
}
