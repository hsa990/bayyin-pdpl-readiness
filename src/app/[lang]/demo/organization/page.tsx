import type { Metadata } from "next";
import { Organization } from "@/components/app/organization";
import { getDictionary } from "@/i18n";
import { isLang } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return isLang(lang) ? { title: getDictionary(lang).app.nav.organization } : {};
}

export default function Page() {
  return <Organization />;
}
