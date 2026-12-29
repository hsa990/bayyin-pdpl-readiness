import { HalfFloatType, ShaderMaterial, Vector2, WebGLRenderTarget, type WebGLRenderer } from "three";
import { FullScreenQuad, Pass } from "three/addons/postprocessing/Pass.js";
import { blurFragment, downFragment, gradeFragment, quadVertex } from "./shaders";

const target = () => new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
const make = (fragmentShader: string, uniforms: Record<string, { value: unknown }>) =>
  new ShaderMaterial({ vertexShader: quadVertex, fragmentShader, uniforms, depthTest: false, depthWrite: false });

/** Bloom at three sizes, vignette, highlight shoulder and still grain, in one pass over the HDR frame. */
export class Cinema extends Pass {
  private levels = [4, 8, 16].map((k) => ({ k, a: target(), b: target() }));
  private down = make(downFragment, { tex: { value: null }, texel: { value: new Vector2() }, cut: { value: 0.85 } });
  private blur = make(blurFragment, { tex: { value: null }, texel: { value: new Vector2() } });
  readonly grade = make(gradeFragment, {
    tex: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null }, bloom: { value: 0.3 }, vignette: { value: 0.28 },
  });
  private quad = new FullScreenQuad(this.down);

  override setSize(w: number, h: number) {
    for (const { k, a, b } of this.levels) for (const t of [a, b]) t.setSize(Math.max(1, Math.round(w / k)), Math.max(1, Math.round(h / k)));
  }
  private draw(gl: WebGLRenderer, material: ShaderMaterial, to: WebGLRenderTarget) {
    this.quad.material = material;
    gl.setRenderTarget(to);
    this.quad.render(gl);
  }
  override render(gl: WebGLRenderer, write: WebGLRenderTarget, read: WebGLRenderTarget) {
    const g = this.grade.uniforms;
    if (g.bloom!.value > 0) {
      let from = read;
      this.levels.forEach(({ a, b }, i) => {
        const d = this.down.uniforms;
        d.tex!.value = from.texture;
        d.cut!.value = i === 0 ? 0.85 : 0;
        (d.texel!.value as Vector2).set(1 / from.width, 1 / from.height);
        this.draw(gl, this.down, a);
        const u = this.blur.uniforms;
        u.tex!.value = a.texture;
        (u.texel!.value as Vector2).set(1 / a.width, 0);
        this.draw(gl, this.blur, b);
        u.tex!.value = b.texture;
        (u.texel!.value as Vector2).set(0, 1 / a.height);
        this.draw(gl, this.blur, a);
        g[`b${i}`]!.value = a.texture;
        from = a;
      });
    }
    g.tex!.value = read.texture;
    this.draw(gl, this.grade, write);
  }
  override dispose() {
    for (const { a, b } of this.levels) { a.dispose(); b.dispose(); }
    for (const m of [this.down, this.blur, this.grade]) m.dispose();
    this.quad.dispose();
  }
}
