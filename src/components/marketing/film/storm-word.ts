import { Euler, Matrix4, PerspectiveCamera, Quaternion, Vector3 } from "three";
import { random } from "./storm-math";

/**
 * The word. Its picture is laid over the view from one eye, cut into sheets, and every sheet is then pushed along its
 * own line of sight to a depth of its own and enlarged to match. From that eye nothing changes, so the letters are whole.
 * From anywhere else there are only torn strokes of ink.
 */
export type Eye = { position: Vector3; right: Vector3; up: Vector3; forward: Vector3; turn: Quaternion; matrix: Matrix4 };
/** Centre and half size, in half screens. */
export type Box = { x: number; y: number; w: number; h: number };

export function eyeAt(position: Vector3, target: Vector3, tan: number, aspect: number): Eye {
  const cam = new PerspectiveCamera((Math.atan(tan) * 360) / Math.PI, aspect, 0.3, 400);
  cam.position.copy(position);
  cam.lookAt(target);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  const right = new Vector3(), up = new Vector3(), forward = new Vector3();
  cam.matrixWorld.extractBasis(right, up, forward);
  return { position: position.clone(), right, up, forward: forward.negate(), turn: cam.quaternion.clone(), matrix: new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse) };
}

export type WordSheet = { x: number; y: number; z: number; size: number; q: [number, number, number, number]; curl: number };

/** How much of a cell the picture wants covered, from 0 to 1. u and v run over the picture, from its top left. */
export type Want = (u0: number, v0: number, u1: number, v1: number) => number;
export function readWant(canvas: HTMLCanvasElement): Want {
  const { width: w, height: h } = canvas, d = canvas.getContext("2d")!.getImageData(0, 0, w, h).data;
  return (u0, v0, u1, v1) => {
    let hit = 0, all = 0;
    for (let j = Math.floor(v0 * h); j <= v1 * h; j++)
      for (let i = Math.floor(u0 * w); i <= u1 * w; i++) {
        all++;
        if (i >= 0 && j >= 0 && i < w && j < h && d[(j * w + i) * 4]! > 90) hit++;
      }
    return all ? hit / all : 0;
  };
}

type Cut = { want: Want; box: Box; eye: Eye; tan: number; aspect: number; count: number; near: number; far: number; /** The scene is mirrored afterwards, the word is not. */ mirrored: boolean };
export function cutWord({ want, box, eye, tan, aspect, count, near, far, mirrored }: Cut): WordSheet[] {
  const rnd = random(3), over = 1.3, tilt = 0.5;
  // cell height, in half screens
  const cells = (ch: number) => {
    const cw = (ch / 1.41421 / aspect), out: [number, number][] = [], rows = Math.ceil((2 * box.h) / ch) + 1, cols = Math.ceil((2 * box.w) / cw) + 2;
    for (let j = 0; j < rows; j++)
      for (let i = -1; i < cols; i++) {
        const x = (i + (j % 2) * 0.5) * cw, y = (j - 0.3) * ch;
        let u0 = x / (2 * box.w), u1 = (x + cw) / (2 * box.w);
        if (mirrored) [u0, u1] = [1 - u1, 1 - u0];
        if (want(u0, y / (2 * box.h), u1, (y + ch) / (2 * box.h)) > 0.03) out.push([box.x - box.w + x + cw / 2, box.y + box.h - y - ch / 2]);
      }
    return { out, cw };
  };
  let lo = 0.03, hi = 1;
  for (let k = 0; k < 20; k++) {
    const m = (lo + hi) / 2;
    if (cells(m).out.length > count) lo = m;
    else hi = m;
  }
  const { out, cw } = cells(hi), euler = new Euler(), q = new Quaternion(), p = new Vector3();
  return out.map(([x, y]) => {
    const d = near + (far - near) * Math.pow(rnd(), 1.25), ry = (rnd() - 0.5) * 2 * tilt, rx = (rnd() - 0.5) * 1.3 * tilt;
    p.copy(eye.position).addScaledVector(eye.right, x * tan * aspect * d).addScaledVector(eye.up, y * tan * d).addScaledVector(eye.forward, d);
    q.copy(eye.turn).multiply(new Quaternion().setFromEuler(euler.set(rx, ry, (rnd() - 0.5) * 0.17)));
    return { x: p.x, y: p.y, z: p.z, size: (cw * tan * aspect * d * over) / Math.min(Math.cos(ry), Math.cos(rx)), q: [q.x, q.y, q.z, q.w], curl: (rnd() - 0.5) * 0.24 };
  });
}
