import type { Metadata } from "next";
import { StaticPage } from "@/components/site/static-page";
import { METHODOLOGY_MD } from "@/content/pages";
import { getSettings } from "@/lib/data/settings";

export const revalidate = 60;
export const metadata: Metadata = { title: "Metodologia", description: "Como o VERO LAB conduz experimentos, votações e o ranking da comunidade.", alternates: { canonical: "/metodologia" } };

export default async function MethodologyPage() {
  const s = await getSettings();
  return <StaticPage eyebrow="Transparência" title="Metodologia" intro="Regras públicas para experimentos, votações, resultados e ranking." body={METHODOLOGY_MD.replace(/ \{#\w+\}/g, "")} extra={s.methodologyExtra} />;
}
