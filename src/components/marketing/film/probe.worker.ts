import type { Tier } from "./storm";
import { tierOf } from "./tier";

/** Asking for a graphics context can hold a page up for a tenth of a second, so it is asked for in here,
 * and for the same card as the scene, which then finds it awake. */
let tier: Tier | null = null;
try {
  tier = tierOf(new OffscreenCanvas(1, 1).getContext("webgl2", { powerPreference: "high-performance" }));
} catch {
  // No answer is an answer: this browser cannot draw the scene.
}
self.postMessage(tier);
