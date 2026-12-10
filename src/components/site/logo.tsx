import Link from "next/link";

export function LogoMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="0.75" y="0.75" width="22.5" height="22.5" rx="5" stroke="#2563EB" strokeWidth="1.5" />
      <path d="M6.5 7L12 17.5L17.5 7" stroke="#F1F5FF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="12" cy="7" r="1.4" fill="#60A5FA" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="group inline-flex items-center gap-2.5" aria-label="VERO LAB — página inicial">
      <LogoMark />
      <span className="text-[15px] font-semibold tracking-[0.08em] text-ice">
        VERO<span className="text-sky"> LAB</span>
      </span>
    </Link>
  );
}
