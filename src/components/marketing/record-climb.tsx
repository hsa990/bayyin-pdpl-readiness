"use client";

import { motion, useMotionValue, useSpring, useTransform, type MotionStyle, type MotionValue } from "motion/react";
import { Fragment, useRef, type ReactNode } from "react";
import type { Action, Evidence, Finding, Response } from "@/domain/schema";
import type { Question } from "@/domain/questions";
import type { ItemStatus } from "@/domain/status";
import { traceOf, type NodeState } from "@/domain/trace";
import { useLang } from "@/i18n/provider";
import { citation } from "@/lib/format";
import { TraceLine, TraceNode } from "../ui/trace";
import { useMedia } from "./motion";
import { useStage } from "./use-stage";
import "./climb.css";

export type ClimbRecord = { question: Question; response: Response; doc: Evidence; finding: Finding; action: Action };
export type ClimbLine = { id: string; status: ItemStatus; trace: { answer: NodeState; evidence: NodeState; review: NodeState } };

type Styles = Partial<Record<"answer" | "beam" | "chip" | "slip" | "mark" | "verdict" | "issue" | "finding" | "action" | "draft", MotionStyle>>;

const readingLine = () => 0.5;
/** Where the 20 rows sit on the report, in percent of the sheet. The record closes onto exactly one of them. */
const HEAD = 14;
const ROW = 4.05;

/** Numbers keep their own direction in Arabic, and the ones that disagree get a mark under them. */
function Numbers({ text, mark, tone }: { text: string; mark?: MotionStyle; tone?: "rule" | "claim" }) {
  return text.split(/(\d+)/).map((part, i) =>
    i % 2 ? (
      <bdi key={i} className={tone && `climb-number climb-${tone}`}>
        {part}
        {tone && <motion.span aria-hidden className="climb-mark" style={mark} />}
      </bdi>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

function Node({ state, style }: { state: NodeState; style?: MotionStyle }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="climb-node">
      <circle cx="12" cy="12" r="6" fill="var(--color-sheet)" stroke="var(--color-line-strong)" strokeWidth="1.5" />
      <motion.g style={style}>
        <TraceNode x={12} y={12} r={8} state={state} />
      </motion.g>
    </svg>
  );
}

function Scope() {
  const { t } = useLang();
  return (
    <div className="climb-scope">
      <div className="climb-mast">
        <p className="heading">{t.landing.climbCompany}</p>
        <p>{t.landing.climbFictional}</p>
      </div>
      <dl>
        {[
          [t.org.fields.scope.label, t.landing.climbScope],
          [t.org.fields.exclusions.label, t.landing.climbExclusions],
        ].map(([label, text]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Said({ record: { question: q, response: r }, s = {} }: { record: ClimbRecord; s?: Styles }) {
  const { lang, t, tx } = useLang();
  return (
    <div className="climb-part climb-said">
      <div className="climb-question">
        <p className="climb-ref">
          <bdi>{q.id}</bdi>
          <span>{citation(q.refs[1] ?? q.refs[0]!, lang)}</span>
        </p>
        <p className="heading">
          <Numbers text={tx(q.question)} tone="rule" mark={s.mark} />
        </p>
      </div>
      <div className="climb-field">
        <span aria-hidden className="climb-track" />
        <motion.span aria-hidden className="climb-beam" style={s.beam} />
        <motion.span aria-hidden className="climb-chip" style={s.chip} />
        <Node state={traceOf(r).answer} style={s.answer && { opacity: s.answer.opacity }} />
        <p className="climb-label">{t.landing.demoSaid}</p>
        <motion.div className="climb-answer" style={s.answer}>
          <p className="heading">{r.answer ? t.answer[r.answer] : t.status.unanswered}</p>
          <p>{tx(r.notes)}</p>
        </motion.div>
      </div>
    </div>
  );
}

function Shown({ record: { response: r, doc }, s = {} }: { record: ClimbRecord; s?: Styles }) {
  const { t, tx } = useLang();
  // The one section of the document that answers the question's number.
  const passage = doc.sections.find((x) => /\d/.test(tx(x.body))) ?? doc.sections[0]!;
  return (
    <div className="climb-part climb-shown">
      <div className="climb-field">
        <span aria-hidden className="climb-track" />
        <Node state={traceOf(r).evidence} style={s.issue && { opacity: s.issue.opacity }} />
        <p className="climb-label">{t.landing.demoShown}</p>
        <motion.div className="climb-judged" style={s.issue}>
          <p className="heading">{t.support[r.support]}</p>
          <p>
            <Numbers text={tx(r.reviewNote)} />
          </p>
        </motion.div>
      </div>
      <motion.div className="climb-slip" style={s.slip}>
        <p className="climb-slip-title">
          <span>{tx(doc.title)}</span>
          <bdi>{doc.version}</bdi>
        </p>
        <p className="climb-slip-section">{tx(passage.heading)}</p>
        <p className="heading">
          <Numbers text={tx(passage.body)} tone="claim" mark={s.mark} />
        </p>
      </motion.div>
    </div>
  );
}

function Found({ record: { response: r, finding, action }, s = {} }: { record: ClimbRecord; s?: Styles }) {
  const { t, tx } = useLang();
  const rows = [
    { label: t.landing.climbFinding, state: t.findingStatus[finding.status], item: finding, style: s.finding },
    { label: t.remediation.f.title, state: t.actionStatus[action.status], item: action, style: s.action },
  ];
  return (
    <div className="climb-part climb-found">
      <div className="climb-field">
        <Node state={traceOf(r).review} style={s.verdict && { opacity: s.verdict.opacity }} />
        <p className="climb-label">{t.landing.demoFound}</p>
        <motion.p className="climb-verdict heading" style={s.verdict}>
          {t.conclusion[r.conclusion]}
        </motion.p>
        <div className="climb-rows">
          {rows.map((x) => (
            <div key={x.label}>
              <motion.div style={x.style}>
                <p className="climb-row-head">
                  <span>{x.label}</span>
                  <b>{x.state}</b>
                </p>
                <p className="climb-row-title">
                  <Numbers text={tx(x.item.title)} />
                </p>
                <p>{tx(x.item.owner)}</p>
              </motion.div>
            </div>
          ))}
        </div>
        <motion.p className="climb-draft" style={s.draft}>
          {t.landing.climbDraft}
        </motion.p>
      </div>
    </div>
  );
}

function Row({ line, at, stage }: { line: ClimbLine; at: number; stage: MotionValue<number> }) {
  const { t } = useLang();
  const opacity = useTransform(stage, [3.38 + at * 0.016, 3.48 + at * 0.016], [0, 1]);
  return (
    <motion.li style={{ opacity }}>
      <bdi>{line.id}</bdi>
      <span>{t.status[line.status]}</span>
      <TraceLine trace={line.trace} />
    </motion.li>
  );
}

function OwnRow({ line, finding }: { line: ClimbLine; finding: Finding }) {
  const { t } = useLang();
  return (
    <>
      <bdi>{line.id}</bdi>
      <span>
        <b>{t.status[line.status]}</b>
        <span>{t.findingStatus[finding.status]}</span>
      </span>
      <TraceLine trace={line.trace} />
    </>
  );
}

/** The paper itself. It is drawn from the scroll position, so scrolling back unwrites it. */
function Sheet({ record, lines, stage }: { record: ClimbRecord; lines: ClimbLine[]; stage: MotionValue<number> }) {
  const { lang, t } = useLang();
  const d = lang === "ar" ? -1 : 1;
  const own = Math.max(0, lines.findIndex((l) => l.id === record.question.id));
  const top = HEAD + own * ROW;

  const range = (a: number, b: number) => [a, b];
  const use = (a: number, b: number, from: number, to: number) => useTransform(stage, range(a, b), [from, to]);
  /** Ink runs in reading direction. */
  const written = (v: number) => (d > 0 ? `inset(-20% ${106 - v}% -20% -5%)` : `inset(-20% -5% -20% ${106 - v}%)`);

  // One stair per step: it holds while there is something to read and climbs in between.
  const y = useTransform(stage, [0.3, 0.75, 1.3, 1.75, 2.2, 2.6, 3.15, 3.6], ["10svh", "7.5svh", "7.5svh", "5svh", "5svh", "2.5svh", "2.5svh", "0svh"]);
  const lift = useTransform(stage, [0, 3.2, 3.3, 3.36], [0, 1, 1, 0]);
  const low = use(3.3, 3.36, 1, 0);

  const answerInk = useTransform(use(0.45, 0.8, 0, 110), written);
  const answerOn = use(0.45, 0.55, 0, 1);
  // It reaches the document, then falls back when the document turns out to say something else.
  const beam = useTransform(stage, [0.6, 1.2, 1.5, 1.85, 1.92, 2.08], [0, 0.6, 0.6, 1, 1, 0.66]);
  const chipOn = useTransform(stage, [1.91, 1.93, 2.3], [0, 1, 0.55]);
  const chipTurn = use(1.92, 2.12, 0, 34 * d);
  const chipX = useTransform(use(1.92, 2.12, 0, 0.55 * d), (v) => `${v}em`);

  const slipY = useTransform(use(1.35, 1.85, 60, 0), (v) => `${v}%`);
  const slipTurn = use(1.35, 1.85, 3.5 * d, 0.6 * d);
  const slipOn = use(1.35, 1.55, 0, 1);
  const mark = use(1.88, 2.1, 0, 1);
  const issueOn = use(1.98, 2.12, 0, 1);

  const verdictOn = use(2.45, 2.6, 0, 1);
  const findingInk = useTransform(use(2.55, 2.85, 0, 110), written);
  const actionInk = useTransform(use(2.75, 3.02, 0, 110), written);
  const draftOn = use(2.95, 3.1, 0, 1);

  // The page closes from both ends until only the height of its own line is left.
  // The page empties before it folds, so two documents never overlap.
  const contentOn = use(3.28, 3.4, 1, 0);
  const solid = use(3.12, 3.28, 0, 1);
  const closed = useTransform(use(3.36, 3.8, 0, 1), (v) => v * v * (3 - 2 * v));
  const close = useTransform(closed, (k) => {
    const to = (end: number) => (k && end * k).toFixed(2);
    // Open, it leaves room for the shadow and for the document that hangs over the edge.
    return k === 0 ? "inset(-16%)" : `inset(${to(top)}% -7% ${to(100 - top - ROW)}% -7%)`;
  });
  const foot = useTransform(closed, (k) => `${-(100 - top - ROW) * k}%`);
  const footOn = use(3.36, 3.42, 0, 1);
  const recordOn = use(3.8, 3.87, 1, 0);
  const ownOn = use(3.74, 3.8, 0, 1);
  const reportOn = use(3.28, 3.34, 0, 1);

  const styles: Styles = {
    answer: { clipPath: answerInk, opacity: answerOn },
    beam: { scaleY: beam },
    chip: { opacity: chipOn, rotate: chipTurn, x: chipX },
    slip: { y: slipY, rotate: slipTurn, opacity: slipOn },
    mark: { scaleX: mark },
    issue: { opacity: issueOn },
    verdict: { opacity: verdictOn },
    finding: { clipPath: findingInk },
    action: { clipPath: actionInk },
    draft: { opacity: draftOn },
  };

  return (
    <motion.div className="climb-stack" style={{ y }}>
      <motion.div className="climb-sheet climb-report" style={{ opacity: reportOn }}>
        <span className="climb-shade climb-high" />
        <div className="climb-page" style={{ "--head": `${HEAD}%`, "--row": `${ROW}%` } as MotionStyle as React.CSSProperties}>
          <div className="climb-report-head">
            <p className="heading">{t.report.docTitle}</p>
            <p>{t.landing.climbCompany}</p>
          </div>
          <ul>
            {lines.map((line, i) => (
              <Row key={line.id} line={line} at={i} stage={stage} />
            ))}
          </ul>
          <motion.div className="climb-own" style={{ opacity: ownOn, top: `${top}%` }}>
            <OwnRow line={lines[own]!} finding={record.finding} />
          </motion.div>
        </div>
      </motion.div>

      <motion.div className="climb-foot" style={{ y: foot, opacity: recordOn }}>
        <motion.span style={{ opacity: footOn }} />
      </motion.div>

      <motion.div className="climb-sheet" style={{ clipPath: close, opacity: recordOn }}>
        <motion.span className="climb-shade climb-low" style={{ opacity: low }} />
        <motion.span className="climb-shade climb-high" style={{ opacity: lift }} />
        <div className="climb-page">
          <motion.span className="climb-solid" style={{ opacity: solid }} />
          <motion.div className="climb-content" style={{ opacity: contentOn }}>
            <Scope />
            <Said record={record} s={styles} />
            <Shown record={record} s={styles} />
            <Found record={record} s={styles} />
          </motion.div>
        </div>
      </motion.div>
    </motion.div>
  );
}

function Report({ record, lines }: { record: ClimbRecord; lines: ClimbLine[] }) {
  const { t } = useLang();
  return (
    <div className="climb-report-inline">
      <p className="heading">{t.report.docTitle}</p>
      <ul>
        {lines.map((line) =>
          line.id === record.question.id ? (
            <li key={line.id} className="climb-own">
              <OwnRow line={line} finding={record.finding} />
            </li>
          ) : (
            <li key={line.id}>
              <bdi>{line.id}</bdi>
              <span>{t.status[line.status]}</span>
              <TraceLine trace={line.trace} />
            </li>
          ),
        )}
      </ul>
    </div>
  );
}

/**
 * One record on one sheet of paper, followed through the five steps.
 * Every step also carries its own finished piece of the sheet. On small or short screens, with reduced motion
 * and without JavaScript those pieces are what is shown. Elsewhere climb.css keeps them for screen readers only.
 */
export function RecordClimb({ record, lines }: { record: ClimbRecord; lines: ClimbLine[] }) {
  const { t } = useLang();
  const section = useRef<HTMLDivElement>(null);
  // The same condition as in climb.css. Without it the sheet would animate unseen on every phone.
  const pinned = useMedia("(min-width: 64rem) and (min-height: 640px) and (prefers-reduced-motion: no-preference)");
  const at = useMotionValue(0);
  useStage(section, at, { selector: "[data-step]", line: readingLine });
  const stage = useSpring(at, { stiffness: 170, damping: 30, mass: 0.7 });

  const pieces: ReactNode[] = [
    <Scope key="scope" />,
    <Said key="said" record={record} />,
    <Shown key="shown" record={record} />,
    <Found key="found" record={record} />,
    <Report key="report" record={record} lines={lines} />,
  ];

  return (
    <div ref={section} className="climb">
      <ol>
        {t.landing.workflow.map((step, i) => (
          <li key={step.title} data-step={i}>
            <div className="climb-step">
              <h3 className="display">
                <span aria-hidden>{i + 1}</span>
                {step.title}
              </h3>
              <p className="text-lg text-slate">{step.body}</p>
            </div>
            <div className="climb-piece">{pieces[i]}</div>
          </li>
        ))}
      </ol>
      <div aria-hidden className="climb-side">
        {pinned && <Sheet record={record} lines={lines} stage={stage} />}
      </div>
    </div>
  );
}
