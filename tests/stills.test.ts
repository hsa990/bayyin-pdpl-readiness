import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { STILL_NAMES } from "@/components/marketing/film/world";
import { stillSource } from "../scripts/stills-source";

const at = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const files = ["en", "ar"].flatMap((lang) => [
  ...["wide", "mid", "tall"].flatMap((shape) => STILL_NAMES.map((name) => `public/hall/${lang}-${shape}-${name}.webp`)),
  `public/hall/${lang}-pad-twenty.webp`,
]);

describe("stills of the hall", () => {
  it("were drawn from the current records, camera, drawing code and words", () => {
    const hash = createHash("sha256").update(stillSource((path) => readFileSync(at(path), "utf8"))).digest("hex");
    expect(hash, "The stills are out of date. Run `node scripts/stills.mjs`.").toBe(readFileSync(at("tests/stills.hash"), "utf8").trim());
  });

  it("exist for every pose, language and window shape", () => {
    expect(files.filter((f) => !existsSync(at(f)))).toEqual([]);
  });

  it("keep the first picture light", () => {
    for (const file of files.filter((f) => f.endsWith("-hall.webp"))) expect(statSync(at(file)).size, file).toBeLessThanOrEqual(80 * 1024);
  });
});
