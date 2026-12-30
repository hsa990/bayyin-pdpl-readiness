"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { flushSync } from "react-dom";
import type { Question } from "@/domain/questions";
import type { Evidence, Finding, Response } from "@/domain/schema";
import { allowedConclusions, deriveStatus } from "@/domain/status";
import { useLang } from "@/i18n/provider";
import { citation } from "@/lib/format";
import {
  differs,
  PLATES,
  reachOf,
  SHOWN,
  shownOf,
  stopOf,
  TRIAL_ANSWERS,
  withAnswer,
  withConclusion,
  withShown,
} from "./bench";
import { warm } from "./warm";
import "./bench.css";

export type Sample = { question: Question; response: Response; docs: Evidence[]; findings: Finding[] };

/** One control. Native radios, so arrow keys, Space and form semantics come from the browser. */
function Plate<T extends string>({ index, title, value, options, label, stopped, dark, onChange, children }: {
  index: number;
  title: string;
  value: T;
  options: readonly T[];
  label: (v: T) => string;
  /** The light ends at this plate. */
  stopped: boolean;
  /** The light never gets this far. */
  dark: boolean;
  onChange: (v: T) => void;
  children: ReactNode;
}) {
  return (
    <div className="bench-plate" data-plate={index} data-state={stopped ? "stop" : dark ? "dark" : "lit"}>
      <fieldset>
        <legend className="heading text-lg text-paper">{title}</legend>
        <div className="bench-options">
          {options.map((o) => (
            <label key={o} className="bench-option">
              <input type="radio" name={`bench-${index}`} checked={o === value} onChange={() => onChange(o)} />
              <span>{label(o)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="bench-record">{children}</div>
    </div>
  );
}

/** Not a mock-up: the same records and rules as the demo. The visitor's choices are never saved. */
export function Preview({ samples }: { samples: Sample[] }) {
  const { lang, t, tx } = useLang();
  const l = t.landing;
  const [view, setView] = useState({ index: 0, trial: samples[0]!.response, back: false, turn: 0, plate: 0 });
  const [docId, setDocId] = useState<string | null>(null);
  const band = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);

  const { index, trial } = view;
  const { question: q, response: record, docs, findings } = samples[index]!;
  const status = deriveStatus(trial);
  const stop = stopOf(trial);
  const doc = docs.find((d) => d.id === docId);
  const changed = differs(trial, record);

  // On a phone the document opens far below its button, so the reader is taken to it.
  useEffect(() => {
    if (docId) document.querySelector<HTMLElement>("#bench-doc h3")?.focus();
  }, [docId]);

  const show = (next: Response, plate = 0, at = index) =>
    setView((v) => ({ index: at, trial: next, back: reachOf(next) < reachOf(v.trial), turn: v.turn + 1, plate }));

  useEffect(() => {
    const [box, el] = [band.current!, stage.current!];
    const seen = new IntersectionObserver(([e]) => box.toggleAttribute("data-live", e!.isIntersecting));
    seen.observe(box);

    // Stacked plates have no fixed place, so the upright beam is told where each one stands.
    const measure = () => {
      const top = el.getBoundingClientRect().top;
      el.querySelectorAll<HTMLElement>("[data-plate]").forEach((p, i) =>
        el.style.setProperty(`--p${i}`, `${Math.round(p.getBoundingClientRect().top - top)}px`),
      );
    };
    const sized = new ResizeObserver(measure);
    sized.observe(el);
    el.querySelectorAll("[data-plate]").forEach((p) => sized.observe(p));

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mirror = document.documentElement.dir === "rtl" ? -1 : 1;
    const slabs = [...el.querySelectorAll<HTMLElement>(".bench-turn")];
    const wall = el.querySelector<HTMLElement>(".bench-parallax")!;
    let [raf, last, x, y, gx, gy] = [0, 0, 0, 0, 0, 0];
    const frame = (now: number) => {
      const k = 1 - Math.exp(-Math.min(0.05, (now - last) / 1000) * 3);
      last = now;
      x += (gx - x) * k;
      y += (gy - y) * k;
      if (Math.abs(gx - x) + Math.abs(gy - y) < 0.002) [x, y] = [gx, gy];
      for (const s of slabs) s.style.transform = `rotateY(${(4 * x).toFixed(3)}deg) rotateX(${(-1.5 * y).toFixed(3)}deg)`;
      wall.style.transform = `translate(${(-3 * x).toFixed(3)}%, ${(-2 * y).toFixed(3)}%)`;
      raf = x === gx && y === gy ? 0 : requestAnimationFrame(frame);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch" || still.matches) return;
      const r = el.getBoundingClientRect();
      gx = (((e.clientX - r.left) / r.width) * 2 - 1) * mirror;
      gy = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    box.addEventListener("pointermove", move, { passive: true });
    const cool = warm(() => {
      // Only the drawing is copied. Copied radio buttons would take the choice away from the real ones.
      const [outer, inner] = [box.cloneNode(false) as HTMLElement, el.cloneNode(false) as HTMLElement];
      outer.style.margin = inner.style.margin = "0";
      outer.setAttribute("data-live", "");
      inner.style.height = `${el.offsetHeight}px`;
      inner.append(el.querySelector(".bench-scene")!.cloneNode(true));
      outer.append(inner);
      return [outer];
    });
    return () => {
      cool();
      seen.disconnect();
      sized.disconnect();
      cancelAnimationFrame(raf);
      box.removeEventListener("pointermove", move);
    };
  }, []);

  const reset = () => {
    const { plate } = view;
    // The button leaves with the trial, so focus goes to the plate beside it instead of being lost.
    flushSync(() => show(record, plate));
    stage.current?.querySelector<HTMLInputElement>(`input[name="bench-${plate}"]:checked`)?.focus();
  };

  return (
    <div ref={band} className="bench on-dark">
      <div className="bench-gutter">
        <fieldset>
          <legend className="heading text-lg text-paper">{l.demoPick}</legend>
          <div className="bench-rail">
            {samples.map((s, i) => {
              const end = stopOf(s.response);
              return (
                <label key={s.question.id} className="bench-pick" style={{ "--reach": reachOf(s.response) } as CSSProperties} data-through={end === null || undefined}>
                  <input
                    type="radio"
                    name="bench-sample"
                    checked={i === index}
                    onChange={() => {
                      setDocId(null);
                      show(s.response, 0, i);
                    }}
                  />
                  <span aria-hidden className="bench-thread"><i /></span>
                  <span>{tx(s.question.question)}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="mt-8 flex flex-wrap items-start justify-between gap-x-12 gap-y-4">
          <div className="max-w-3xl">
            <p className="flex flex-wrap gap-x-4 text-[0.9375rem] text-fog">
              <bdi className="text-paper">{q.id}</bdi>
              <span>{q.refs.map((x) => citation(x, lang)).join(lang === "ar" ? "؛ " : "; ")}</span>
            </p>
            <p className="mt-2 text-paper">{tx(q.paraphrase)}</p>
          </div>
          <Link
            href={`/${lang}/demo/assessment?q=${q.id}`}
            className="inline-flex min-h-11 items-center font-medium text-mint underline underline-offset-8 transition-colors hover:text-paper"
          >
            {l.demoOpen}
          </Link>
        </div>
      </div>

      <div
        ref={stage}
        className="bench-stage"
        data-stop={stop ?? "through"}
        data-back={view.back || undefined}
        style={{ "--reach": reachOf(trial) } as CSSProperties}
      >
        <div aria-hidden className="bench-scene">
          <div className="bench-parallax">
            <div className="bench-glow"><div className="bench-counter"><i className="bench-haze" /><i className="bench-drift" /><i className="bench-drift bench-drift-b" /></div></div>
          </div>
          <div className="bench-floor">{PLATES.map((_, i) => <i key={i} className="bench-pool" style={{ "--n": `var(--p${i})`, "--at": PLATES[i] } as CSSProperties} data-hit={stop === i || undefined} />)}{PLATES.map((at, i) => <i key={at} className="bench-foot" style={{ "--at": at } as CSSProperties} data-lit={stop === null || i < stop || undefined} data-hit={stop === i || undefined} />)}</div>
          <div className="bench-space">
            <div className="bench-beam">
              <div className="bench-run">
                <div className="bench-counter">
                  <i className="bench-flow" />
                  <i className="bench-flow bench-flow-b" />
                </div>
              </div>
              <div className="bench-mint"><i className="bench-flow" /></div>
            </div>
            {PLATES.map((at, i) => (
              <div
                key={at}
                className="bench-slab"
                data-state={stop === null || i < stop ? "lit" : i === stop ? "stop" : "dark"}
                style={{ "--n": `var(--p${i})`, "--at": at } as CSSProperties}
              >
                <i className="bench-flare" />
                <div className="bench-turn">
                  <div className="bench-box">
                    {["back", "left", "base", "top", "side", "face"].map((f) => (
                      <i key={f} className={`bench-f bench-${f}`}><b className="bench-warm" /><b className="bench-amber" /></i>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bench-say" aria-live="polite" aria-atomic="true">
          <p key={view.turn} className="bench-word">
            <span className="heading block">{t.status[status]}<span className="sr-only">.</span></span>{" "}
            <span className="mt-1 block text-[0.9375rem] text-paper">{stop === null ? l.benchThrough : l.benchStops[stop]}</span>
            {changed && <span className="sr-only"> {l.benchTrial}</span>}
          </p>
        </div>

        <Plate
          index={0}
          title={l.demoSaid}
          value={(trial.answer ?? "unknown") as (typeof TRIAL_ANSWERS)[number]}
          options={TRIAL_ANSWERS}
          label={(a) => t.answer[a]}
          stopped={stop === 0}
          dark={false}
          onChange={(a) => show(withAnswer(trial, a))}
        >
          <p>{l.benchRecord}: <span className="text-paper">{record.answer ? t.answer[record.answer] : t.status.unanswered}</span></p>
          <p>{tx(record.notes)}</p>
        </Plate>
        <Plate
          index={1}
          title={l.demoShown}
          value={shownOf(trial)}
          options={SHOWN}
          label={(s) => (s === "none" ? l.benchNoDoc : t.support[s])}
          stopped={stop === 1}
          dark={stop === 0}
          onChange={(s) => show(withShown(trial, s), 1)}
        >
          <p>{l.benchRecord}: <span className="text-paper">{docs.length ? t.support[record.support] : l.benchNoDoc}</span></p>
          {docs.map((d) => (
            <button
              key={d.id}
              type="button"
              aria-expanded={d.id === docId}
              aria-controls="bench-doc"
              onClick={() => setDocId(d.id === docId ? null : d.id)}
              className="inline-flex min-h-11 items-center text-start text-paper underline decoration-fog underline-offset-4 transition-colors hover:text-mint"
            >
              <span><span className="sr-only">{l.demoReadDoc}: </span>{tx(d.title)}</span>
            </button>
          ))}
        </Plate>
        <Plate
          index={2}
          title={l.demoFound}
          value={trial.conclusion}
          options={allowedConclusions(trial)}
          label={(c) => t.conclusion[c]}
          stopped={stop === 2}
          dark={stop === 0 || stop === 1}
          onChange={(c) => show(withConclusion(trial, c), 2)}
        >
          <p>{l.benchRecord}: <span className="text-paper">{t.conclusion[record.conclusion]}</span></p>
          {findings.length === 0 ? <p>{l.demoNoFinding}</p> : findings.map((f) => <p key={f.id}>{tx(f.title)}</p>)}
        </Plate>

        {changed && (
          <p className="bench-trial fade" data-after={view.plate}>
            {l.benchTrial}
            <button type="button" onClick={reset}>{l.benchReset}</button>
          </p>
        )}
      </div>

      <div id="bench-doc" className="bench-gutter">
        {doc && (
          <article className="rise mt-10 rounded-sm bg-sheet px-5 py-7 text-ink sm:px-9">
            <h3 tabIndex={-1} className="heading text-xl outline-none">{tx(doc.title)}</h3>
            <p className="text-sm text-slate">{t.evidence.syntheticDoc}</p>
            <div className="mt-5 grid gap-x-12 gap-y-5 text-[0.9375rem] sm:grid-cols-2">
              {doc.sections.map((s, i) => (
                <section key={i}>
                  <h4 className="font-medium">{tx(s.heading)}</h4>
                  <p>{tx(s.body)}</p>
                </section>
              ))}
            </div>
          </article>
        )}
      </div>

    </div>
  );
}
