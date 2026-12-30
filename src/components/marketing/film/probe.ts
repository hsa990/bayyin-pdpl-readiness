/** Closing the worker as soon as it answers holds the page up for a tenth of a second, right when the first words appear. */
const CLOSE_AFTER = 4000;

/** Cheap checks first. Weak or data-saving devices keep the stills, which carry the same information. */
export async function canRender3d(): Promise<boolean> {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (nav.connection?.saveData || (nav.deviceMemory ?? 8) < 3 || (nav.hardwareConcurrency ?? 8) < 4) return false;
  if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return false;
  let worker: Worker | undefined;
  try {
    worker = new Worker(new URL("./probe.worker.ts", import.meta.url), { type: "module" });
    const asked = worker;
    return await new Promise<boolean>((resolve) => {
      asked.onmessage = (e: MessageEvent<boolean>) => resolve(e.data);
      asked.onerror = () => resolve(false);
      setTimeout(resolve, 5000, false);
    });
  } catch {
    return false;
  } finally {
    setTimeout(() => worker?.terminate(), CLOSE_AFTER);
  }
}
