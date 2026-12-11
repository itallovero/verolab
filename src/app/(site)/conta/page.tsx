import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogOut, ShieldCheck } from "lucide-react";
import { DeletionForm, DisplayNameForm } from "@/components/site/account-forms";
import { buttonClass } from "@/components/ui/button";
import { Badge, Card, Container, EmptyState, Eyebrow } from "@/components/ui/primitives";
import { getAdminPanelSession, getCurrentUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Minha conta", robots: { index: false } };

export default async function AccountPage() {
  const session = await getCurrentUser();
  if (!session) redirect("/entrar?next=/conta");
  const { sb, user } = session;
  const [{ data: profile }, { data: votes }, { data: deletion }, admin] = await Promise.all([
    sb.from("profiles").select("display_name, created_at").eq("id", user.id).maybeSingle(),
    sb.from("votes").select("id, created_at, status, poll_id, participant_id").order("created_at", { ascending: false }),
    sb.from("data_deletion_requests").select("id, status").in("status", ["pending", "processing"]).maybeSingle(),
    getAdminPanelSession(),
  ]);

  // Detalhes dos votos (experimento e participante) — dados públicos
  const pollIds = [...new Set((votes ?? []).map((v) => v.poll_id))];
  const partIds = [...new Set((votes ?? []).map((v) => v.participant_id))];
  const [{ data: polls }, { data: parts }] = await Promise.all([
    pollIds.length ? sb.from("polls").select("id, experiment:experiments(code, slug, title)").in("id", pollIds) : Promise.resolve({ data: [] }),
    partIds.length ? sb.from("experiment_participants").select("id, model_name, model_version").in("id", partIds) : Promise.resolve({ data: [] }),
  ]);

  return (
    <Container className="max-w-3xl py-12 sm:py-16">
      <Eyebrow>Minha conta</Eyebrow>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight text-ice">Olá{profile?.display_name ? `, ${profile.display_name}` : ""}</h1>
        <form action="/auth/sair" method="post">
          <button className={buttonClass("secondary", "sm")}><LogOut size={14} aria-hidden /> Sair</button>
        </form>
      </div>

      <Card className="mt-8 space-y-4 p-5">
        <h2 className="font-semibold text-ice">Perfil</h2>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-muted">E-mail (privado)</dt><dd className="text-ice">{user.email}</dd></div>
          <div><dt className="text-xs text-muted">Conta criada em</dt><dd className="text-ice">{formatDateTime(profile?.created_at ?? user.created_at)}</dd></div>
        </dl>
        <DisplayNameForm current={profile?.display_name ?? ""} />
        {admin && (
          <p className="flex items-center gap-2 text-sm text-muted">
            <ShieldCheck size={15} className="text-sky" aria-hidden /> Acesso administrativo: <Badge tone="blue">{admin.role}</Badge>
            <Link href="/admin" className="text-sky underline">Abrir painel</Link>
          </p>
        )}
      </Card>

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-ice">Minhas votações</h2>
        {votes && votes.length > 0 ? (
          <ul className="mt-4 divide-y divide-navy-700/60 rounded-lg border border-navy-700">
            {votes.map((v) => {
              const poll = (polls ?? []).find((p) => p.id === v.poll_id) as unknown as { experiment: { code: string; slug: string; title: string } } | undefined;
              const part = (parts ?? []).find((p) => p.id === v.participant_id);
              return (
                <li key={v.id} className="flex flex-col gap-1 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    {poll && <Link href={`/experimentos/${poll.experiment.slug}`} className="text-ice hover:underline"><span className="font-mono text-sky">{poll.experiment.code}</span> {poll.experiment.title}</Link>}
                    <p className="text-xs text-muted">Seu voto: {part ? `${part.model_name}${part.model_version ? ` ${part.model_version}` : ""}` : "—"} · {formatDateTime(v.created_at)}</p>
                  </div>
                  {v.status === "invalidated" && <Badge tone="danger">Invalidado</Badge>}
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="mt-4"><EmptyState title="Você ainda não votou" action={<Link href="/experimentos" className={buttonClass("primary", "sm")}>Ver experimentos</Link>} /></div>
        )}
      </section>

      <section id="exclusao" className="mt-10 scroll-mt-20">
        <h2 className="text-lg font-semibold text-ice">Exclusão de dados</h2>
        <p className="mt-2 text-sm text-muted">
          Você pode solicitar a exclusão dos seus dados pessoais. Votos já contabilizados permanecem apenas como contagem anônima para preservar resultados publicados.
        </p>
        <div className="mt-4"><DeletionForm pending={Boolean(deletion)} /></div>
      </section>
    </Container>
  );
}
