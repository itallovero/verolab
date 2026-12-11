import type { Metadata } from "next";
import { StaticPage } from "@/components/site/static-page";
import { TERMS_MD } from "@/content/pages";
import { getSettings } from "@/lib/data/settings";

export const revalidate = 60;
export const metadata: Metadata = { title: "Termos de utilização", alternates: { canonical: "/termos" } };

export default async function TermsPage() {
  const s = await getSettings();
  return <StaticPage eyebrow="Institucional" title="Termos de utilização" body={TERMS_MD} extra={s.termsExtra} />;
}
