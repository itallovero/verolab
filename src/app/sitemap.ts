import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/env";
import { listAllPublishedSlugs } from "@/lib/data/experiments";
import { listAllPromptSlugs } from "@/lib/data/prompts";
import { listAllModelSlugs } from "@/lib/data/models";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [exps, prompts, models] = await Promise.all([listAllPublishedSlugs(), listAllPromptSlugs(), listAllModelSlugs()]);
  const statics = ["", "/experimentos", "/prompts", "/ranking", "/modelos", "/metodologia", "/sobre", "/privacidade", "/termos"];
  return [
    ...statics.map((p) => ({ url: `${SITE_URL}${p}`, changeFrequency: "daily" as const, priority: p === "" ? 1 : 0.7 })),
    ...exps.map((e) => ({ url: `${SITE_URL}/experimentos/${e.slug}`, lastModified: e.updated_at, priority: 0.9 })),
    ...prompts.map((p) => ({ url: `${SITE_URL}/prompts/${p.slug}`, lastModified: p.updated_at, priority: 0.6 })),
    ...models.map((m) => ({ url: `${SITE_URL}/modelos/${m.slug}`, lastModified: m.updated_at, priority: 0.5 })),
  ];
}
