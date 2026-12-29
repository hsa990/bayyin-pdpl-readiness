import type { Metadata } from "next";
import { Dashboard } from "@/components/app/dashboard";
import { getDictionary } from "@/i18n";
import { isLang } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return isLang(lang) ? { title: getDictionary(lang).app.nav.dashboard } : {};
}

export default function Page() {
  return <Dashboard />;
}
