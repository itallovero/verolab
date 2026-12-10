import Link from "next/link";
import { Search, UserRound } from "lucide-react";
import { Container } from "@/components/ui/primitives";
import { Logo } from "@/components/site/logo";
import { MobileMenu } from "@/components/site/mobile-menu";
import { NavLinks } from "@/components/site/nav-links";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-navy-700/70 bg-navy-950/85 backdrop-blur-md supports-[backdrop-filter]:bg-navy-950/70">
      <Container className="flex h-14 items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          <Logo />
          <nav aria-label="Principal" className="hidden lg:block">
            <NavLinks />
          </nav>
        </div>
        <div className="flex items-center gap-1">
          <Link
            href="/experimentos#busca"
            className="hidden h-9 w-9 items-center justify-center rounded-md text-muted transition-colors hover:bg-navy-800 hover:text-ice sm:inline-flex"
            aria-label="Buscar experimentos"
          >
            <Search size={17} />
          </Link>
          <Link
            href="/conta"
            className="hidden h-9 items-center gap-2 rounded-md px-3 text-sm text-muted transition-colors hover:bg-navy-800 hover:text-ice sm:inline-flex"
          >
            <UserRound size={16} aria-hidden />
            Minha conta
          </Link>
          <MobileMenu />
        </div>
      </Container>
    </header>
  );
}
