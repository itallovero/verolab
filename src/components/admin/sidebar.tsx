"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BarChart3, Boxes, Cpu, FileText, FlaskConical, History, LayoutDashboard, Menu, Settings, Users, Vote, X, Download, ExternalLink } from "lucide-react";
import { Logo } from "@/components/site/logo";

const ITEMS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/experimentos", label: "Experimentos", icon: FlaskConical },
  { href: "/admin/prompts", label: "Prompts", icon: FileText },
  { href: "/admin/materiais", label: "Materiais", icon: Boxes },
  { href: "/admin/votacoes", label: "Votações", icon: Vote },
  { href: "/admin/modelos", label: "Modelos e categorias", icon: Cpu },
  { href: "/admin/usuarios", label: "Usuários", icon: Users },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/admin/auditoria", label: "Auditoria", icon: History },
  { href: "/admin/exportar", label: "Exportar e backup", icon: Download },
  { href: "/admin/configuracoes", label: "Configurações", icon: Settings },
];

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <ul className="space-y-0.5">
      {ITEMS.map(({ href, label, icon: Icon }) => {
        const active = href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
        return (
          <li key={href}>
            <Link href={href} onClick={onNavigate} aria-current={active ? "page" : undefined}
              className={`flex h-9 items-center gap-2.5 rounded-md px-3 text-sm transition-colors ${active ? "bg-navy-800 text-ice" : "text-muted hover:bg-navy-800/60 hover:text-ice"}`}>
              <Icon size={16} aria-hidden /> {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function AdminSidebar({ email, role }: { email: string; role: string }) {
  const [open, setOpen] = useState(false);
  const footer = (
    <div className="space-y-2 border-t border-navy-700 p-4 text-xs text-muted">
      <p className="truncate" title={email}>{email}</p>
      <p>Papel: <span className="text-sky">{role.toUpperCase()}</span></p>
      <Link href="/" className="inline-flex items-center gap-1 text-sky hover:underline">Ver site <ExternalLink size={11} aria-hidden /></Link>
    </div>
  );
  return (
    <>
      <div className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-navy-700 bg-navy-950/90 px-4 backdrop-blur lg:hidden">
        <Logo />
        <button onClick={() => setOpen((v) => !v)} aria-label="Menu administrativo" aria-expanded={open} className="inline-flex h-10 w-10 items-center justify-center rounded-md text-ice hover:bg-navy-800">
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
      {open && (
        <div className="fixed inset-x-0 top-14 bottom-0 z-40 overflow-y-auto bg-navy-950 p-3 lg:hidden">
          <NavList onNavigate={() => setOpen(false)} />
          {footer}
        </div>
      )}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-navy-700 bg-navy-900/50 lg:flex">
        <div className="flex h-14 items-center gap-2 border-b border-navy-700 px-4"><Logo /><span className="rounded-sm border border-navy-700 px-1.5 text-[10px] uppercase tracking-wider text-muted">Admin</span></div>
        <nav className="flex-1 overflow-y-auto p-3" aria-label="Administração"><NavList /></nav>
        {footer}
      </aside>
    </>
  );
}
