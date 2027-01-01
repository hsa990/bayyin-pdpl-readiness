"use client";

import Link from "next/link";
import { useCallback, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { QUESTIONS, TOPICS } from "@/domain/questions";
import type { Response } from "@/domain/schema";
import { useLang } from "@/i18n/provider";
import { differs, reasonOf } from "./bench";
import { faceOf, isOpen, kindOf, type Kind, type StormData } from "./film/storm-data";
import { BEATS, FRAMES, LENGTH, STAYS, stillFile, type Part, type StillName } from "./film/storm-path";
import { useMedia } from "./motion";
import { QuestionPanel } from "./question-panel";
import { RecordPages } from "./record-pages";
import { Scene } from "./scene";
import { useKeepPlace } from "./use-place";
import { useSmoothJumps } from "./use-smooth-jumps";
import { useStage, type Phase } from "./use-stage";
import "./story.css";

/** The same condition as in story.css. Where it does not hold, the parts follow each other, each with its own still. */
const PINNED = "(scripting: enabled) and (prefers-reduced-motion: no-preference) and (min-height: 600px)";
/** Full screens with stills, for visitors who want no motion. */
const COMPOSED = "screen and (prefers-reduced-motion: reduce) and (min-height: 600px)";

/** One picture per part, in the window shape that fits best. Only the first is fetched before it is needed. */
function Still({ name, first, eager }: { name: StillName; first: boolean; eager: boolean }) {
  const { lang } = useLang();
  const fallback = FRAMES.at(-1)!;
  return (
    <picture className="still">
      {FRAMES.slice(0, -1).map((f) => <source key={f.name} media={f.media} srcSet={stillFile(lang, f.name, name)} width={f.width} height={f.height} />)}
      <img src={stillFile(lang, fallback.name, name)} width={fallback.width} height={fallback.height} alt="" loading={first || eager ? "eager" : "lazy"} fetchPriority={first ? "high" : "low"} />
    </picture>
  );
}

type PartProps = { name: Part; id?: string; still?: StillName; eager: boolean; children: ReactNode; /** Drawn over the picture, under the words. */ over?: ReactNode };

function StoryPart({ name, id, still = name, eager, children, over }: PartProps) {
  const { t } = useLang();
  const first = name === "hero";
  const [from, to] = STAYS[name];
  return (
    <div data-part={name} data-shown={first ? "" : undefined} className="part" style={{ "--from": from, "--to": to, "--at": BEATS[name] - from } as CSSProperties}>
      {/* Links lead here: the place where picture and words are at rest. */}
      <span id={id} className="part-place" />
      <div className="part-box">
        <Still name={still} first={first} eager={eager} />
        {over}
        <div className="words">
          {children}
          <p className="sr-only">{t.landing.scenes[name]}</p>
        </div>
      </div>
    </div>
  );
}

const TALLY: readonly [Kind, "supported" | "awaiting" | "gap" | "open" | "closed"][] = [
  ["full", "supported"], ["wait", "awaiting"], ["gap", "gap"], ["open", "open"], ["na", "closed"],
];

export function Story({ data, example }: { data: StormData; example: Response }) {
  const { lang, t, tx } = useLang();
  const l = t.landing;
  const pinned = useMedia(PINNED);
  const composed = useMedia(COMPOSED);
  const section = useRef<HTMLElement>(null);
  const names = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [trial, setTrial] = useState(example);
  const stage = useStage(section, pinned);
  useKeepPlace(PINNED);
  useSmoothJumps();
  const onPhase = useCallback((next: Phase) => setPhase(next), []);

  const changed = differs(trial, example);
  const face = useMemo(
    () => (changed ? faceOf(trial, t, lang, l.tryReasons[reasonOf(trial)]) : data.face),
    [changed, trial, t, lang, l, data],
  );
  const kinds = data.status.map(kindOf);
  const count = (kind: Kind) => kinds.filter((k) => k === kind).length;
  const open = kinds.filter(isOpen).length;
  const eager = phase === "stills";
  // Without the live scene the pages are drawn in their places, exactly over the lists. Before that they are part of the still.
  const redrawn = phase !== "live" && (changed || composed || phase === "stills");

  return (
    <section ref={section} className="story on-dark" data-phase={phase} style={{ "--length": LENGTH } as CSSProperties}>
      <i className="measure" aria-hidden />
      <Scene data={data} face={face} stage={stage} pinned={pinned} names={names} onPhase={onPhase} />

      <StoryPart name="hero" id="top" eager={eager}>
        <h1>{l.heroTitle}</h1>
        <p className="lead">{l.heroBody}</p>
        <div className="story-actions">
          <Link href={`/${lang}/demo`} className="button">{l.ctaPrimary}</Link>
          <a href="#how" className="text-link">{l.ctaSecondary}</a>
        </div>
        <p className="fine">{l.heroMaker}</p>
        <p className="fine">{l.heroNote}</p>
      </StoryPart>

      <StoryPart name="word" eager={eager}>
        <h2>{l.wordTitle}</h2>
        <p className="lead">{l.wordBody}</p>
      </StoryPart>

      <StoryPart name="claim" id="how" eager={eager}>
        <h2>{l.claimTitle}</h2>
        <p className="lead">{l.claimBody}</p>
      </StoryPart>

      <StoryPart name="gap" eager={eager}>
        <h2>{l.gapTitle}</h2>
        <p className="lead">{l.gapBody}</p>
        <p className="fine">{l.gapNote}</p>
      </StoryPart>

      <StoryPart name="record" id="example" eager={eager} still={redrawn ? "record-bare" : "record"} over={redrawn && <RecordPages data={data} face={face} />}>
        <h2>{l.tryTitle}</h2>
        <p className="story-question">{tx(QUESTIONS.find((q) => q.id === example.questionId)!.question)}</p>
        <QuestionPanel record={example} trial={trial} onTrial={setTrial} />
      </StoryPart>

      <StoryPart
        name="above"
        id="all"
        eager={eager}
        over={<div ref={names} className="topic-names" aria-hidden>{TOPICS.map((topic) => <span key={topic.id}>{tx(topic.title)}</span>)}</div>}
      >
        <h2>{l.twentyTitle}</h2>
        <p className="lead">{l.twentyBody}</p>
        <p className="sr-only">{l.groups(TOPICS.map((topic) => tx(topic.title)))}</p>
        <ul className="story-key">
          {TALLY.map(([kind, label]) => <li key={kind} data-kind={kind}><b>{count(kind)}</b> <span>{l.tally[label]}</span></li>)}
        </ul>
        <Link href={`/${lang}/demo/assessment`} className="text-link">{l.allQuestions}</Link>
      </StoryPart>

      <StoryPart name="within" eager={eager}>
        <h2>{l.withinTitle(open)}</h2>
      </StoryPart>

      <StoryPart name="plan" eager={eager}>
        <h2>{l.stepsTitle}</h2>
        <p className="lead">{l.stepsBody(open)}</p>
        <ol>{data.steps.map((step) => <li key={step.question}>{step.label}</li>)}</ol>
      </StoryPart>

      <StoryPart name="end" eager={eager}>
        <h2>{l.closingTitle}</h2>
        <p className="lead">{l.closingBody}</p>
        <div className="story-actions">
          <Link href={`/${lang}/demo`} className="button">{l.ctaPrimary}</Link>
        </div>
      </StoryPart>
    </section>
  );
}
