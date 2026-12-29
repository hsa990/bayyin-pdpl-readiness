"use client";

import { useMotionValue, useReducedMotion, type MotionValue } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { QUESTIONS } from "@/domain/questions";
import type { ItemStatus } from "@/domain/status";
import { useLang } from "@/i18n/provider";
import { cn } from "@/lib/cn";
import { buildLayout, STAGES } from "./layout3d";
import { SceneSvg } from "./scene-svg";

const SceneGl = dynamic(() => import("./scene-gl"), { ssr: false });

/** Cheap checks first. Small or data-saving devices keep the static drawing, which carries the same information. */
function canRender3d() {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (nav.connection?.saveData || (nav.deviceMemory ?? 8) < 3 || (nav.hardwareConcurrency ?? 8) < 4) return false;
  try {
    const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return gl !== null;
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
      update();
    };
    const update = () => {
      // Below the wide layout the scene covers the top of the screen, so the reading line sits lower.
      const line = window.scrollY + window.innerHeight * (window.innerWidth >= 1024 ? 0.5 : 0.72);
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

export function Story({ statuses }: { statuses: ItemStatus[] }) {
  const { lang, t, tx } = useLang();
  const router = useRouter();
  const dir = lang === "ar" ? -1 : 1;
  const layout = useMemo(
    () => buildLayout(statuses.map((s) => s !== "supported" && s !== "not-applicable" && s !== "awaiting-review"), dir),
    [statuses, dir],
  );
  const reduced = useReducedMotion();
  const stage = useMotionValue(0);
  const section = useRef<HTMLElement>(null);
  const step = useStage(section, stage);
  const [webgl, setWebgl] = useState<"off" | "loading" | "ready">("off");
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

  const show3d = !reduced && webgl !== "off";

  return (
    <section ref={section} className="on-dark relative flex flex-col bg-ink text-paper">
      <div
        data-stage="0"
        className="pointer-events-none relative z-10 order-1 flex flex-col justify-center px-6 pb-6 pt-28 sm:px-10 lg:min-h-dvh lg:pb-20 lg:pt-20 xl:px-20"
      >
        <div className="pointer-events-auto max-w-[34rem]">
          <h1 className="display text-[clamp(2.75rem,6.2vw,5.25rem)]">{t.landing.heroTitle}</h1>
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

      <div className="sticky top-0 z-[5] order-2 h-[44svh] bg-ink lg:absolute lg:inset-0 lg:z-0 lg:h-auto">
      <div role="img" aria-label={t.landing.sceneAlt} className="relative h-full overflow-hidden lg:sticky lg:top-0 lg:h-dvh">
        <div
          className={cn(
            "absolute inset-0 transition-opacity duration-300 lg:start-[42%]",
            show3d && webgl === "ready" && "opacity-0",
          )}
        >
          <SceneSvg layout={layout} stage={Math.min(STAGES - 1, step)} dir={dir} />
        </div>
        {show3d && (
          <div className={cn("absolute inset-0 transition-opacity duration-300", webgl !== "ready" && "opacity-0")}>
            <SceneGl
              layout={layout}
              stage={stage}
              dir={dir}
              onHover={setHover}
              onPick={(i) => router.push(`/${lang}/demo/assessment?q=${QUESTIONS[i]!.id}`)}
              onReady={() => setWebgl("ready")}
              onLost={() => setWebgl("off")}
            />
          </div>
        )}
        {/* Supplementary to the preview further down, which offers the same records to everyone. */}
        <p aria-hidden className="pointer-events-none absolute bottom-8 end-10 hidden w-[36%] min-h-12 text-end text-sm text-fog lg:block">
          {hover === null ? (
            show3d && t.landing.sceneHint
          ) : (
            <>
              <span className="text-paper">{tx(QUESTIONS[hover]!.question)}</span>
              <br />
              {t.status[statuses[hover]!]}
            </>
          )}
        </p>
      </div>
      </div>

      <ol id="story" className="pointer-events-none relative z-[1] order-3 scroll-mt-0">
        {t.landing.stages.map((s, i) => (
          <li
            key={s.title}
            data-stage={i + 1}
            className="flex min-h-[62svh] flex-col justify-center px-6 py-14 sm:px-10 lg:min-h-dvh lg:py-0 xl:px-20"
          >
            <div className="pointer-events-auto max-w-[27rem]">
              <h2 className="display text-[clamp(2rem,3.8vw,3.25rem)]">{s.title}</h2>
              <p className="mt-5 text-lg text-fog">{s.body}</p>
              <p className="sr-only">{s.alt}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
