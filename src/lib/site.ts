import type { Lang, Localized } from "@/domain/text";

/** Working product name. Change it here and it changes everywhere, including the PDF. */
export const BRAND: Localized = { en: "BAYYIN", ar: "بيّن" };
export const REPO_URL = "https://github.com/hsa990/bayyin-pdpl-readiness";
export const OWNER_URL = "https://github.com/hsa990";

export const LANGS = ["en", "ar"] as const satisfies readonly Lang[];
export const isLang = (v: string): v is Lang => v === "en" || v === "ar";
export const dirOf = (lang: Lang) => (lang === "ar" ? "rtl" : "ltr");

export const siteUrl = () => {
  const host = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (!host) return "http://localhost:3000";
  return host.startsWith("http") ? host : `https://${host}`;
};
