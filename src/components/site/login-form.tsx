"use client";
import { CircleAlert, Mail } from "lucide-react";
import { useState } from "react";
import { getBrowserClient } from "@/lib/supabase/browser";
import { track } from "@/components/site/tracker";
import { buttonClass } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export function LoginForm({ next, inApp }: { next: string; inApp: boolean }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [stage, setStage] = useState<"start" | "sent">("start");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const sb = getBrowserClient();
  const callback = (path: string) => `${window.location.origin}${path}?next=${encodeURIComponent(next)}`;

  async function google() {
    if (!sb) return;
    setBusy(true);
    setError(null);
    track({ event_type: "login_start" });
    const { error: e } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: callback("/auth/callback") } });
    if (e) {
      setError("Não foi possível iniciar o login com Google.");
      setBusy(false);
    }
  }

  async function sendEmail(ev: React.FormEvent) {
    ev.preventDefault();
    if (!sb) return;
    setBusy(true);
    setError(null);
    track({ event_type: "login_start" });
    const { error: e } = await sb.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: callback("/auth/confirm"), shouldCreateUser: true } });
    setBusy(false);
    if (e) {
      setError(e.status === 429 ? "Muitas tentativas. Aguarde alguns minutos e tente novamente." : "Não foi possível enviar o e-mail. Verifique o endereço.");
      return;
    }
    setStage("sent");
  }

  async function verifyCode(ev: React.FormEvent) {
    ev.preventDefault();
    if (!sb) return;
    setBusy(true);
    setError(null);
    const { error: e } = await sb.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    setBusy(false);
    if (e) {
      setError("Código inválido ou expirado.");
      return;
    }
    window.location.assign(next);
  }

  return (
    <div className="mt-8 space-y-6">
      {inApp && (
        <div className="rounded-lg border border-warning/30 bg-warning/10 p-4 text-sm text-amber-100">
          <p className="flex items-center gap-2 font-medium"><CircleAlert size={16} aria-hidden /> Você está no navegador interno de um app</p>
          <p className="mt-1.5 text-amber-100/80">
            O Google pode bloquear o login aqui. Abra esta página no navegador do celular (menu ••• → &quot;Abrir no navegador&quot;) ou use o acesso por e-mail com código abaixo.
          </p>
          <div className="mt-3"><CopyButton text={typeof window !== "undefined" ? window.location.href : ""} label="Copiar link da página" /></div>
        </div>
      )}

      <button type="button" onClick={google} disabled={busy || !sb} className={buttonClass("secondary", "lg", "w-full bg-ice/95 text-navy-950 hover:bg-ice border-transparent")}>
        <GoogleIcon /> Continuar com Google
      </button>

      <div className="flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-navy-700" /> ou <span className="h-px flex-1 bg-navy-700" /></div>

      {stage === "start" ? (
        <form onSubmit={sendEmail} className="space-y-3">
          <label className="block text-sm text-ice" htmlFor="email">E-mail</label>
          <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="field h-11" placeholder="voce@exemplo.com" />
          <button type="submit" disabled={busy} className={buttonClass("primary", "lg", "w-full")}><Mail size={16} aria-hidden /> Receber link e código</button>
        </form>
      ) : (
        <form onSubmit={verifyCode} className="space-y-3">
          <p className="text-sm text-muted">Enviamos um link e um código para <strong className="text-ice">{email}</strong>. Clique no link ou digite o código aqui.</p>
          <label className="block text-sm text-ice" htmlFor="code">Código recebido</label>
          <input id="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" required value={code} onChange={(e) => setCode(e.target.value)} className="field h-11 font-mono tracking-[0.3em]" />
          <button type="submit" disabled={busy} className={buttonClass("primary", "lg", "w-full")}>Confirmar código</button>
          <button type="button" onClick={() => setStage("start")} className="w-full text-center text-sm text-muted hover:text-ice">Usar outro e-mail</button>
        </form>
      )}

      {error && <p className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-red-200" role="alert">{error}</p>}
      <p className="text-xs text-muted">Ao entrar, você concorda com os <a className="text-sky underline" href="/termos">termos</a> e a <a className="text-sky underline" href="/privacidade">política de privacidade</a>.</p>
    </div>
  );
}
