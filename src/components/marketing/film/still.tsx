import { amberOn, barEnd, buildPoses, cameraAt, DOOR, isFlagged, light, LINTELS, markOf, mix, PAGE, poseAt, SLAB, SLAB_Z, SLIT, SLOPE, WALL, type SlabRecord, type Vec3 } from "./world";

/** Where the camera rests while each part of the story is read. */
const HOLDS = [0, 1, 2, 3, 4, 5];
const ASPECT = 2.6;
const n = (v: number) => Math.round(v * 1000) / 1000;

type P2 = [number, number];

/** The same hall, drawn on the server. It is the first paint, and the whole show without WebGL or with reduced motion. */
export function HallStill({ records, step, dir }: { records: SlabRecord[]; step: number; dir: 1 | -1 }) {
  const s = HOLDS[step]!;
  const cam = cameraAt.desktop(s, dir);
  const f = 1 / Math.tan((cam.fov * Math.PI) / 360);
  const [cy, sy, cp, sp] = [Math.cos(cam.yaw), Math.sin(cam.yaw), Math.cos(cam.pitch), Math.sin(cam.pitch)];
  const view = ([x, y, z]: Vec3): Vec3 => {
    const [a, b, c] = [x - cam.p[0], y - cam.p[1], z - cam.p[2]];
    const x1 = cy * a - sy * c;
    const z1 = sy * a + cy * c;
    return [x1, cp * b + sp * z1, -sp * b + cp * z1];
  };
  /** Clips against the lens before projecting, so walls that pass the camera stay correct. */
  const shape = (points: Vec3[]) => {
    const v = points.map((p) => view(p));
    const out: P2[] = [];
    v.forEach((a, i) => {
      const b = v[(i + 1) % v.length]!;
      const [ia, ib] = [a[2] < -0.3, b[2] < -0.3];
      const put = ([x, y, z]: Vec3) => out.push([n((x * f) / -z), n((-y * f) / -z)]);
      if (ia) put(a);
      if (ia !== ib) {
        const t = (-0.3 - a[2]) / (b[2] - a[2]);
        put([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, -0.3]);
      }
    });
    return out.length > 2 ? out.map((p) => p.join(",")).join(" ") : null;
  };
  const poly = (key: string, points: Vec3[], props: React.SVGProps<SVGPolygonElement>) => {
    const d = shape(points);
    return d && <polygon key={key} points={d} {...props} />;
  };
  const flat = (x0: number, x1: number, z0: number, z1: number): Vec3[] => [[x0 * dir, 0, z0], [x1 * dir, 0, z0], [x1 * dir, 0, z1], [x0 * dir, 0, z1]];
  const door = (y0: number, y1: number): Vec3[] => [[DOOR.x0 * dir, y0, DOOR.z], [DOOR.x1 * dir, y0, DOOR.z], [DOOR.x1 * dir, y1, DOOR.z], [DOOR.x0 * dir, y1, DOOR.z]];

  /** A linked document, resting on its slab. */
  const sheet = (i: number) => ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([y, z]): Vec3 => [(SLAB.x + 0.075) * dir, 1.32 + y * 0.41, SLAB_Z[i]! + z * 0.29]);

  const { poses, order } = buildPoses(records, dir);
  const bar = light.bar(s);
  const w = SLIT.w / 2;
  const slabs = records
    .map((_, i) => ({ i, pose: poseAt(poses[i]!, s, i) }))
    .map((x) => ({ ...x, depth: view(x.pose.p)[2] }))
    .sort((a, b) => a.depth - b.depth);

  return (
    <svg viewBox={`${-ASPECT} -1 ${ASPECT * 2} 2`} preserveAspectRatio="xMidYMid slice" aria-hidden className="size-full overflow-visible" data-step={step}>
      <defs>
        <linearGradient id="door" x1="0" x2="0" y1="0" y2="1">
          {s < 5 ? (
            <>
              <stop offset="0" stopColor="#59869f" />
              <stop offset="0.4" stopColor="#b4cfd8" />
              <stop offset="0.86" stopColor="#ffdfc4" />
            </>
          ) : (
            <>
              <stop offset="0" stopColor="#fbfaf6" />
              <stop offset="1" stopColor="#e4e6df" />
            </>
          )}
        </linearGradient>
        <linearGradient id="glass" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#2c4f4c" />
          <stop offset="0.5" stopColor="#152a2e" />
          <stop offset="1" stopColor="#24433f" />
        </linearGradient>
      </defs>
      {s < 5 && (
        <>
          {poly("wall", [[WALL.x * dir, 0, 14], [WALL.x * dir, 0, DOOR.z], [WALL.x * dir, WALL.h, DOOR.z], [WALL.x * dir, WALL.h, 14]], { fill: "#101e23" })}
          {poly("end", [[WALL.x * dir, 0, DOOR.z], [16 * dir, 0, DOOR.z], [16 * dir, DOOR.wall, DOOR.z], [WALL.x * dir, DOOR.wall, DOOR.z]], { fill: "#101e23" })}
          {poly("page", s === 3 ? flat(PAGE.x0, PAGE.x1, PAGE.z0, PAGE.z1) : flat(WALL.x, 16, DOOR.z, 14), { fill: "#13242a" })}
        </>
      )}
      {poly("door", door(DOOR.y0, DOOR.y1), { fill: "url(#door)", opacity: Math.min(1, n(light.door(s))) })}
      {s < 5 && poly("dune", [[DOOR.x0 * dir, DOOR.y0, DOOR.z], [DOOR.x1 * dir, DOOR.y0, DOOR.z], [DOOR.x1 * dir, DOOR.y0 + 0.14 * (DOOR.y1 - DOOR.y0), DOOR.z], [mix(DOOR.x0, DOOR.x1, 0.4) * dir, DOOR.y0 + 0.17 * (DOOR.y1 - DOOR.y0), DOOR.z], [DOOR.x0 * dir, DOOR.y0 + 0.13 * (DOOR.y1 - DOOR.y0), DOOR.z]], { fill: "#ab8674", opacity: Math.min(1, n(light.door(s))) })}
      {s < 3.5 && poly("reflection", door(-DOOR.y0, -DOOR.y1), { fill: "url(#door)", opacity: n(light.door(s) * 0.16) })}
      {bar > 0.05 &&
        s < 3.5 &&
        records.map((r, i) => {
          const mark = markOf(r.status);
          const end = mark === "full" || mark === "closed" ? barEnd(i) : mark === "fading" ? SLAB.x + 2.2 : SLAB.x;
          const cuts = LINTELS[i]!.flatMap(([a, b]) => [WALL.x + a / SLOPE, WALL.x + b / SLOPE]);
          const edges = [WALL.x, ...cuts, 99];
          // Each word is cut where it meets the glass, because the light changes there.
          const words = Array.from({ length: edges.length / 2 }, (_, k) => [edges[k * 2]!, Math.min(edges[k * 2 + 1]!, end)] as P2).flatMap(([a, b]): P2[] =>
            a < SLAB.x && b > SLAB.x ? [[a, SLAB.x], [SLAB.x, b]] : [[a, b]],
          );
          return words.map(([x0, x1], k) => {
            if (x1 <= x0) return null;
            return poly(`bar-${i}-${k}`, flat(x0, x1, SLAB_Z[i]! - w, SLAB_Z[i]! + w), { fill: x0 >= SLAB.x ? "#8fd9be" : "#ffeed5", opacity: n(Math.min(1, bar) * (mark === "closed" ? 0.3 : mark === "fading" && x0 >= SLAB.x ? 0.45 : 1)) });
          });
        })}
      {slabs.map(({ i, pose }) => {
        const mark = markOf(records[i]!.status);
        const lit = isFlagged(mark) && amberOn(s, i) > 0.5;
        const [ry, rz] = [pose.r[1], pose.r[2]];
        const [h, d, t] = [(SLAB.h / 2) * pose.sy, SLAB.d / 2, SLAB.t / 2];
        const at = (lx: number, ly: number, lz: number): Vec3 => {
          const [x, y] = [lx * Math.cos(rz) - ly * Math.sin(rz), lx * Math.sin(rz) + ly * Math.cos(rz)];
          return [pose.p[0] + x * Math.cos(ry) + lz * Math.sin(ry), pose.p[1] + y, pose.p[2] - x * Math.sin(ry) + lz * Math.cos(ry)];
        };
        const solid = lit && (mark === "gap" || (s > 3.5 && records[i]!.priority !== null));
        const stroke = lit ? "#e3a23c" : "#8fd9be";
        const dim = s > 3.5 && !order.includes(i) ? 0.45 : 1;
        return (
          <g key={i} opacity={dim} data-slab={lit ? "open" : "calm"} strokeLinejoin="round">
            {s === 3 && lit && poly("mark", flat(SLAB.x, SLAB.x + 0.66, SLAB_Z[i]! - 0.38, SLAB_Z[i]! + 0.38), { fill: "#e3a23c", fillOpacity: solid ? 1 : 0.25, stroke, strokeWidth: 0.004 })}
            {poly("face", [at(t, -h, -d), at(t, h, -d), at(t, h, d), at(t, -h, d)], { fill: solid ? "#c98b2f" : "url(#glass)", fillOpacity: 0.94, stroke, strokeWidth: 0.0035 })}
            {s === 2 && records[i]!.evidence && poly("sheet", sheet(i), { fill: "#cfccc3", "data-sheet": "" } as React.SVGProps<SVGPolygonElement>)}
            {poly("side", [at(-t, -h, d), at(t, -h, d), at(t, h, d), at(-t, h, d)], { fill: stroke, fillOpacity: 0.7 })}
          </g>
        );
      })}
    </svg>
  );
}
