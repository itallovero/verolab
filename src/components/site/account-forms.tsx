"use client";
import { useActionState } from "react";
import { requestDeletionAction, updateDisplayNameAction } from "@/app/actions/account";
import { buttonClass } from "@/components/ui/button";

export function DisplayNameForm({ current }: { current: string }) {
  const [state, action, pending] = useActionState(updateDisplayNameAction, null);
  return (
    <form action={action} className="flex flex-col gap-2 sm:flex-row">
      <label className="sr-only" htmlFor="display_name">Nome de exibição</label>
      <input id="display_name" name="display_name" defaultValue={current} maxLength={80} className="field h-10" placeholder="Nome (opcional, nunca exibido publicamente)" />
      <button className={buttonClass("secondary", "md", "h-10")} disabled={pending}>Salvar</button>
      {state && <p className={`text-sm ${state.ok ? "text-green-300" : "text-red-300"}`} role="status">{state.message}</p>}
    </form>
  );
}

export function DeletionForm({ pending: hasPending }: { pending: boolean }) {
  const [state, action, pending] = useActionState(requestDeletionAction, null);
  if (hasPending || state?.ok) {
    return <p className="rounded-md border border-navy-700 bg-navy-950/60 p-3 text-sm text-muted" role="status">Há uma solicitação de exclusão em andamento para esta conta.</p>;
  }
  return (
    <form action={action} className="space-y-3" onSubmit={(e) => { if (!confirm("Confirmar a solicitação de exclusão dos seus dados?")) e.preventDefault(); }}>
      <label className="block text-sm text-muted" htmlFor="note">Observação (opcional)</label>
      <textarea id="note" name="note" maxLength={1000} className="field" />
      <button className={buttonClass("danger", "md")} disabled={pending}>Solicitar exclusão dos dados</button>
      {state && !state.ok && <p className="text-sm text-red-300" role="alert">{state.message}</p>}
    </form>
  );
}
