"use client";

import { useMotionValue } from "motion/react";
import Link from "next/link";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { QUESTIONS } from "@/domain/questions";
import type { Response } from "@/domain/schema";
import { useLang } from "@/i18n/provider";
import { CASE, isFlagged, markOf, POSE, stillFor, type Mark, type SlabRecord, type Trial } from "./film/world";
import { useMedia } from "./motion";
import { QuestionPanel } from "./question-panel";
import { FlowStill, Scene } from "./scene";
import { useKeepPlace } from "./use-place";
import { useSmoothJumps } from "./use-smooth-jumps";
import { useStage } from "./use-stage";
import "./story.css";

/** The same condition as in story.css. Where it does not hold, every panel is normal content with its own still. */
const PINNED = "(scripting: enabled) and (prefers-reduced-motion: no-preference) and (min-height: 600px)";

/**
 * The five ways a line can end, drawn small. Shape carries the meaning, colour only repeats it.
 * Arabic is drawn from the right: mirroring with a transform makes browsers stall on the first paint.
 */
function LineKey({ mark }: { mark: Mark }) {
  const { lang } = useLang();
  const bar = (x: number, width: number, fill: string, opacity?: number) => (
    <rect key={x} x={lang === "ar" ? 44 - x - width : x} y="3.75" width={width} height="2.5" fill={fill} opacity={opacity} />
  );
  return (
    <svg viewBox="0 0 44 10" aria-hidden className="h-2.5 w-11 shrink-0 print:hidden">
      {mark === "closed" ? bar(0, 44, "#ffeed5", 0.4) : bar(0, 20, "#ffeed5")}
      {mark === "full" && bar(20, 24, "#8fd9be")}
      {mark === "fading" && [22, 29, 36].map((x) => bar(x, x === 36 ? 2 : 4, "#8fd9be", 0.8))}
      {mark === "gap" && <rect x={lang === "ar" ? 14 : 20} width="10" height="10" fill="#e3a23c" />}
      {mark === "open" && <rect x={lang === "ar" ? 15 : 21} y="1" width="8" height="8" fill="none" stroke="#e3a23c" strokeWidth="2" />}
    </svg>
  );
}

type PanelProps = {
  id?: string;
  pose: keyof typeof POSE;
  /** Height in hundredths of the screen: the screen itself, plus the scrolling for which the panel holds. */
  long: number;
  /** The same on phones. */
  short?: number;
  heading: ReactNode;
  children: ReactNode;
  /** What the question shows, for the panel's own still. */
  trial: Trial;
  /** The part before this one shows the same picture and has described it already. */
  described?: boolean;
};

function Panel({ id, pose, long, short = long, heading, children, trial, described }: PanelProps) {
  const { t } = useLang();
  return (
    <div data-pose={POSE[pose]} className="panel" style={{ "--long": long, "--short": short } as CSSProperties}>
      {/* Links lead here: the place where the words have come to rest. */}
      <span id={id} className="panel-place" />
      <div className="panel-box">
        <div className="panel-copy">
          {heading}
          <div className="panel-rest">
            {children}
            {!described && <p className="sr-only">{t.landing.poses[pose]}</p>}
          </div>
        </div>
        <FlowStill name={stillFor(POSE[pose], trial)} />
      </div>
    </div>
  );
}

export function Story({ records, example }: { records: SlabRecord[]; example: Response }) {
  const { lang, t, tx } = useLang();
  const l = t.landing;
  const pinned = useMedia(PINNED);
  const stage = useMotionValue(0);
  const section = useRef<HTMLElement>(null);
  useStage(section, stage, pinned);
  useKeepPlace(PINNED);
  useSmoothJumps();

  const marks = records.map((r) => markOf(r.status));
  const own: Trial = { mark: marks[CASE]!, evidence: records[CASE]!.evidence };
  const [trial, setTrial] = useState(own);
  const count = (mark: Mark) => marks.filter((m) => m === mark).length;
  const tally = [
    ["full", l.tally.supported],
    ["fading", l.tally.awaiting],
    ["gap", l.tally.gap],
    ["open", l.tally.open],
    ["closed", l.tally.closed],
  ] as const;

  return (
    <section ref={section} className="story on-dark">
      <Scene records={records} stage={stage} pinned={pinned} own={own} trial={trial} />

      <Panel id="top" pose="hall" long={120} short={115} trial={own} heading={<h1 className="story-hero">{l.heroTitle}</h1>}>
        <p className="lead">{l.heroBody}</p>
        <p className="story-maker">{l.heroMaker}</p>
        <div className="story-actions">
          <Link href={`/${lang}/demo`} className="button">{l.ctaPrimary}</Link>
          <a href="#how" className="text-link">{l.ctaSecondary}</a>
        </div>
        <p className="story-note">{l.heroNote}</p>
      </Panel>

      <Panel id="how" pose="question" long={110} trial={own} heading={<h2 className="story-title">{l.howTitle}</h2>}>
        <p className="lead">{l.howBody}</p>
        <p className="small">{l.howNote}</p>
      </Panel>

      <Panel
        id="example"
        pose="question"
        long={150}
        short={135}
        trial={trial}
        described
        heading={(
          <div>
            <h2 className="story-title">{l.tryTitle}</h2>
            <p className="story-question">{tx(QUESTIONS[CASE]!.question)}</p>
          </div>
        )}
      >
        <QuestionPanel record={example} onTrial={setTrial} />
      </Panel>

      <Panel id="all" pose="twenty" long={140} short={125} trial={own} heading={<h2 className="story-title">{l.twentyTitle}</h2>}>
        <p className="lead">{l.twentyBody}</p>
        <ul className="story-key">
          {tally.map(([mark, label]) => (
            <li key={mark}>
              <LineKey mark={mark} />
              <span>{label}: {count(mark)}</span>
            </li>
          ))}
        </ul>
        <Link href={`/${lang}/demo/assessment`} className="text-link">{l.allQuestions}</Link>
      </Panel>

      <Panel pose="steps" long={120} short={115} trial={own} heading={<h2 className="story-title">{l.stepsTitle}</h2>}>
        <p className="lead">{l.stepsBody(marks.filter(isFlagged).length)}</p>
      </Panel>

      <Panel pose="door" long={100} trial={own} heading={<h2 className="story-title">{l.closingTitle}</h2>}>
        <p className="lead">{l.closingBody}</p>
        <div className="story-actions">
          <Link href={`/${lang}/demo`} className="button">{l.ctaPrimary}</Link>
        </div>
      </Panel>
    </section>
  );
}
