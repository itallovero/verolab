import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-24 text-center">
      <p className="font-mono text-sm text-sky">404</p>
      <h1 className="mt-3 text-2xl font-semibold text-ice">Página não encontrada</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">O conteúdo pode ter sido movido ou ainda não foi publicado.</p>
      <Link href="/" className={buttonClass("primary", "md", "mt-6")}>Voltar ao início</Link>
    </main>
  );
}
