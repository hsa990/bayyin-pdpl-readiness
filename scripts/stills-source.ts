import { createSeed } from "@/domain/seed";
import type { Lang } from "@/domain/text";
import { getDictionary } from "@/i18n";
import { BRAND } from "@/lib/site";
import { stormData } from "@/components/marketing/film/storm-data";

/** Namaa's own record, as the landing page reads it. The day is fixed, so the stills do not age. */
export function namaa(lang: Lang) {
  const { status, conclusion } = getDictionary(lang);
  return stormData(createSeed(new Date(2026, 11, 29, 12)), lang, { status, conclusion });
}

/** The words on the picture that is shown when the page is shared. */
export const titleCard = (lang: Lang) => ({ title: getDictionary(lang).landing.heroTitle, brand: BRAND[lang] });

/** Everything that decides what a still looks like: the records, and the code that draws them. When this text changes, the stills are out of date. */
const DRAWN_BY = ["storm.ts", "storm-batch.ts", "storm-math.ts", "storm-papers.ts", "storm-path.ts", "storm-shaders.ts", "storm-word.ts"].map((file) => `src/components/marketing/film/${file}`);
export function stillSource(read: (path: string) => string) {
  const code = DRAWN_BY.map((path) => read(path).replaceAll("\r\n", "\n"));
  return JSON.stringify({ data: [namaa("en"), namaa("ar")], words: [titleCard("en"), titleCard("ar")], code });
}
