import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/site/login-form";
import { Container, Eyebrow } from "@/components/ui/primitives";
import { getCurrentUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { isInAppBrowser, safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Entrar", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; erro?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (await getCurrentUser()) redirect(next);
  const ua = (await headers()).get("user-agent");
  return (
    <Container className="max-w-md py-14 sm:py-20">
      <Eyebrow>Minha conta</Eyebrow>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight text-ice">Entrar no VERO LAB</h1>
      <p className="mt-2 text-sm text-muted">A conta é usada apenas para votar e gerenciar seus dados. Nome e e-mail nunca são exibidos publicamente.</p>
      {sp.erro && (
        <p className="mt-6 rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-red-200" role="alert">
          Não foi possível concluir o login. Tente novamente ou use o acesso por e-mail.
        </p>
      )}
      {isSupabaseConfigured ? (
        <LoginForm next={next} inApp={isInAppBrowser(ua)} />
      ) : (
        <p className="mt-6 rounded-md border border-warning/30 bg-warning/10 p-3 text-sm text-amber-200">A autenticação ainda não foi configurada neste ambiente.</p>
      )}
    </Container>
  );
}
