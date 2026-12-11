"use client";
import { useActionState, useEffect, useRef } from "react";
import { CheckCircle2, CircleAlert } from "lucide-react";
import { buttonClass } from "@/components/ui/button";

export type ActionResult = { ok: boolean; message: string; redirectTo?: string } | null;
type Action = (prev: ActionResult, form: FormData) => Promise<ActionResult>;

/**
 * Formulário administrativo com feedback visual, estado de carregamento e confirmação opcional.
 */
export function ActionForm({
  action, children, submitLabel = "Salvar", confirmMessage, variant = "primary", className = "", resetOnSuccess = false, inline = false,
}: {
  action: Action; children?: React.ReactNode; submitLabel?: string; confirmMessage?: string;
  variant?: "primary" | "secondary" | "danger" | "ghost"; className?: string; resetOnSuccess?: boolean; inline?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && state.redirectTo) window.location.assign(state.redirectTo);
    else if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form
      ref={ref}
      action={formAction}
      className={inline ? `inline-flex flex-wrap items-center gap-2 ${className}` : `space-y-4 ${className}`}
      onSubmit={(e) => { if (confirmMessage && !window.confirm(confirmMessage)) e.preventDefault(); }}
    >
      {children}
      <div className={inline ? "contents" : "flex flex-wrap items-center gap-3"}>
        <button type="submit" disabled={pending} className={buttonClass(variant, inline ? "sm" : "md")}>
          {pending ? "Processando…" : submitLabel}
        </button>
        {state && (
          <span role="status" className={`inline-flex items-center gap-1.5 text-sm ${state.ok ? "text-green-300" : "text-red-300"}`}>
            {state.ok ? <CheckCircle2 size={15} aria-hidden /> : <CircleAlert size={15} aria-hidden />} {state.message}
          </span>
        )}
      </div>
    </form>
  );
}
