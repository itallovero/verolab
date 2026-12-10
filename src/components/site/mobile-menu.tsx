"use client";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { NavLinks } from "@/components/site/nav-links";

export function MobileMenu() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);
  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="mobile-nav"
        aria-label={open ? "Fechar menu" : "Abrir menu"}
        className="inline-flex h-10 w-10 items-center justify-center rounded-md text-ice hover:bg-navy-800"
      >
        {open ? <X size={20} /> : <Menu size={20} />}
      </button>
      {open && (
        <div id="mobile-nav" className="fixed inset-x-0 top-14 bottom-0 z-50 animate-fade-in overflow-y-auto bg-navy-950 px-5 pb-10">
          <nav aria-label="Menu móvel">
            <NavLinks vertical onNavigate={() => setOpen(false)} />
          </nav>
          <div className="mt-6 grid gap-3">
            <Link href="/conta" onClick={() => setOpen(false)} className="flex h-12 items-center justify-center rounded-md border border-navy-700 bg-navy-900 text-sm text-ice">
              Minha conta
            </Link>
            <Link href="/experimentos" onClick={() => setOpen(false)} className="flex h-12 items-center justify-center rounded-md bg-royal text-sm font-medium text-white">
              Explorar experimentos
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
