import { Film } from "@/components/marketing/film/engine";
import type { Layout, Trial } from "@/components/marketing/film/world";
import type { Lang } from "@/domain/text";
import { etchingsIn, namaaRecords } from "./stills-source";

/** Runs in the browser that stills.mjs opens: one film, moved from pose to pose without ever starting time. */
let film: Film;
let stage = 0;

async function open(lang: Lang, fonts: { display: string; text: string }, layout: Layout) {
  const etchings = etchingsIn(lang);
  const words = etchings.map((e) => e.text).join(" ");
  await Promise.all([document.fonts.load(`300 20px ${fonts.display}`, words + "ABC-01"), document.fonts.load(`400 20px ${fonts.text}`, words)]);
  film = new Film({
    canvas: document.querySelector("canvas")!, records: namaaRecords(), etchings, fonts,
    dir: lang === "ar" ? -1 : 1,
    phone: layout !== "wide",
    stage: () => stage,
    quiet: () => Promise.resolve(),
    onHover: () => {},
    onLost: () => console.error("The graphics context was lost"),
  });
  film.setPlaying(false);
  film.resize(innerWidth, innerHeight, layout);
  await film.prepare();
}

async function pose(s: number, trial: Trial | null) {
  stage = s;
  film.setTrial(trial);
  film.show();
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
}

Object.assign(window, { stills: { open, pose } });
