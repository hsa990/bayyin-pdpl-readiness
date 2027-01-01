import type { Tier } from "./storm";
import { tierOf } from "./tier";

/** Closing the worker as soon as it answers holds the page up for a tenth of a second, right when the first words appear. */
const CLOSE_AFTER = 4000;

/**
 * Who draws the scene: a graphics card, or the processor on its behalf. Both are fine, they only get different amounts of
 * work. Null means no live scene: the browser cannot draw one, or the visitor asked for less data.
 */
export async function findTier(): Promise<Tier | null> {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (connection?.saveData) return null;
  if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return askHere();
  let worker: Worker | undefined;
  try {
    worker = new Worker(new URL("./probe.worker.ts", import.meta.url), { type: "module" });
    const asked = worker;
    return await new Promise<Tier | null>((resolve) => {
      asked.onmessage = (e: MessageEvent<Tier | null>) => resolve(e.data);
      asked.onerror = () => resolve(askHere());
      // No answer yet: the lighter amount of work runs everywhere.
      setTimeout(resolve, 2500, "soft");
    });
  } catch {
    return askHere();
  } finally {
    setTimeout(() => worker?.terminate(), CLOSE_AFTER);
  }
}

const askHere = () => tierOf(document.createElement("canvas").getContext("webgl2"));
