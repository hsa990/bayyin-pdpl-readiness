import type { NodeState, Trace } from "@/domain/trace";
import { cn } from "@/lib/cn";

const good = { light: "var(--color-emerald)", dark: "var(--color-mint)" };
const warn = { light: "var(--color-amber-line)", dark: "var(--color-amber-line)" };
const idle = { light: "var(--color-line-strong)", dark: "var(--color-slate)" };
const base = { light: "var(--color-sheet)", dark: "var(--color-ink)" };
type Mode = "light" | "dark";

/** Each state differs in shape as well as colour. */
export function TraceNode({ x, y, state, mode = "light", r = 6 }: { x: number; y: number; state: NodeState; mode?: Mode; r?: number }) {
  if (state === "full") return <circle cx={x} cy={y} r={r} fill={good[mode]} />;
  if (state === "issue")
    return <rect x={x - r * 0.85} y={y - r * 0.85} width={r * 1.7} height={r * 1.7} fill={warn[mode]} transform={`rotate(45 ${x} ${y})`} />;
  if (state === "part")
    return (
      <>
        <circle cx={x} cy={y} r={r - 1} fill={base[mode]} stroke={warn[mode]} strokeWidth="2" />
        <path d={`M${x} ${y - r + 1} a${r - 1} ${r - 1} 0 0 0 0 ${2 * r - 2}z`} fill={warn[mode]} />
      </>
    );
  return <circle cx={x} cy={y} r={r - 1} fill={base[mode]} stroke={idle[mode]} strokeWidth="1.5" />;
}

/** Answer, evidence, review on one line. Decorative on its own: pair it with the status in words. */
export function TraceLine({ trace, mode = "light", className }: { trace: Trace; mode?: Mode; className?: string }) {
  const states = [trace.answer, trace.evidence, trace.review];
  return (
    <svg viewBox="0 0 96 16" aria-hidden className={cn("h-4 w-24 shrink-0 rtl:-scale-x-100", className)}>
      {[0, 1].map((i) => {
        const joined = states[i] === "full" && states[i + 1] === "full";
        return (
          <line
            key={i}
            x1={8 + i * 40}
            x2={48 + i * 40}
            y1="8"
            y2="8"
            stroke={joined ? good[mode] : idle[mode]}
            strokeWidth={joined ? 2.5 : 1.25}
            strokeDasharray={joined ? undefined : "2 4"}
          />
        );
      })}
      {states.map((s, i) => (
        <TraceNode key={i} x={8 + i * 40} y={8} state={s} mode={mode} />
      ))}
    </svg>
  );
}

export const Mark = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 28 20" aria-hidden className={className}>
    <path d="M4 16 14 10 24 4" stroke="currentColor" strokeWidth="1.5" fill="none" />
    <circle cx="4" cy="16" r="2.6" fill="currentColor" />
    <circle cx="14" cy="10" r="2.6" fill="currentColor" />
    <circle cx="24" cy="4" r="3.4" fill="currentColor" />
  </svg>
);
