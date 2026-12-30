"use client";

import type { MotionValue } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ComponentType, type CSSProperties } from "react";
import { QUESTIONS } from "@/domain/questions";
import type { Lang } from "@/domain/text";
import { useLang } from "@/i18n/provider";
import { canRender3d } from "./film/probe";
import type StageGl from "./film/stage-gl";
import { BROAD, CASE, clamp01, FLOW, POSE, shiftOf, STILL_ASPECT, STILL_NAMES, stillFor, TALL, type SlabRecord, type StillName, type Trial } from "./film/world";
import { MotionSwitch } from "./motion-switch";

const NOTHING = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
const QUESTION_STILLS = STILL_NAMES.filter((name) => name.startsWith("question"));
const poseOf = (name: StillName) => (name.startsWith("question") ? POSE.question : POSE[name as keyof typeof POSE]);
const file = (lang: Lang, shape: "wide" | "mid" | "pad" | "tall", name: StillName) => `/hall/${lang}-${shape}-${name}.webp`;

/** How far the stage may leave a pose before its still starts to fade, and where the still is gone. Two are never up together. */
const LEAVES = 0.44;
const GONE = 0.5;
const QUIET = 150;
const FADE = 250;

/**
 * still: only stills. match: the live picture fades in over the same still, and then travels to where the page is.
 * ink: on a window wider than the stills they fade away first. rise: the live picture fades in from the dark.
 * film: the live picture alone.
 */
type Phase = "still" | "match" | "ink" | "rise" | "film";

/** Changes from stills to the live picture only where nobody can see two different pictures at once. */
function useHandover(ready: boolean): Phase {
  const [phase, setPhase] = useState<Phase>("still");
  useEffect(() => {
    if (!ready) return;
    let timer = 0;
    let now: Phase = "still";
    const go = (next: Phase, then?: Phase, after = FADE) => {
      now = next;
      setPhase(next);
      if (then) timer = window.setTimeout(() => go(then), after);
    };
    const decide = () => {
      if (window.innerWidth / window.innerHeight <= STILL_ASPECT) go("match", "film");
      else {
        go("ink");
        timer = window.setTimeout(() => go("rise", "film"), 200);
      }
    };
    const onScroll = () => {
      if (now !== "still") return;
      clearTimeout(timer);
      timer = window.setTimeout(decide, QUIET);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      setPhase("still");
    };
  }, [ready]);
  return phase;
}

/** A picture of the hall for one pose, placed where the camera's shifted lens puts it. */
function Still({ name, first }: { name: StillName; first?: boolean }) {
  const { lang } = useLang();
  const pose = poseOf(name);
  const place = (layout: "wide" | "tall") => `${50 * (1 + shiftOf(layout, pose)[0] * (lang === "ar" ? -1 : 1))}%`;
  return (
    <picture>
      <source media={`${FLOW}, (scripting: none)`} srcSet={NOTHING} />
      {name === "twenty" && <source media={`${BROAD} and (max-aspect-ratio: 4/5)`} srcSet={file(lang, "pad", name)} />}
      <source media="(max-aspect-ratio: 4/5)" srcSet={file(lang, "tall", name)} />
      <source media={TALL} srcSet={file(lang, "mid", name)} />
      <img
        src={file(lang, "wide", name)}
        alt=""
        fetchPriority={first ? "high" : "low"}
        style={{ "--wide": place("wide"), "--tall": place("tall") } as CSSProperties}
      />
    </picture>
  );
}

/** Without the pinned scene each panel carries its own picture. The tallest one shows the subject largest once the floor is cut off. */
export function FlowStill({ name }: { name: StillName }) {
  const { lang } = useLang();
  return (
    // eslint-disable-next-line @next/next/no-img-element -- already compressed
    <img src={file(lang, "tall", name)} alt="" width={1080} height={1350} loading="lazy" className="flow-still" />
  );
}

type Props = { records: SlabRecord[]; stage: MotionValue<number>; pinned: boolean; own: Trial; trial: Trial };

export function Scene({ records, stage, pinned, own, trial }: Props) {
  const { lang, t, tx } = useLang();
  const router = useRouter();
  const [film, setFilm] = useState<"unknown" | "none" | "loading" | "ready">("unknown");
  const [Film, setFilmView] = useState<ComponentType<Parameters<typeof StageGl>[0]> | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [etchings] = useState(() => QUESTIONS.map((q) => ({ id: q.id, text: q.question[lang] })));
  const stills = useRef<HTMLDivElement>(null);
  const phase = useHandover(film === "ready");

  useEffect(() => {
    if (!pinned) return;
    let gone = false;
    // The scene's code may fail to arrive. Then the stills stay, as they do without a graphics card.
    void (async () => {
      const view = await canRender3d().then((can) => (can ? import("./film/stage-gl") : null)).catch(() => null);
      if (gone) return;
      if (view) setFilmView(() => view.default);
      setFilm(view ? "loading" : "none");
    })();
    return () => {
      gone = true;
      setFilm("unknown");
      setHover(null);
    };
  }, [pinned]);

  const hasStills = phase === "still" || phase === "match" || phase === "ink";
  const question = stillFor(POSE.question, trial);
  const names = new Set<StillName>(["hall"]);
  if (pinned) {
    for (const name of film === "none" ? QUESTION_STILLS : [stillFor(POSE.question, own), question]) names.add(name);
    for (const name of ["twenty", "steps", "door"] as const) names.add(name);
  }

  // One picture leaves into the dark before the next one comes. While the live one covers it, it stays as it was.
  const follows = pinned && (phase === "still" || phase === "ink");
  useEffect(() => {
    if (!follows) return;
    const root = stills.current!;
    const paint = (s: number) => {
      for (const el of root.children as HTMLCollectionOf<HTMLElement>)
        el.style.opacity = String(clamp01((GONE - Math.abs(s - Number(el.dataset.at))) / (GONE - LEAVES)));
    };
    paint(stage.get());
    return stage.on("change", paint);
  }, [follows, stage, film]);

  const live = phase !== "still" && phase !== "ink";
  return (
    <div className="scene-track print:hidden">
      <div className="scene" data-phase={phase}>
        <div aria-hidden className="scene-picture">
          {hasStills && (
            <div ref={stills} className="scene-stills">
              {[...new Set([...names].map(poseOf))].map((pose) => (
                <div key={pose} data-at={pose} className={pose === 0 ? undefined : "opacity-0"}>
                  {[...names].filter((n) => poseOf(n) === pose).map((n) => (
                    <div key={n} className="scene-still" data-off={(pose === POSE.question && n !== question) || undefined}>
                      <Still name={n} first={n === "hall"} />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
          {pinned && Film && (film === "loading" || film === "ready") && (
            <div className="scene-film">
              <Film
                records={records}
                etchings={etchings}
                stage={stage}
                dir={lang === "ar" ? -1 : 1}
                trial={trial}
                live={live}
                onReady={() => setFilm("ready")}
                onLost={() => setFilm("none")}
                onHover={setHover}
                onPick={(i) => router.push(`/${lang}/demo/assessment?q=${QUESTIONS[i]!.id}`)}
              />
            </div>
          )}
          <div className="scene-shade" />
          {/* For the pointer only. The link to all questions opens the same records for everyone. */}
          {live && hover !== null && (
            <p className="scene-label">
              <span className="text-paper">{tx(QUESTIONS[hover]!.question)}</span>
              {/* During a trial the glass no longer shows the recorded status. */}
              {(hover !== CASE || (trial.mark === own.mark && trial.evidence === own.evidence)) && <><br />{t.status[records[hover]!.status]}</>}
            </p>
          )}
        </div>
        {live && <MotionSwitch />}
      </div>
    </div>
  );
}
