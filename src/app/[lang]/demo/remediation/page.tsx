import type { Metadata } from "next";
import { Remediation } from "@/components/app/remediation";
import { getDictionary } from "@/i18n";
import { isLang } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return isLang(lang) ? { title: getDictionary(lang).app.nav.remediation } : {};
}

export default function Page() {
  return <Remediation />;
}
