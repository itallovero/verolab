"use client";
import { Check, Share2 } from "lucide-react";
import { useState } from "react";
import { track } from "@/components/site/tracker";

export function ShareButton({
  url, title, label = "Compartilhar", className = "", entity,
}: { url: string; title: string; label?: string; className?: string; entity?: { type: "experiment" | "prompt"; id: string } }) {
  const [done, setDone] = useState(false);
  async function onClick() {
    const absolute = url.startsWith("http") ? url : `${window.location.origin}${url}`;
    try {
      if (navigator.share) {
        await navigator.share({ title, url: absolute });
      } else {
        await navigator.clipboard.writeText(absolute);
        setDone(true);
        setTimeout(() => setDone(false), 2200);
      }
      track({ event_type: "share", entity_type: entity?.type, entity_id: entity?.id });
    } catch {
      /* usuário cancelou */
    }
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-9 items-center gap-2 rounded-md border border-navy-700 bg-navy-900 px-3 text-[13px] font-medium text-ice transition-colors hover:border-navy-600 hover:bg-navy-800 ${className}`}
    >
      {done ? <Check size={15} aria-hidden /> : <Share2 size={15} aria-hidden />}
      {done ? "Link copiado" : label}
    </button>
  );
}
