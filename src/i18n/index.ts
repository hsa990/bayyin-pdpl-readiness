import type { Lang } from "@/domain/text";
import { ar } from "./ar";
import { en, type Dictionary } from "./en";

const DICTIONARIES: Record<Lang, Dictionary> = { en, ar };
export const getDictionary = (lang: Lang) => DICTIONARIES[lang];
export type { Dictionary };
