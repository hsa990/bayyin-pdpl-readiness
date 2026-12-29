"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type { MotionValue } from "motion/react";
import { useEffect, useMemo, useRef } from "react";
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, LineSegments, Mesh, ShaderMaterial, type MeshBasicMaterial } from "three";
import { blend, CAMERA, mix, SHEET, type Layout } from "./layout3d";

const MINT = new Color("#8fd9be");
const AMBER = new Color("#e3a23c");
const CURVE = 14;

const vertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vPos;
  void main() {
    vUv = uv;
    vNormalV = normalMatrix * normal;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vPos = mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

// A sheet of glass with writing on it: border, heading, text lines and a status dot, all drawn in the shader.
const fragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uAlpha, uSeed, uHot, uDir;
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vPos;
  float hash(float n) { return fract(sin(n * 78.233 + uSeed * 12.9898) * 43758.5453); }
  float bar(vec2 p, float x0, float x1, float y, float h) {
    vec2 aa = fwidth(p) * 0.9;
    return smoothstep(x0 - aa.x, x0 + aa.x, p.x) * (1.0 - smoothstep(x1 - aa.x, x1 + aa.x, p.x))
      * smoothstep(y - h - aa.y, y - h + aa.y, p.y) * (1.0 - smoothstep(y + h - aa.y, y + h + aa.y, p.y));
  }
  void main() {
    vec2 size = vec2(${SHEET.w.toFixed(2)}, ${SHEET.h.toFixed(2)});
    vec2 p = (vUv - 0.5) * size;
    vec2 q = abs(p) - size * 0.5 + 0.035;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.035;
    float aa = fwidth(d);
    float inside = 1.0 - smoothstep(-aa, 0.0, d);
    float edge = inside * smoothstep(-0.008 - aa, -0.004, d);
    vec2 t = vec2((vUv.x - 0.5) * uDir + 0.5, vUv.y);
    if (!gl_FrontFacing) t.x = 1.0 - t.x;
    float ink = 0.0;
    for (int i = 0; i < 6; i++) {
      float f = float(i);
      ink += bar(t, 0.12, 0.62 + 0.27 * hash(f + 1.0), 0.66 - f * 0.085, 0.006);
    }
    float head = bar(t, 0.12, 0.38 + 0.2 * hash(9.0), 0.83, 0.016);
    vec2 c = (t - vec2(0.85, 0.83)) * size;
    float dotMask = 1.0 - smoothstep(0.035 - fwidth(c.x), 0.035, length(c));
    float fres = pow(1.0 - abs(dot(normalize(vNormalV), normalize(-vPos))), 1.6);
    vec3 glass = mix(vec3(0.022, 0.055, 0.062), uColor, 0.05 + 0.34 * fres + 0.10 * vUv.y * vUv.y + 0.14 * uHot);
    vec3 col = glass;
    float a = inside * (0.62 + 0.2 * fres);
    col = mix(col, vec3(0.72, 0.80, 0.80), ink * 0.34); a = max(a, ink * 0.6);
    col = mix(col, uColor, clamp(head + dotMask, 0.0, 1.0)); a = max(a, clamp(head + dotMask, 0.0, 1.0) * 0.95);
    col = mix(col, mix(uColor, vec3(1.0), 0.15 + uHot * 0.4), edge * 0.85); a = max(a, edge * 0.9);
    float depth = smoothstep(16.5, 9.5, -vPos.z);
    gl_FragColor = vec4(col, a * uAlpha * (0.45 + 0.55 * depth));
    #include <colorspace_fragment>
  }
`;

type Props = { layout: Layout; stage: MotionValue<number>; dir: 1 | -1; onHover: (i: number | null) => void; onPick: (i: number) => void };

function Scene({ layout, stage, dir, onHover, onPick }: Props) {
  const root = useRef<Group>(null);
  const sheets = useRef<(Mesh | null)[]>([]);
  const nodes = useRef<(Group | null)[]>([]);
  const lines = useRef<LineSegments>(null);
  const spine = useRef<Mesh>(null);
  // Starting at "scattered" makes the first thing on screen the sheets coming together.
  const current = useRef(1);
  const hot = useRef<number | null>(null);
  const invalidate = useThree((s) => s.invalidate);
  const count = layout.poses[0]!.length;

  const uniforms = useMemo(
    () => Array.from({ length: count }, (_, i) => ({
      uColor: { value: MINT.clone() }, uAlpha: { value: 0 }, uSeed: { value: i + 1 }, uHot: { value: 0 }, uDir: { value: dir },
    })),
    [count, dir],
  );
  const lineGeometry = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(count * CURVE * 6), 3));
    g.setAttribute("color", new BufferAttribute(new Float32Array(count * CURVE * 8), 4));
    return g;
  }, [count]);
  useEffect(() => () => lineGeometry.dispose(), [lineGeometry]);

  useEffect(() => {
    invalidate();
    const stop = stage.on("change", () => invalidate());
    const move = () => window.scrollY < window.innerHeight * STORY_SCREENS && invalidate();
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      stop();
      window.removeEventListener("pointermove", move);
    };
  }, [invalidate, stage]);

  useFrame(({ viewport, pointer, size }, rawDelta) => {
    const group = root.current;
    const line = lines.current;
    if (!group || !line) return;
    const delta = Math.min(rawDelta, 0.05);
    const target = stage.get();
    const damp = 1 - Math.exp(-delta * 4.5);
    current.current += (target - current.current) * damp;
    const s = current.current;
    let moving = Math.abs(target - s) > 0.0008;

    const wide = size.width >= 1024;
    const room = wide ? viewport.width * 0.58 : viewport.width;
    const scale = Math.min(1, room / 7.4);
    group.scale.setScalar(scale);
    group.position.x = wide ? dir * viewport.width * 0.21 : 0;
    const ry = pointer.x * 0.16;
    const rx = -pointer.y * 0.08;
    group.rotation.y += (ry - group.rotation.y) * damp;
    group.rotation.x += (rx - group.rotation.x) * damp;
    moving ||= Math.abs(ry - group.rotation.y) + Math.abs(rx - group.rotation.x) > 0.0015;

    const pos = line.geometry.getAttribute("position") as BufferAttribute;
    const col = line.geometry.getAttribute("color") as BufferAttribute;
    let v = 0;
    for (let i = 0; i < count; i++) {
      const mesh = sheets.current[i];
      if (!mesh) continue;
      const { from, t } = blend(s, i);
      const a = layout.poses[from]![i]!;
      const b = layout.poses[from + 1]![i]!;
      const x = mix(a.p[0], b.p[0], t);
      const y = mix(a.p[1], b.p[1], t);
      const z = mix(a.p[2], b.p[2], t) + Math.sin(Math.PI * t) * 0.6;
      mesh.position.set(x, y, z);
      mesh.rotation.set(mix(a.r[0], b.r[0], t), mix(a.r[1], b.r[1], t), mix(a.r[2], b.r[2], t));
      const u = (mesh.material as ShaderMaterial).uniforms as (typeof uniforms)[number];
      const heat = hot.current === i ? 1 : 0;
      u.uHot.value += (heat - u.uHot.value) * (1 - Math.exp(-delta * 12));
      moving ||= Math.abs(heat - u.uHot.value) > 0.01;
      mesh.scale.setScalar(mix(a.scale, b.scale, t) * (1 + u.uHot.value * 0.05));
      u.uAlpha.value = mix(a.alpha, b.alpha, t);
      u.uColor.value.lerpColors(MINT, AMBER, mix(a.amber, b.amber, t));

      const tx = mix(a.to[0], b.to[0], t);
      const ty = mix(a.to[1], b.to[1], t);
      const tz = mix(a.to[2], b.to[2], t);
      const link = mix(a.link, b.link, t) * (0.5 + u.uHot.value * 0.5);
      const cx = x * 0.35 + tx * 0.65;
      for (let k = 0; k < CURVE; k++)
        for (const w of [k / CURVE, (k + 1) / CURVE]) {
          const m = 1 - w;
          pos.setXYZ(v, m * m * x + 2 * m * w * cx + w * w * tx, m * m * y + 2 * m * w * ty + w * w * ty, m * m * z + 2 * m * w * tz + w * w * tz);
          const c = u.uColor.value;
          col.setXYZW(v, c.r, c.g, c.b, link);
          v++;
        }
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;

    const { from, t } = blend(s, 8);
    nodes.current.forEach((node, k) => {
      if (!node) return;
      const alpha = mix(layout.nodes[from]![k]!.alpha, layout.nodes[from + 1]![k]!.alpha, t);
      node.visible = alpha > 0.01;
      node.children.forEach((child, c) => {
        ((child as Mesh).material as MeshBasicMaterial).opacity = alpha * (c === 0 ? 1 : 0.55);
      });
      if (k === 0 && spine.current) (spine.current.material as MeshBasicMaterial).opacity = alpha * 0.55;
    });
    if (moving) invalidate();
  });

  const nodeSpan = layout.nodes[0]![0]!.p[1] * 2;
  return (
    <group ref={root}>
      <lineSegments ref={lines} geometry={lineGeometry} frustumCulled={false} renderOrder={-1}>
        <lineBasicMaterial vertexColors transparent depthWrite={false} />
      </lineSegments>
      <mesh ref={spine}>
        <cylinderGeometry args={[0.012, 0.012, nodeSpan, 6]} />
        <meshBasicMaterial color={MINT} transparent />
      </mesh>
      {layout.nodes[0]!.map((node, k) => (
        <group key={k} position={node.p} ref={(g) => { nodes.current[k] = g; }}>
          <mesh>
            <sphereGeometry args={[0.065, 16, 12]} />
            <meshBasicMaterial color={MINT} transparent />
          </mesh>
          <mesh rotation={[Math.PI / 2 - 0.18, 0, 0]}>
            <torusGeometry args={[0.42, 0.006, 6, 56]} />
            <meshBasicMaterial color={MINT} transparent />
          </mesh>
        </group>
      ))}
      {uniforms.map((u, i) => (
        <mesh
          key={i}
          ref={(m) => { sheets.current[i] = m; }}
          onPointerOver={(e) => { e.stopPropagation(); hot.current = i; onHover(i); invalidate(); }}
          onPointerOut={() => { if (hot.current === i) { hot.current = null; onHover(null); invalidate(); } }}
          onClick={(e) => { e.stopPropagation(); onPick(i); }}
        >
          <planeGeometry args={[SHEET.w, SHEET.h]} />
          <shaderMaterial uniforms={u} vertexShader={vertex} fragmentShader={fragment} transparent depthWrite={false} side={DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}

/** Pointer parallax only matters while the story is on screen. */
const STORY_SCREENS = 6;

export default function SceneGl({ onReady, onLost, ...props }: Props & { onReady: () => void; onLost: () => void }) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, typeof window !== "undefined" && window.innerWidth < 1024 ? 1.5 : 1.75]}
      camera={{ position: [0, 0, CAMERA.z], fov: CAMERA.fov, near: 1, far: 40 }}
      gl={{ antialias: true, alpha: true, powerPreference: "default" }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener("webglcontextlost", onLost);
        requestAnimationFrame(onReady);
      }}
    >
      <Scene {...props} />
    </Canvas>
  );
}
