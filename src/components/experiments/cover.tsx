/* eslint-disable @next/next/no-img-element */
import { LogoMark } from "@/components/site/logo";

/**
 * Capa do experimento. Sem imagem real disponível, usa uma composição tipográfica neutra
 * (nunca imagens de jogos comerciais ou ilustrações artificiais).
 */
export function ExperimentCover({
  code, title, coverUrl, coverAlt, participants = [], size = "card", priority = false,
}: {
  code: string; title: string; coverUrl: string | null; coverAlt?: string | null;
  participants?: string[]; size?: "card" | "hero"; priority?: boolean;
}) {
  const aspect = size === "hero" ? "aspect-[16/9] sm:aspect-[21/9]" : "aspect-[16/9]";
  if (coverUrl) {
    return (
      <div className={`relative overflow-hidden bg-navy-800 ${aspect}`}>
        <img
          src={coverUrl}
          alt={coverAlt || `Capa de ${code}: ${title}`}
          className="h-full w-full object-cover"
          loading={priority ? "eager" : "lazy"}
          decoding="async"
        />
      </div>
    );
  }
  return (
    <div className={`relative overflow-hidden border-b border-navy-700/60 bg-navy-900 ${aspect}`} role="img" aria-label={`Capa tipográfica de ${code}`}>
      <div className="bg-grid absolute inset-0 opacity-70" aria-hidden />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgb(37_99_235/0.18),transparent_60%)]" aria-hidden />
      <div className="relative flex h-full flex-col justify-between p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs tracking-[0.14em] text-sky">{code}</span>
          <LogoMark size={18} />
        </div>
        {participants.length > 0 ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {participants.map((p, i) => (
              <span key={p} className="flex items-center gap-3">
                {i > 0 && <span className="text-navy-600" aria-hidden>/</span>}
                <span className={`${size === "hero" ? "text-lg sm:text-2xl" : "text-[15px]"} font-medium tracking-tight text-ice/90`}>{p}</span>
              </span>
            ))}
          </div>
        ) : (
          <span className={`${size === "hero" ? "text-xl sm:text-3xl" : "text-base"} line-clamp-2 font-medium tracking-tight text-ice/90`}>{title}</span>
        )}
      </div>
    </div>
  );
}
