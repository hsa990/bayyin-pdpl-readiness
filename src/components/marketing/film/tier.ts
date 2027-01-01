import type { Tier } from "./storm";

/** Some browsers stand in for a graphics card on the processor. Their name says so. The context is given back at once. */
export function tierOf(gl: WebGL2RenderingContext | null): Tier | null {
  if (!gl) return null;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer) ? "soft" : "card";
}
