"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { COUNT, LINTELS, SLAB_Z, SLIT, slitHeight } from "./film/world";
import "./daylight.css";

const K = 10 / SLIT.long;
/** Each slit, cut by its own lintels. Every band is treated alike: window light says nothing about a record. */
const BANDS = Array.from({ length: COUNT }, (_, i) => {
  const cuts = LINTELS[i]!;
  const top = slitHeight(i);
  const edges = [0, ...cuts.flat(), top];
  return Array.from({ length: cuts.length + 1 }, (_v, k) => [edges[k * 2]!, Math.min(top, edges[k * 2 + 1]!)] as const)
    .filter(([a, b]) => b > a)
    .map(([a, b]) => ({ x: SLAB_Z[i]! - SLAB_Z[0]! + 0.1, y: a * K, h: (b - a) * K }));
}).flat();

/** Behind the reading sections. The content holds still, the light does not. */
export function Daylight({ children }: { children: ReactNode }) {
  const wrap = useRef<HTMLDivElement>(null);
  const sky = useRef<HTMLDivElement>(null);
  const lean = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const [box, light, bands] = [wrap.current!, sky.current!, lean.current!];
    const seen = new IntersectionObserver(([e]) => light.toggleAttribute("data-live", e!.isIntersecting));
    seen.observe(box);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mirror = document.documentElement.dir === "rtl" ? -1 : 1;
    let [raf, last, x, goal] = [0, 0, 0, 0];
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      x += (goal - x) * (1 - Math.exp(-dt * 3));
      if (Math.abs(goal - x) < 0.001) x = goal;
      bands.style.transform = `translateX(${(5 * x).toFixed(3)}vw) skewX(${(-24 + 6 * x).toFixed(3)}deg)`;
      raf = x === goal ? 0 : requestAnimationFrame(frame);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch" || still.matches) return;
      goal = ((e.clientX / window.innerWidth) * 2 - 1) * mirror;
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    box.addEventListener("pointermove", move, { passive: true });
    return () => {
      seen.disconnect();
      cancelAnimationFrame(raf);
      box.removeEventListener("pointermove", move);
    };
  }, []);

  return (
    <div ref={wrap} className="relative isolate bg-[#e6e2d6] print:mt-0 print:bg-transparent lg:motion-safe:-mt-[6svh]">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 print:hidden">
        <div ref={sky} className="daylight sticky top-0 h-dvh overflow-hidden">
          <div className="sun-a absolute -inset-x-[25vw] -top-[15%] h-[130%]">
            <div className="sun-b size-full">
              <div ref={lean} className="sun-lean size-full">
                <svg viewBox="0 0 28.3 10" preserveAspectRatio="none" className="size-full">
                  <filter id="penumbra" x="-5%" y="-5%" width="110%" height="110%">
                    <feGaussianBlur stdDeviation="0.05 0.06" />
                  </filter>
                  <g fill="#fffaf0" filter="url(#penumbra)">
                    {BANDS.map((b, i) => (
                      <rect key={i} x={b.x.toFixed(3)} y={b.y.toFixed(3)} width="0.62" height={b.h.toFixed(3)} />
                    ))}
                  </g>
                </svg>
              </div>
            </div>
          </div>
          <div className="sun-cloud" />
        </div>
        <div className="daylight-veil absolute inset-x-0 top-0 h-[16svh]" />
      </div>
      {children}
    </div>
  );
}
