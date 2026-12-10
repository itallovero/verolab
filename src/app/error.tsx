"use client";
import { buttonClass } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-24 text-center">
      <p className="font-mono text-sm text-danger">Erro</p>
      <h1 className="mt-3 text-2xl font-semibold text-ice">Algo deu errado</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">Não foi possível carregar esta página agora. Tente novamente em instantes.</p>
      <button onClick={reset} className={buttonClass("primary", "md", "mt-6")}>Tentar novamente</button>
    </main>
  );
}
