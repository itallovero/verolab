import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { SITE_URL } from "@/lib/env";
import { getSettings } from "@/lib/data/settings";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: `${s.name} — ${s.tagline}`, template: `%s · ${s.name}` },
    description: s.description,
    applicationName: s.name,
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      siteName: s.name,
      title: `${s.name} — ${s.tagline}`,
      description: s.description,
      ...(s.ogImageUrl ? { images: [s.ogImageUrl] } : {}),
    },
    twitter: { card: "summary_large_image", title: `${s.name} — ${s.tagline}`, description: s.description },
  };
}

export const viewport: Viewport = {
  themeColor: "#060D1B",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${GeistSans.variable} ${GeistMono.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-royal focus:px-3 focus:py-2 focus:text-sm">
          Pular para o conteúdo
        </a>
        {children}
      </body>
    </html>
  );
}
