"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { getBrowserClient } from "@/lib/supabase/browser";

type EventType =
  | "page_view" | "experiment_view" | "prompt_view" | "prompt_copy" | "prompt_download"
  | "material_click" | "play_click" | "repo_click" | "share" | "vote_start" | "login_start";

export interface TrackEvent {
  event_type: EventType;
  entity_type?: "experiment" | "prompt" | "material" | "participant" | "model";
  entity_id?: string;
}

const SESSION_KEY = "vl_sid";
const UTM_KEY = "vl_utm";

// Identificador aleatório por aba/sessão (sessionStorage). Sem cookies de rastreamento e sem fingerprinting.
function sessionId(): string | null {
  try {
    let sid = sessionStorage.getItem(SESSION_KEY);
    if (!sid) {
      sid = crypto.randomUUID();
      sessionStorage.setItem(SESSION_KEY, sid);
    }
    return sid;
  } catch {
    return null;
  }
}

function attribution(): Record<string, string | null> {
  try {
    const stored = sessionStorage.getItem(UTM_KEY);
    if (stored) return JSON.parse(stored);
    const params = new URLSearchParams(window.location.search);
    let ref: string | null = null;
    try {
      const host = document.referrer ? new URL(document.referrer).host : "";
      ref = host && host !== window.location.host ? host.replace(/^www\./, "") : null;
    } catch {
      ref = null;
    }
    const data = {
      p_referrer_host: ref,
      p_utm_source: params.get("utm_source"),
      p_utm_medium: params.get("utm_medium"),
      p_utm_campaign: params.get("utm_campaign"),
      p_utm_content: params.get("utm_content"),
      p_utm_term: params.get("utm_term"),
    };
    sessionStorage.setItem(UTM_KEY, JSON.stringify(data));
    return data;
  } catch {
    return {};
  }
}

export function track(ev: TrackEvent) {
  if (typeof window === "undefined") return;
  if (navigator.doNotTrack === "1") return;
  const sb = getBrowserClient();
  if (!sb) return;
  void sb.rpc("track_event", {
    p_event_type: ev.event_type,
    p_path: window.location.pathname.slice(0, 300),
    p_entity_type: ev.entity_type ?? null,
    p_entity_id: ev.entity_id ?? null,
    p_session_id: sessionId(),
    ...attribution(),
  });
}

export function PageViewTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname?.startsWith("/admin")) return;
    track({ event_type: "page_view" });
  }, [pathname]);
  return null;
}

export function EntityViewTracker({ type, id }: { type: "experiment" | "prompt"; id: string }) {
  useEffect(() => {
    track({ event_type: type === "experiment" ? "experiment_view" : "prompt_view", entity_type: type, entity_id: id });
  }, [type, id]);
  return null;
}

/** Link externo que registra o clique (jogo, repositório, material). */
export function TrackedLink({
  href, event, entityType, entityId, className, children, ariaLabel,
}: {
  href: string; event: EventType; entityType?: TrackEvent["entity_type"]; entityId?: string;
  className?: string; children: React.ReactNode; ariaLabel?: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      aria-label={ariaLabel}
      onClick={() => track({ event_type: event, entity_type: entityType, entity_id: entityId })}
    >
      {children}
    </a>
  );
}
