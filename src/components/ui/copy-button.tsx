"use client";
import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { track } from "@/components/site/tracker";

/** Copia exatamente o texto recebido, sem qualquer transformação. */
export function CopyButton({
  text, label = "Copiar", copiedLabel = "Copiado", className = "", event,
}: { text: string; label?: string; copiedLabel?: string; className?: string; event?: Parameters<typeof track>[0] }) {
  const [state, setState] = useState<"idle" | "copied" | "error">("idle");
  async function onClick() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
      if (event) track(event);
    } catch {
      // Fallback para navegadores internos sem Clipboard API
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      setState(ok ? "copied" : "error");
      if (ok && event) track(event);
    }
    setTimeout(() => setState("idle"), 2200);
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-9 items-center gap-2 rounded-md border px-3 text-[13px] font-medium transition-colors ${
        state === "copied"
          ? "border-success/40 bg-success/10 text-green-300"
          : state === "error"
            ? "border-danger/40 bg-danger/10 text-red-300"
            : "border-navy-700 bg-navy-900 text-ice hover:border-navy-600 hover:bg-navy-800"
      } ${className}`}
      aria-live="polite"
    >
      {state === "copied" ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
      {state === "copied" ? copiedLabel : state === "error" ? "Não foi possível copiar" : label}
    </button>
  );
}
