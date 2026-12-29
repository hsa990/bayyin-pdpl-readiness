"use client";

import { useMotionValue, useReducedMotion, type MotionValue } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { QUESTIONS } from "@/domain/questions";
import { useLang } from "@/i18n/provider";
import { cn } from "@/lib/cn";
import { HallStill } from "./film/still";
import { LAST_STAGE, markOf, type Mark, type SlabRecord } from "./film/world";

const StageGl = dynamic(() => import("./film/stage-gl"), { ssr: false });

/** Cheap checks first. Small or data-saving devices keep the still, which carries the same information. */
function canRender3d() {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (nav.connection?.saveData || (nav.deviceMemory ?? 8) < 3 || (nav.hardwareConcurrency ?? 8) < 4) return false;
  try {
    const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    // Some browsers emulate a graphics card on the processor without saying so. The scene would freeze the page there.
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer);
  } catch {
    return false;
  }
}

/** Follows native scrolling: the stage is wherever the copy blocks are relative to the reading line. */
function useStage(section: RefObject<HTMLElement | null>, stage: MotionValue<number>) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const blocks = [...(section.current?.querySelectorAll<HTMLElement>("[data-stage]") ?? [])];
    let centers: number[] = [];
    const measure = () => {
      centers = blocks.map((b) => {
        const r = b.getBoundingClientRect();
        return r.top + window.scrollY + r.height / 2;
      });
      // Before any scrolling the hall is always at its opening, whatever the screen shape.
      if (window.innerWidth < 1024 && centers[0] !== undefined) centers[0] = Math.max(centers[0], window.innerHeight * 0.76);
      update();
    };
    const update = () => {
      // Below the wide layout the scene covers the top of the screen, so the reading line sits lower.
      const line = window.scrollY + window.innerHeight * (window.innerWidth >= 1024 ? 0.5 : 0.76);
      let s = 0;
      for (let i = 0; i < centers.length - 1; i++) {
        const [a, b] = [centers[i]!, centers[i + 1]!];
        if (line >= a) s = i + Math.min(1, (line - a) / (b - a));
      }
      stage.set(s);
      setStep(Math.round(s));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", update);
    };
  }, [section, stage]);
  return step;
}

/** The five ways a line can end, drawn small. Shape carries the meaning, colour only repeats it. */
function LineKey({ mark }: { mark: Mark }) {
  return (
    <svg viewBox="0 0 44 10" aria-hidden className="h-2.5 w-11 shrink-0 rtl:-scale-x-100">
      <path d={mark === "closed" ? "M0 5H44" : "M0 5H20"} stroke="#d6f0e6" strokeWidth="2.5" opacity={mark === "closed" ? 0.4 : 1} />
      {mark === "full" && <path d="M20 5H44" stroke="#8fd9be" strokeWidth="2.5" />}
      {mark === "fading" && <path d="M22 5H38" stroke="#8fd9be" strokeWidth="2.5" strokeDasharray="4 3" opacity="0.8" />}
      {mark === "gap" && <rect x="20" width="10" height="10" fill="#e3a23c" />}
      {mark === "open" && <rect x="21" y="1" width="8" height="8" fill="none" stroke="#e3a23c" strokeWidth="2" />}
    </svg>
  );
}

export function Story({ records }: { records: SlabRecord[] }) {
  const { lang, t, tx } = useLang();
  const router = useRouter();
  const dir = lang === "ar" ? -1 : 1;
  const marks = useMemo(() => records.map((r) => markOf(r.status)), [records]);
  const etchings = useMemo(() => QUESTIONS.map((q) => ({ id: q.id, text: q.question[lang] })), [lang]);
  const tally = ([["full", "supported"], ["fading", "awaiting"], ["gap", "gap"], ["open", "open"], ["closed", "closed"]] as const).map(
    ([mark, key]) => ({ mark, label: t.landing.tally[key], count: marks.filter((m) => m === mark).length }),
  );
  const reduced = useReducedMotion();
  const stage = useMotionValue(0);
  const section = useRef<HTMLElement>(null);
  const step = useStage(section, stage);
  const [webgl, setWebgl] = useState<"off" | "loading" | "ready">("off");
  const paper = useRef<HTMLDivElement>(null);
  const ground = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const fade = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    if (reduced) return;
    // The headline and static drawing paint first. 3D is fetched only once the browser is idle.
    const start = () => canRender3d() && setWebgl("loading");
    const id = "requestIdleCallback" in window ? window.requestIdleCallback(start, { timeout: 1500 }) : undefined;
    const timer = id === undefined ? setTimeout(start, 600) : undefined;
    return () => {
      if (id !== undefined) window.cancelIdleCallback(id);
      clearTimeout(timer);
    };
  }, [reduced]);

  // Daylight takes over the screen just before the door does.
  useEffect(() => {
    const paint = (s: number) => {
      const unit = (v: number) => String(Math.min(1, Math.max(0, v)));
      for (const shade of [scrim, fade]) if (shade.current) shade.current.style.opacity = unit((4.62 - s) / 0.25);
      if (paper.current) paper.current.style.opacity = unit((s - 4.72) / 0.2);
      if (ground.current) ground.current.style.opacity = unit((s - 4.48) / 0.24);
    };
    paint(stage.get());
    return stage.on("change", paint);
  }, [stage]);

  const show3d = !reduced && webgl !== "off";
  const onPick = (i: number) => router.push(`/${lang}/demo/assessment?q=${QUESTIONS[i]!.id}`);

  return (
    <section ref={section} className="on-dark relative flex flex-col bg-ink text-paper print:bg-paper print:text-ink print:[&_p]:text-ink print:[&_svg]:hidden">
      <div
        data-stage="0"
        className="pointer-events-none relative z-10 order-1 flex flex-col justify-center px-6 pb-8 pt-28 sm:px-10 lg:min-h-dvh lg:pb-16 lg:pt-20 xl:px-(--gutter)"
      >
        <div className="pointer-events-auto max-w-[36rem]">
          <h1 className="display text-[clamp(2.75rem,6.4vw,6rem)]">{t.landing.heroTitle}</h1>
          <p className="mt-6 max-w-md text-lg text-fog sm:text-xl">{t.landing.heroBody}</p>
          <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-4">
            <Link
              href={`/${lang}/demo`}
              className="inline-flex min-h-13 items-center rounded-md bg-mint px-6 text-lg font-medium text-ink transition-colors hover:bg-white"
            >
              {t.landing.ctaPrimary}
            </Link>
            <a href="#story" className="inline-flex min-h-11 items-center text-lg underline decoration-steel underline-offset-8 transition-colors hover:decoration-mint">
              {t.landing.ctaSecondary}
            </a>
          </div>
          <p className="mt-10 max-w-md text-sm text-fog">{t.landing.heroNote}</p>
        </div>
      </div>

      <div className="print:hidden sticky top-0 z-[5] order-2 h-[52svh] bg-ink lg:absolute lg:inset-0 lg:z-0 lg:h-auto">
        <div className="relative h-full overflow-hidden lg:sticky lg:top-0 lg:h-dvh">
          <div role="img" aria-label={t.landing.sceneAlt} className="absolute inset-0">
            <div className={cn("film-still absolute inset-0 transition-opacity duration-500", show3d && webgl === "ready" && "opacity-0")} data-step={step}>
              <HallStill records={records} step={step} dir={dir} />
            </div>
            {show3d && (
              <div className={cn("absolute inset-0 transition-opacity duration-500", webgl !== "ready" && "opacity-0")}>
                <StageGl
                  records={records}
                  etchings={etchings}
                  stage={stage}
                  dir={dir}
                  onHover={setHover}
                  onPick={onPick}
                  onReady={() => setWebgl("ready")}
                  onLost={() => setWebgl("off")}
                />
              </div>
            )}
          </div>
          <div ref={scrim} aria-hidden className="film-scrim pointer-events-none absolute inset-0 hidden lg:block" />
          <div ref={fade} aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-linear-to-b from-transparent to-ink lg:hidden" />
          {/* A shortcut for the pointer. The link to all questions below opens the same records for everyone. */}
          <p
            aria-hidden
            className={cn(
              "pointer-events-none absolute bottom-8 end-10 hidden max-w-[26rem] rounded-md bg-ink/90 px-4 py-3 text-end text-sm text-fog transition-opacity duration-200 lg:block",
              (!show3d || step > 4 || (hover === null && step > 0)) && "opacity-0",
            )}
          >
            {hover === null ? (
              t.landing.sceneHint
            ) : (
              <>
                <span className="text-paper">{tx(QUESTIONS[hover]!.question)}</span>
                <br />
                {t.status[records[hover]!.status]}
              </>
            )}
          </p>
          <div ref={paper} aria-hidden className="pointer-events-none absolute inset-0 bg-paper opacity-0" />
        </div>
      </div>

      <ol className="pointer-events-none relative z-[1] order-3">
        {t.landing.stages.map((s, i) => (
          <li
            key={s.title}
            data-stage={i + 1}
            className={cn(
              "flex min-h-[72svh] print:min-h-0! print:py-6! flex-col justify-center px-6 py-14 sm:px-10 lg:py-0 xl:px-(--gutter)",
              ["lg:min-h-[110svh]", "lg:min-h-[130svh]", "lg:min-h-[160svh]", "lg:min-h-[130svh]"][i],
            )}
          >
            {/* On small screens the hall covers the top of the page, so jumps have to land below it. */}
            <div id={i === 0 ? "story" : undefined} className="pointer-events-auto max-w-[27rem] scroll-mt-[calc(52svh-3rem)] lg:scroll-mt-[30svh]">
              <h2 className="display scroll-mt-[calc(52svh-3rem)] lg:scroll-mt-0 text-[clamp(2.25rem,4.4vw,4rem)]">{s.title}</h2>
              <p className="mt-5 text-lg text-fog">{s.body}</p>
              <p className="sr-only">{s.alt}</p>
              {i === 2 && (
                <>
                  <ul className="mt-5 space-y-1.5 lg:mt-8 lg:space-y-2.5">
                    {tally.map((x) => (
                      <li key={x.mark} className="flex items-center gap-4">
                        <LineKey mark={x.mark} />
                        <span>
                          {x.label}: {x.count}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <Link href={`/${lang}/demo/assessment`} className="mt-3 inline-flex lg:mt-5 min-h-11 items-center underline decoration-steel underline-offset-8 transition-colors hover:decoration-mint">
                    {t.landing.allQuestions}
                  </Link>
                </>
              )}
            </div>
          </li>
        ))}
      </ol>
      {/* The walk through the door. Nothing to read here: the light becomes the next page. */}
      <div aria-hidden className="print:hidden pointer-events-none relative order-4 h-[60svh] motion-reduce:h-0 lg:h-[125svh]">
        <div ref={ground} className="absolute inset-x-0 -top-[24svh] bottom-0 bg-paper opacity-0 motion-reduce:hidden lg:hidden" />
        <span data-stage={LAST_STAGE} className="relative top-[64%] block" />
      </div>
    </section>
  );
}
