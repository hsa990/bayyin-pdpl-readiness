import type { Metadata } from "next";
import { EvidenceLibrary } from "@/components/app/evidence";
import { getDictionary } from "@/i18n";
import { isLang } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return isLang(lang) ? { title: getDictionary(lang).app.nav.evidence } : {};
}

export default function Page() {
  return <EvidenceLibrary />;
}
