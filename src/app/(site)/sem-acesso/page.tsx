import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { Container } from "@/components/ui/primitives";

export const metadata = { title: "Acesso restrito", robots: { index: false } };

export default function NoAccess() {
  return (
    <Container className="max-w-md py-24 text-center">
      <p className="font-mono text-sm text-sky">403</p>
      <h1 className="mt-3 text-2xl font-semibold text-ice">Acesso restrito</h1>
      <p className="mt-2 text-sm text-muted">Sua conta não possui permissão administrativa. O acesso é concedido apenas pelo proprietário da plataforma.</p>
      <Link href="/" className={buttonClass("primary", "md", "mt-6")}>Voltar ao início</Link>
    </Container>
  );
}
