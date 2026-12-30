import * as shaders from "@/components/marketing/film/shaders";
import { cameraAt, barEnd, COUNT, leafOn, light, LINTELS, POSE, poseAt, buildPoses, slitHeight, slitOpen, amberOn, SLOPE, STILL_TIME, type SlabRecord } from "@/components/marketing/film/world";
import { QUESTIONS } from "@/domain/questions";
import { createSeed } from "@/domain/seed";
import { deriveStatus } from "@/domain/status";
import type { Lang } from "@/domain/text";
import { getDictionary } from "@/i18n";
import { BRAND } from "@/lib/site";

/** Namaa's own record, as the landing page reads it. */
export function namaaRecords(): SlabRecord[] {
  const seed = createSeed(new Date());
  const rank = { high: 0, medium: 1, low: 2 };
  return QUESTIONS.map((q) => {
    const response = seed.responses.find((r) => r.questionId === q.id)!;
    const open = seed.findings.filter((f) => f.questionId === q.id && f.status !== "resolved" && f.type !== "not-applicable");
    return {
      status: deriveStatus(response),
      evidence: response.evidenceIds.length > 0,
      priority: open.length ? Math.min(...open.map((f) => rank[f.priority])) : null,
    };
  });
}

export const etchingsIn = (lang: Lang) => QUESTIONS.map((q) => ({ id: q.id, text: q.question[lang] }));

/** The words on the picture that is shown when the page is shared. */
export const titleCard = (lang: Lang) => {
  const { heroTitle, heroBody } = getDictionary(lang).landing;
  return { title: heroTitle, lead: heroBody, brand: BRAND[lang] };
};

/** Read as text, because geometry, lettering and the last pass over the picture are decided in there. */
const DRAWN_BY = ["engine.ts", "cinema.ts"].map((file) => `src/components/marketing/film/${file}`);

/** Everything that decides what a still looks like. When this text changes, the stills are out of date. */
export function stillSource(read: (path: string) => string) {
  const records = namaaRecords();
  const { poses } = buildPoses(records, 1);
  const each = <T,>(f: (i: number) => T) => Array.from({ length: COUNT }, (_, i) => f(i));
  const hall = Object.values(POSE).map((s) => ({
    cameras: Object.values(cameraAt).map((camera) => camera(s, 1)),
    light: Object.values(light).map((f) => f(s)),
    slabs: each((i) => [poseAt(poses[i]!, s, i), slitOpen(s, i), amberOn(s, i), leafOn(s, i)]),
  }));
  const slits = each((i) => [slitHeight(i), barEnd(i), LINTELS[i]]);
  const rounded = (_key: string, v: unknown) => (typeof v === "number" ? Math.round(v * 1e4) / 1e4 : v);
  const code = DRAWN_BY.map((path) => read(path).replaceAll("\r\n", "\n"));
  const text = [etchingsIn("en"), etchingsIn("ar"), titleCard("en"), titleCard("ar")];
  return JSON.stringify({ records, hall, slits, sun: [SLOPE, STILL_TIME], text, shaders: Object.entries(shaders).sort(), code }, rounded);
}
