export type Lang = "en" | "ar";
/** Seeded content carries both languages. Anything a visitor types is a plain string and is shown exactly as typed. */
export type Localized = { en: string; ar: string };
export type Text = string | Localized;

export const tx = (value: Text, lang: Lang): string =>
  typeof value === "string" ? value : value[lang];
