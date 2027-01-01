import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, type Material } from "three";
import type { Quat } from "./storm-math";

/** One sheet of paper, as the engine describes it. Written again and again, never replaced. */
export type Sheet = {
  x: number; y: number; z: number; size: number; q: Quat;
  bend: number; bendTo: number; phase: number; design: number;
  r: number; g: number; b: number; /** Above 0 in a stack: its inside is darker. */ packed: number;
  blur: number; alpha: number; day: number; light: number;
};
export const newSheet = (): Sheet => ({ x: 0, y: 0, z: 0, size: 1, q: [0, 0, 0, 1], bend: 0, bendTo: 0, phase: 0, design: 0, r: 1, g: 1, b: 1, packed: 0, blur: 0, alpha: 1, day: 0, light: 1 });

/** Sheets that share a program and a grid, in the order they were added. side is -1 when the whole scene is mirrored. */
export class Batch {
  readonly mesh: Mesh<InstancedBufferGeometry, Material>;
  private readonly list: InstancedBufferAttribute[];
  private count = 0;

  constructor(nx: number, ny: number, capacity: number, material: Material, order: number, private readonly side: 1 | -1, word = false) {
    const plane = new PlaneGeometry(1, 1, nx, ny), geometry = new InstancedBufferGeometry();
    geometry.index = plane.index;
    geometry.setAttribute("position", plane.getAttribute("position"));
    this.list = ["iP", "iQ", "iB", "iC", "iD", ...(word ? ["iWP", "iWQ"] : [])].map((name) => {
      const a = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
      a.setUsage(DynamicDrawUsage);
      geometry.setAttribute(name, a);
      return a;
    });
    geometry.instanceCount = 0;
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
  }

  put(s: Sheet) {
    const i = this.count++ * 4, { side } = this, [p, q, b, c, d] = this.list as [InstancedBufferAttribute, InstancedBufferAttribute, InstancedBufferAttribute, InstancedBufferAttribute, InstancedBufferAttribute];
    const P = p.array, Q = q.array, B = b.array, K = c.array, D = d.array;
    P[i] = s.x * side; P[i + 1] = s.y; P[i + 2] = s.z; P[i + 3] = s.size;
    Q[i] = s.q[0]; Q[i + 1] = s.q[1] * side; Q[i + 2] = s.q[2] * side; Q[i + 3] = s.q[3];
    B[i] = s.bend; B[i + 1] = s.bendTo * side; B[i + 2] = s.phase; B[i + 3] = s.design;
    K[i] = s.r; K[i + 1] = s.g; K[i + 2] = s.b; K[i + 3] = s.packed;
    D[i] = s.blur; D[i + 1] = s.alpha; D[i + 2] = s.day; D[i + 3] = s.light;
  }
  /** Where the sheet added last has its place in the word. */
  putWord(x: number, y: number, z: number, size: number, turn: Quat) {
    const i = (this.count - 1) * 4, { side } = this, P = this.list[5]!.array, Q = this.list[6]!.array;
    P[i] = x * side; P[i + 1] = y; P[i + 2] = z; P[i + 3] = size;
    Q[i] = turn[0]; Q[i + 1] = turn[1] * side; Q[i + 2] = turn[2] * side; Q[i + 3] = turn[3];
  }
  done() {
    this.mesh.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    if (this.count)
      for (const a of this.list) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, this.count * 4);
        a.needsUpdate = true;
      }
    this.count = 0;
  }
  dispose() {
    this.mesh.geometry.dispose();
  }
}
