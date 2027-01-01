import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FRAMES, stillFile, STILLS } from "@/components/marketing/film/storm-path";
import { LANGS } from "@/lib/site";
import { stillSource } from "../scripts/stills-source";

const at = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const files = LANGS.flatMap((lang) => FRAMES.flatMap(({ name: frame }) => STILLS.map((name) => `public${stillFile(lang, frame, name)}`)));

describe("stills of the story", () => {
  it("were drawn from the current records, camera, drawing code and words", () => {
    const hash = createHash("sha256").update(stillSource((path) => readFileSync(at(path), "utf8"))).digest("hex");
    expect(hash, "The stills are out of date. Run `node scripts/stills.mjs`.").toBe(readFileSync(at("tests/stills.hash"), "utf8").trim());
  });

  it("exist for every part, language and window shape, and no others do", () => {
    expect(files.filter((f) => !existsSync(at(f)))).toEqual([]);
    expect(readdirSync(at("public/storm"))).toHaveLength(files.length);
  });

  it("keep the first picture light", () => {
    for (const file of files.filter((f) => f.endsWith("-hero.webp"))) expect(statSync(at(file)).size, file).toBeLessThanOrEqual(120 * 1024);
  });
});
