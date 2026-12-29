"use client";

import { Pause, Play } from "lucide-react";
import { useLang } from "@/i18n/provider";
import { setMotion, useMotion } from "./motion";

/** The name changes with the state, so there is no pressed state on top of it. Hidden with reduced motion, where nothing moves. */
export function MotionSwitch() {
  const { t } = useLang();
  const motion = useMotion();
  const playing = motion === "play";
  const Icon = playing ? Pause : Play;
  return (
    <button
      type="button"
      onClick={() => setMotion(playing ? "pause" : "play")}
      className="on-dark group fixed bottom-4 z-30 max-xl:end-4 xl:start-4 flex h-11 items-center rounded-full border border-fog bg-ink text-sm text-paper transition-colors hover:border-mint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint motion-reduce:hidden print:hidden"
    >
      <span className="grid size-[2.625rem] shrink-0 place-items-center">
        <Icon size={18} aria-hidden />
      </span>
      <span className="sr-only group-hover:not-sr-only group-hover:pe-4 group-focus-visible:not-sr-only group-focus-visible:pe-4">
        {playing ? t.landing.motionPause : t.landing.motionPlay}
      </span>
    </button>
  );
}
