/** Asking for a graphics context can hold a page up for a tenth of a second, so it is asked for in here. */
function hasGraphicsCard() {
  try {
    const gl = new OffscreenCanvas(1, 1).getContext("webgl2", { failIfMajorPerformanceCaveat: true });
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

self.postMessage(hasGraphicsCard());

export {};
