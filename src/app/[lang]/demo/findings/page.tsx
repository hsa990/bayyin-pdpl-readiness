import type { Metadata } from "next";
import { Findings } from "@/components/app/findings";
import { getDictionary } from "@/i18n";
import { isLang } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return isLang(lang) ? { title: getDictionary(lang).app.nav.findings } : {};
}

export default function Page() {
  return <Findings />;
}
