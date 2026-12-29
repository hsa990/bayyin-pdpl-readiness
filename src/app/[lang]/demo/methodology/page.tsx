import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Page } from "@/components/app/shell";
import { Methodology } from "@/components/methodology";
import { getDictionary } from "@/i18n";
import { isLang } from "@/lib/site";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  // Same content as the public page, so that one is canonical.
  return isLang(lang) ? { title: getDictionary(lang).app.nav.methodology, alternates: { canonical: `/${lang}/methodology` } } : {};
}

export default async function MethodologyInDemo({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <Page><Methodology lang={lang} /></Page>;
}
