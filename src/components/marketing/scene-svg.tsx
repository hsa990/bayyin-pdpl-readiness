import { CAMERA, SHEET, VIEW_HEIGHT, type Layout, type Pose, type Vec3 } from "./layout3d";

const n = (v: number) => Math.round(v * 1000) / 1000;

function project([x, y, z]: Vec3): [number, number] {
  const k = CAMERA.z / (CAMERA.z - z);
  return [n(x * k), n(-y * k)];
}

function onSheet(pose: Pose, u: number, v: number): [number, number] {
  let [x, y, z]: Vec3 = [u * SHEET.w * pose.scale, v * SHEET.h * pose.scale, 0];
  const [rx, ry, rz] = pose.r;
  // Same order as three.js XYZ Euler angles: Z first, then Y, then X.
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  return project([x + pose.p[0], y + pose.p[1], z + pose.p[2]]);
}

const LINES = [0.62, 0.8, 0.7, 0.78, 0.5];

/** The static version of the scene: server rendered, no JavaScript, no WebGL. */
export function SceneSvg({ layout, stage, dir }: { layout: Layout; stage: number; dir: 1 | -1 }) {
  const poses = layout.poses[stage]!;
  const nodes = layout.nodes[stage]!;
  const order = poses.map((_, i) => i).sort((a, b) => poses[a]!.p[2] - poses[b]!.p[2]);
  const w = 7.4;
  return (
    <svg viewBox={`${-w / 2} ${n(-VIEW_HEIGHT / 2)} ${w} ${n(VIEW_HEIGHT)}`} aria-hidden className="size-full">
      <g fill="none" strokeWidth="0.014">
        {nodes[0]!.alpha > 0 && (
          <path d={`M0 ${-nodes[0]!.p[1]}V${-nodes.at(-1)!.p[1]}`} stroke="#8fd9be" opacity={0.6 * nodes[0]!.alpha} />
        )}
        {poses.map((p, i) => {
          if (p.link === 0) return null;
          const [x1, y1] = project(p.p);
          const [x2, y2] = project(p.to);
          return (
            <path key={i} d={`M${x1} ${y1}Q${n(x1 * 0.35 + x2 * 0.65)} ${y2} ${x2} ${y2}`} stroke={p.amber > 0.5 ? "#e3a23c" : "#8fd9be"} opacity={n(0.6 * p.link)} />
          );
        })}
      </g>
      {nodes.map((node, k) =>
        node.alpha > 0 ? (
          <g key={k} opacity={node.alpha}>
            <ellipse cx="0" cy={n(-node.p[1])} rx="0.42" ry="0.08" fill="none" stroke="#8fd9be" strokeWidth="0.012" opacity="0.6" />
            <circle cx="0" cy={n(-node.p[1])} r="0.065" fill="#8fd9be" />
          </g>
        ) : null,
      )}
      {order.map((i) => {
        const p = poses[i]!;
        const color = p.amber > 0.5 ? "#e3a23c" : "#8fd9be";
        const poly = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([u, v]) => onSheet(p, u!, v!).join(",")).join(" ");
        return (
          <g key={i} opacity={p.alpha}>
            <polygon points={poly} fill="#27403f" fillOpacity="0.62" stroke={color} strokeWidth="0.014" strokeLinejoin="round" />
            {LINES.map((len, l) => {
              const v = 0.32 - l * 0.13;
              const start = -0.38 * dir;
              const [x1, y1] = onSheet(p, start, v);
              const [x2, y2] = onSheet(p, start + len * 0.9 * dir, v);
              return <path key={l} d={`M${x1} ${y1}L${x2} ${y2}`} stroke={l === 0 ? color : "#b4c2c4"} strokeWidth={l === 0 ? 0.035 : 0.018} opacity={l === 0 ? 0.9 : 0.45} />;
            })}
          </g>
        );
      })}
    </svg>
  );
}
