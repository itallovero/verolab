import "server-only";
import { cache } from "react";
import { getPublicClient } from "@/lib/supabase/server";
import type { SocialLink } from "@/lib/types";

export interface SiteSettings {
  name: string;
  tagline: string;
  description: string;
  logoUrl: string | null;
  ogImageUrl: string | null;
  contactEmail: string | null;
  socialLinks: SocialLink[];
  homeSections: { featured: boolean; recent: boolean; prompts: boolean; ranking: boolean };
  pollDefaultDurationDays: number;
  methodologyExtra: string;
  privacyExtra: string;
  termsExtra: string;
  about: string;
}

export const DEFAULT_SETTINGS: SiteSettings = {
  name: "VERO LAB",
  tagline: "Nós testamos. Você decide.",
  description:
    "Experimentos reais com inteligência artificial. Explore os resultados, acesse as evidências e participe das decisões.",
  logoUrl: null,
  ogImageUrl: null,
  contactEmail: null,
  socialLinks: [],
  homeSections: { featured: true, recent: true, prompts: true, ranking: true },
  pollDefaultDurationDays: 7,
  methodologyExtra: "",
  privacyExtra: "",
  termsExtra: "",
  about: "",
};

const MAP: Record<string, keyof SiteSettings> = {
  "site.name": "name",
  "site.tagline": "tagline",
  "site.description": "description",
  "site.logo_url": "logoUrl",
  "site.og_image_url": "ogImageUrl",
  "site.contact_email": "contactEmail",
  "site.social_links": "socialLinks",
  "home.sections": "homeSections",
  "polls.default_duration_days": "pollDefaultDurationDays",
  "pages.methodology_extra": "methodologyExtra",
  "pages.privacy_extra": "privacyExtra",
  "pages.terms_extra": "termsExtra",
  "pages.about": "about",
};

export const getSettings = cache(async (): Promise<SiteSettings> => {
  const sb = getPublicClient();
  if (!sb) return DEFAULT_SETTINGS;
  const { data, error } = await sb.from("platform_settings").select("key, value").eq("is_public", true);
  if (error || !data) return DEFAULT_SETTINGS;
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const row of data) {
    const k = MAP[row.key as string];
    if (k && row.value !== null && row.value !== "") out[k] = row.value;
  }
  const s = out as unknown as SiteSettings;
  s.homeSections = { ...DEFAULT_SETTINGS.homeSections, ...(s.homeSections ?? {}) };
  s.socialLinks = Array.isArray(s.socialLinks) ? s.socialLinks.filter((l) => /^https:\/\//.test(l?.url ?? "")) : [];
  return s;
});
