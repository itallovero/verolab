import { Markdown } from "@/components/ui/markdown";
import { Container, Eyebrow } from "@/components/ui/primitives";

export function StaticPage({ eyebrow, title, intro, body, extra, children }: {
  eyebrow: string; title: string; intro?: string; body?: string; extra?: string; children?: React.ReactNode;
}) {
  return (
    <Container className="max-w-3xl py-12 sm:py-16">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ice sm:text-4xl">{title}</h1>
      {intro && <p className="mt-4 text-lg text-muted">{intro}</p>}
      {body && <Markdown className="mt-8">{body}</Markdown>}
      {extra && <Markdown className="mt-8 border-t border-navy-700/60 pt-8">{extra}</Markdown>}
      {children}
    </Container>
  );
}
