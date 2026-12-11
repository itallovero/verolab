import type { Metadata } from "next";
import { StaticPage } from "@/components/site/static-page";
import { PRIVACY_MD } from "@/content/pages";
import { getSettings } from "@/lib/data/settings";

export const revalidate = 60;
export const metadata: Metadata = { title: "Política de privacidade", alternates: { canonical: "/privacidade" } };

export default async function PrivacyPage() {
  const s = await getSettings();
  const contact = s.contactEmail ? `\n\n## Contato\n\n${s.contactEmail}` : "\n\n## Contato\n\nUse o canal indicado na página Sobre.";
  return <StaticPage eyebrow="Institucional" title="Política de privacidade" body={PRIVACY_MD + contact} extra={s.privacyExtra} />;
}
