import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const SEED_COOKIE = "vl_seed";

// Renova a sessão do Supabase (cookies) a cada requisição de página.
// A autorização real acontece no servidor (getUser/RPC) e no banco (RLS).
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  // Semente aleatória de sessão para ordenar participantes de forma imparcial (cookie funcional, sem rastreamento).
  const newSeed = request.cookies.get(SEED_COOKIE) ? null : crypto.randomUUID();
  if (newSeed) request.cookies.set(SEED_COOKIE, newSeed);
  const withSeed = (res: NextResponse) => {
    if (newSeed) res.cookies.set(SEED_COOKIE, newSeed, { httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", path: "/" });
    return res;
  };

  let response = NextResponse.next({ request });
  if (!url || !key) return withSeed(response);

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // Não inserir código entre a criação do cliente e getClaims().
  const { data } = await supabase.auth.getClaims();

  if (request.nextUrl.pathname.startsWith("/admin") && !data?.claims) {
    const login = request.nextUrl.clone();
    login.pathname = "/entrar";
    login.search = `?next=${encodeURIComponent(request.nextUrl.pathname)}`;
    return withSeed(NextResponse.redirect(login));
  }

  return withSeed(response);
}

export const config = {
  matcher: [
    // Ignora arquivos estáticos, imagens e metadados
    "/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|opengraph-image|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|txt|xml)$).*)",
  ],
};
