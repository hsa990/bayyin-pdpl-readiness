"use client";

import { Pause, Play } from "lucide-react";
import { useLang } from "@/i18n/provider";
import { setMotion, useMotion } from "./motion";

/** In the header, and only while the live scene is there. The name changes with the state, so there is no pressed state on top of it. */
export function MotionSwitch() {
  const { t } = useLang();
  const playing = useMotion() === "play";
  const Icon = playing ? Pause : Play;
  const label = playing ? t.landing.motionPause : t.landing.motionPlay;
  return (
    <button
      type="button"
      title={label}
      onClick={() => setMotion(playing ? "pause" : "play")}
      className="scene-switch size-11 shrink-0 place-items-center"
    >
      <Icon size={18} aria-hidden />
      <span className="sr-only">{label}</span>
    </button>
  );
}
