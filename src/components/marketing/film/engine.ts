import {
  AdditiveBlending, BoxGeometry, DataTexture, DynamicDrawUsage, Euler, Group, HalfFloatType, InstancedBufferAttribute, InstancedMesh, LinearFilter,
  LinearMipmapLinearFilter, Matrix4, Mesh, NoToneMapping, PerspectiveCamera, PlaneGeometry, Quaternion, Raycaster, RedFormat, Scene, ShaderMaterial,
  Sphere, Texture, UnsignedByteType, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget, type IUniform,
} from "three";
import { Cinema } from "./cinema";
import { beamFragment, beamVertex, hallFragment, hallVertex, NEAR_CELLS, slabFragment, slabVertex } from "./shaders";
import {
  amberOn, barEnd, buildPoses, cameraAt, CASE, clamp01, COUNT, ease, isFlagged, leafGone, leafOn, light, LINTELS, markOf, mix, PAGE, poseAt, ramp, SLAB, SLAB_Z, slitHeight,
  slitOpen, SLOPE, STILL_ASPECT, STILL_TIME, WALL, type Layout, type Mark, type SlabRecord, type Trial,
} from "./world";

const MARK: Record<Mark, number> = { full: 0, fading: 1, gap: 2, open: 3, closed: 4 };
/** Seconds in which the canvas fades in over the still, before anything moves. Then seconds until time runs at full speed. */
const [FADE, WAKE] = [0.3, 1.5];
/** A visitor who stopped between two poses is taken there from the still, and the camera needs this long to pick up speed. */
const SET_OFF = 0.6;
/** The visitor's change: the light goes out, the record changes, the light comes back. */
const [DIM, RETURN] = [0.12, 0.3];
/** The furthest the picture may trail behind the page. */
const TRAIL = 0.35;
/** The lowest the sun ever gets, which is when its light reaches furthest. */
const LOWEST = 0.36;
/** Pixels drawn per frame at most. When a device falls behind, resolution is the first thing to give. */
const BUDGET = 3.7e6;
const SHARPNESS = [1, 0.8, 0.8, 0.64, 0.64];
export type FilmOptions = {
  canvas: HTMLCanvasElement;
  records: SlabRecord[];
  etchings: { id: string; text: string }[];
  dir: 1 | -1;
  fonts: { display: string; text: string };
  /** The stacked layout draws straight to the screen: no bloom, no reflected glass. */
  phone: boolean;
  stage: () => number;
  /** Resolves when a short piece of heavy work would not be noticed. */
  quiet: () => Promise<void>;
  onHover: (i: number | null) => void;
  onLost: () => void;
};

function wordsTexture() {
  const w = 1024;
  const data = new Uint8Array(w * COUNT);
  for (let i = 0; i < COUNT; i++)
    for (let x = 0; x < w; x++) {
      const h = ((x + 0.5) / w) * 16 * SLOPE;
      let v = clamp01((slitHeight(i) - h) / 0.02);
      for (const [a, b] of LINTELS[i]!) v = Math.min(v, clamp01(Math.max(a - h, h - b) / 0.012));
      data[i * w + x] = Math.round(v * 255);
    }
  const t = new DataTexture(data, w, COUNT, RedFormat, UnsignedByteType);
  t.minFilter = t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Every question is written on its own slab, in the page's language. */
function etchTexture({ etchings, dir, fonts, phone }: FilmOptions) {
  const size = phone ? 1024 : 2048;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d")!;
  const [w, h] = [size / 10, size / 2];
  const u = w / 100;
  c.fillStyle = "#000";
  c.fillRect(0, 0, size, size);
  c.fillStyle = "#fff";
  c.direction = dir === 1 ? "ltr" : "rtl";
  c.textAlign = "start";
  etchings.forEach(({ id, text }, i) => {
    const x0 = (i % 10) * w;
    const y0 = Math.floor(i / 10) * h;
    const edge = dir === 1 ? x0 + 11 * u : x0 + 89 * u;
    c.globalAlpha = 1;
    c.font = `300 ${17 * u}px ${fonts.display}`;
    c.fillText(id, edge, y0 + 38 * u);
    c.fillRect(dir === 1 ? edge : edge - 20 * u, y0 + 49 * u, 20 * u, 1.1 * u);
    c.globalAlpha = 0.85;
    c.font = `400 ${9.4 * u}px ${fonts.text}`;
    let line = "";
    let y = y0 + 70 * u;
    for (const word of `${text} `.split(" ")) {
      if (line && (word === "" || c.measureText(`${line} ${word}`).width > 78 * u)) {
        c.fillText(line, edge, y);
        y += 14.5 * u;
        line = word;
      } else line = line ? `${line} ${word}` : word;
    }
  });
  const t = new Texture(canvas);
  t.format = RedFormat;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

export class Film {
  private gl: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(38, 1, 0.3, 160);
  private poses;
  private marks: Mark[];
  private trial: Trial | null = null;
  /** The light on the visitor's question, 1 except while its record changes. */
  private lit = 1;
  /** Whether a document hangs on the visitor's question, and how much of it can be seen. */
  private sheet: boolean;
  private paper: number;
  /** The way from the still's pose to where the page is. */
  private entering = false;
  private rank: number[];
  private treads: number;
  private u;
  private slabs: InstancedMesh;
  private leaves: InstancedMesh;
  private aLeaf: InstancedBufferAttribute;
  private mirror = new Group();
  private beams: InstancedMesh;
  private aSlab = new InstancedBufferAttribute(new Float32Array(COUNT * 4), 4).setUsage(DynamicDrawUsage);
  private aLight = new InstancedBufferAttribute(new Float32Array(COUNT * 4), 4).setUsage(DynamicDrawUsage);
  private cinema: Cinema | null = null;
  private raf = 0;
  private last = 0;
  /** When the film took over from the still. Zero until then, and nothing is drawn. */
  private since = 0;
  private T = STILL_TIME;
  private rate = 0;
  private playing = true;
  private busy = true;
  private readFrom: number | null = null;
  private s: number;
  private look = new Vector2();
  private pointer = new Vector2();
  private hasPointer = false;
  private over = false;
  private hot: number | null = null;
  private heat = new Float32Array(COUNT);
  private visible = true;
  private ray = new Raycaster();
  private size = { w: 1, h: 1, dpr: 1 };
  private want = { w: 0, h: 0 };
  /** Which camera to use. It follows the window, while quality is fixed when the renderer is built. */
  private layout: Layout;
  private slow = { sum: 0, n: 0, step: 0 };
  private disposed = false;

  constructor(private o: FilmOptions) {
    this.gl = new WebGLRenderer({
      canvas: o.canvas, antialias: true, alpha: false, stencil: false, powerPreference: "high-performance",
      outputBufferType: o.phone ? UnsignedByteType : HalfFloatType,
    });
    this.gl.toneMapping = NoToneMapping;
    if (process.env.NODE_ENV === "production") this.gl.debug.checkShaderErrors = false;
    this.gl.setClearColor("#0e1a1f");
    o.canvas.addEventListener("webglcontextlost", o.onLost);

    const { poses, order } = buildPoses(o.records, o.dir);
    this.poses = poses;
    this.rank = o.records.map((_, i) => order.indexOf(i));
    this.treads = order.length;
    this.marks = o.records.map((r) => markOf(r.status));
    this.s = o.stage();
    this.layout = o.phone ? "tall" : "wide";
    this.sheet = o.records[CASE]!.evidence;
    this.paper = Number(this.sheet);

    const near = Array.from({ length: NEAR_CELLS }, (_, k) => {
      const z = PAGE.z0 + ((k + 0.5) / NEAR_CELLS) * (PAGE.z1 - PAGE.z0);
      return SLAB_Z.reduce((best, v, i) => (Math.abs(v - z) < Math.abs(SLAB_Z[best]! - z) ? i : best), 0);
    });
    const v = <T,>(value: T): IUniform<T> => ({ value });
    this.u = {
      uA: v(this.marks.map((m, i) => new Vector4(SLAB_Z[i], barEnd(i), slitHeight(i), MARK[m]))),
      uB: v(this.marks.map(() => new Vector4())),
      uNear: v(near), uBars: v(wordsTexture()), uText: v<Texture | null>(null),
      uBar: v(0), uDoor: v(0), uAir: v(0), uTime: v(0), uSlope: v(SLOPE), uRead: v(0), uDir: v(o.dir), uPix: v(0.001), uDirect: v(o.phone ? 1 : 0),
      uCam: v(new Vector3()), uInv: v(new Matrix4()),
    };

    const back = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: this.u, vertexShader: hallVertex, fragmentShader: hallFragment, depthTest: false, depthWrite: false }));
    back.frustumCulled = false;
    back.renderOrder = -10;

    const box = (t: number) => {
      const g = new BoxGeometry(t, SLAB.h, SLAB.d);
      g.setAttribute("aSlab", this.aSlab);
      g.setAttribute("aLight", this.aLight);
      return g;
    };
    const glass = (mirror: boolean, transparent = mirror) =>
      new ShaderMaterial({ uniforms: { ...this.u, uMirror: v(mirror ? 1 : 0) }, vertexShader: slabVertex, fragmentShader: slabFragment, transparent });
    const place = <T extends InstancedMesh>(m: T) => {
      m.instanceMatrix.setUsage(DynamicDrawUsage);
      m.frustumCulled = false;
      // Slabs travel, so the picking bounds have to cover the whole hall.
      m.boundingSphere = new Sphere(new Vector3(0, 0, -15), 80);
      return m;
    };
    const slabBox = box(SLAB.t);
    this.slabs = place(new InstancedMesh(slabBox, glass(false), COUNT));

    // Linked documents: a sheet of paper that settles on its slab on the way to the question.
    const leafBox = new BoxGeometry(0.012, 0.82, 0.58);
    const leafSlab = new Float32Array(COUNT * 4);
    for (let i = 0; i < COUNT; i++) leafSlab.set([i, 0, 0, 1], i * 4);
    this.aLeaf = new InstancedBufferAttribute(leafSlab, 4).setUsage(DynamicDrawUsage);
    leafBox.setAttribute("aSlab", this.aLeaf);
    leafBox.setAttribute("aLight", new InstancedBufferAttribute(new Float32Array(COUNT * 4).map((_, k) => (k % 4 === 3 ? 0.7 : 0)), 4));
    // Transparent only so that the visitor's document can fade.
    this.leaves = place(new InstancedMesh(leafBox, glass(false, true), COUNT));

    const twin = place(new InstancedMesh(slabBox, glass(true), COUNT));
    twin.instanceMatrix = this.slabs.instanceMatrix;
    twin.renderOrder = -5;
    this.mirror.scale.y = -1;
    this.mirror.add(twin);
    this.mirror.visible = !o.phone;

    const sheet = new PlaneGeometry(1, 1);
    sheet.setAttribute("aIndex", new InstancedBufferAttribute(new Float32Array(COUNT).map((_, i) => i), 1));
    this.beams = place(new InstancedMesh(
      sheet,
      new ShaderMaterial({ uniforms: this.u, vertexShader: beamVertex, fragmentShader: beamFragment, transparent: true, depthWrite: false, side: 2, blending: AdditiveBlending }),
      COUNT,
    ));
    this.beams.renderOrder = 5;
    const m = new Matrix4();
    for (let i = 0; i < COUNT; i++) {
      const len = slitHeight(i) / LOWEST;
      const h = slitHeight(i);
      m.makeScale(len, h, 1).setPosition((WALL.x + len / 2) * o.dir, h / 2, SLAB_Z[i]!);
      this.beams.setMatrixAt(i, m);
    }
    this.scene.add(back, this.mirror, this.slabs, this.leaves, this.beams);

    if (!o.phone) {
      this.cinema = new Cinema();
      this.gl.setEffects([this.cinema]);
    }
  }

  /** Everything slow happens here, unseen, in pieces that fit between two scrolls. */
  async prepare() {
    const { quiet } = this.o;
    // Compiled against the kind of buffer the film is drawn into.
    const rt = this.o.phone ? null : new WebGLRenderTarget(1, 1, { type: HalfFloatType });
    this.gl.setRenderTarget(rt);
    const ready = this.gl.compileAsync(this.scene, this.camera);
    this.gl.setRenderTarget(null);
    await ready;
    rt?.dispose();
    await quiet();
    if (this.disposed) return;
    // A driver that rejects a shader does so silently. Better the still than an empty hall.
    const ctx = this.gl.getContext();
    if (this.gl.info.programs?.some((p) => !ctx.getProgramParameter((p as unknown as { program: WebGLProgram }).program, ctx.LINK_STATUS))) throw new Error("The scene could not be compiled");
    const text = etchTexture(this.o);
    this.u.uText.value = text;
    await quiet();
    if (this.disposed) return text.dispose();
    this.gl.initTexture(text);
    // Drivers finish some work only on the first real draw. Spend it now rather than mid-scroll.
    for (const s of [1, 1.5, 2.5, 3]) {
      await quiet();
      if (this.disposed) return;
      this.s = s;
      this.draw(0.001);
    }
  }

  /**
   * Takes over from the still: draws exactly its picture, then lets time start once the canvas covers it.
   * Between two poses it starts from the nearer still as well, and travels on. A window wider than a still shows none by now.
   */
  show() {
    const stage = this.o.stage();
    this.entering = this.want.w <= this.want.h * STILL_ASPECT;
    this.s = this.entering ? Math.round(stage) : stage;
    this.T = STILL_TIME;
    this.rate = 0;
    this.look.set(0, 0);
    this.settleCase(Infinity);
    this.fit();
    this.draw(0.001);
    this.since = performance.now();
    this.wake();
  }
  hide() {
    this.since = 0;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  resize(w: number, h: number, layout: Layout) {
    this.layout = layout;
    this.want = { w, h };
    // Resizing clears the canvas, so once the scene is running it happens right before a draw.
    if (this.since) this.wake();
    else this.fit();
  }
  private fit() {
    const { w, h } = this.want;
    if (!w || !h) return;
    const cap = this.o.phone ? 1.25 : 1.5;
    const dpr = Math.min(window.devicePixelRatio || 1, cap, Math.sqrt(BUDGET / (w * h))) * SHARPNESS[this.slow.step]!;
    if (this.size.w === w && this.size.h === h && this.size.dpr === dpr) return;
    this.size = { w, h, dpr };
    this.gl.setPixelRatio(dpr);
    this.gl.setSize(w, h, false);
  }
  /** What the visitor made of the record. Null puts it back. */
  setTrial(trial: Trial | null) {
    this.trial = trial;
    this.wake();
  }
  setVisible(on: boolean) {
    this.visible = on;
    if (on) this.wake();
  }
  setPlaying(on: boolean) {
    this.playing = on;
    this.wake();
  }
  /** The hall follows the hand everywhere, but a slab is picked only where nothing lies over it. */
  point(x: number, y: number, over: boolean) {
    this.pointer.set(x, y);
    this.hasPointer = true;
    this.over = over;
    this.wake();
  }
  leave() {
    this.hasPointer = false;
    this.pointer.set(0, 0);
    this.wake();
  }
  wake() {
    if (!this.raf && this.since && this.visible && !this.disposed) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.frame);
    }
  }

  private frame = (now: number) => {
    this.raf = 0;
    if (this.disposed || !this.visible) return;
    const goal = this.o.stage();
    const calm = !this.busy && goal === this.s;
    // Slow drift does not need every frame of a fast screen. At 10 ms a held-back frame never looks like a slow one to watch().
    if (calm && now - this.last < (this.o.phone ? 30 : 10)) {
      this.raf = requestAnimationFrame(this.frame);
      return;
    }
    this.fit();
    const raw = (now - this.last) / 1000;
    const dt = Math.min(0.05, Math.max(0.001, raw));
    this.last = now;

    const behind = goal - this.s;
    const off = this.entering ? clamp01(((now - this.since) / 1000 - FADE) / SET_OFF) : 1;
    this.s += behind * (1 - Math.exp(-dt * (6 + 14 * Math.abs(behind)) * off));
    if (off === 1 && Math.abs(goal - this.s) < TRAIL) this.entering = false;
    if (!this.entering) this.s = Math.min(goal + TRAIL, Math.max(goal - TRAIL, this.s));
    if (Math.abs(goal - this.s) < 0.0002) this.s = goal;

    const awake = this.awake(now);
    this.rate += ((this.playing ? awake : 0) - this.rate) * (1 - Math.exp(-dt * 5));
    if (!this.playing && this.rate < 0.002) this.rate = 0;
    this.T += dt * this.rate;

    const moved = this.draw(dt);
    if (awake === 1 && !(calm && this.o.phone)) this.watch(raw);
    this.busy = moved || goal !== this.s;
    if (!this.raf && (this.busy || this.playing || this.rate > 0)) this.raf = requestAnimationFrame(this.frame);
  };
  /** 0 while the canvas covers the still, 1 once the scene is fully alive. */
  private awake = (now: number) => clamp01(((now - this.since) / 1000 - FADE) / WAKE);

  private draw(dt: number) {
    this.u.uTime.value = this.T % 3600;
    const moving = this.update(dt);
    this.gl.render(this.scene, this.camera);
    return moving;
  }

  /** If the device cannot keep up, give up quality in the order people notice least. */
  private watch(dt: number) {
    const w = this.slow;
    // Longer than this is a pause, not a slow frame.
    if (dt <= 0 || dt > 0.25) return;
    w.sum += dt;
    if (++w.n < 40 && w.sum < 0.7) return;
    const ms = (w.sum / w.n) * 1000;
    w.sum = w.n = 0;
    if (ms < 21 || w.step >= SHARPNESS.length - 1) return;
    w.step++;
    if (w.step === 2 && this.cinema) this.cinema.grade.uniforms.bloom!.value = 0;
  }

  private tmp = { m: new Matrix4(), q: new Quaternion(), e: new Euler(), p: new Vector3(), k: new Vector3() };

  /** The visitor's change touches one question, and only until the camera leaves it. */
  private settleCase(dt: number) {
    const own = this.o.records[CASE]!;
    const due = this.s < 1.3 && this.trial ? this.trial : { mark: markOf(own.status), evidence: own.evidence };
    const same = due.mark === this.marks[CASE] && due.evidence === this.sheet;
    if (same && this.lit === 1) return false;
    const atOnce = !this.playing || dt === Infinity;
    if (!same) this.lit = Math.max(0, this.lit - dt / DIM);
    else this.lit = Math.min(1, this.lit + dt / RETURN);
    if (atOnce) this.lit = 0;
    if (this.lit === 0) {
      this.marks[CASE] = due.mark;
      this.u.uA.value[CASE]!.w = MARK[due.mark];
      this.sheet = due.evidence;
      if (atOnce) this.lit = 1;
    }
    // The document leaves while the light goes out, and the next one comes with it.
    this.paper = due.evidence ? (this.sheet ? Math.max(this.paper, this.lit) : this.paper) : Math.min(this.paper, this.sheet ? this.lit : 0);
    this.aLeaf.setY(CASE, 1 - ease(this.paper));
    this.aLeaf.needsUpdate = true;
    return true;
  }

  private update(dt: number) {
    const { s, u, o } = this;
    const { m, q, e, p, k } = this.tmp;
    let moving = this.settleCase(dt);

    /* camera */
    const cam = cameraAt[this.layout](s, o.dir);
    const lean = light.lean(s);
    const damp = 1 - Math.exp(-dt * 3.2);
    const follows = this.since > 0 && this.awake(performance.now()) > 0;
    for (const [axis, target] of [["x", this.pointer.x], ["y", this.pointer.y]] as const) {
      const d = (follows ? target : 0) - this.look[axis];
      this.look[axis] += d * damp;
      moving ||= Math.abs(d) > 0.002;
    }
    this.camera.position.set(cam.p[0] + this.look.x * 0.6 * lean, cam.p[1] + this.look.y * 0.3 * lean, cam.p[2]);
    this.camera.rotation.set(cam.pitch - this.look.y * 0.018 * lean, cam.yaw - this.look.x * 0.04 * lean, 0, "YXZ");
    this.camera.fov = cam.fov;
    this.camera.aspect = this.size.w / this.size.h;
    this.camera.updateProjectionMatrix();
    // Lens shift, as on an architectural camera: the hall moves beside the copy and its verticals stay vertical.
    this.camera.projectionMatrix.elements[8] = -cam.shift[0];
    this.camera.projectionMatrix.elements[9] = -cam.shift[1];
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    this.camera.updateMatrixWorld();
    u.uCam.value.set(this.camera.position.x * o.dir, this.camera.position.y, this.camera.position.z);
    u.uInv.value.multiplyMatrices(this.camera.matrixWorld, this.camera.projectionMatrixInverse);
    u.uPix.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / (this.size.h * this.size.dpr);

    this.pick();

    /* light */
    const wave = (period: number) => Math.sin((this.T * 2 * Math.PI) / period);
    const sway = 0.04 * (0.75 * wave(24) + 0.25 * wave(11)) * light.swing(s);
    const hand = this.layout === "wide" ? 0.045 * this.look.y * light.hand(s) : 0;
    u.uSlope.value = SLOPE + sway - hand;
    // A cloud takes nineteen seconds to come round and passes over every slab alike.
    const cloud = (i: number) => {
      const t = (this.T / 19 - i * 0.013 + 1) % 1;
      return 1 - ramp(0, 0.12, t) * (1 - ramp(0.16, 0.32, t)) * (1 - ramp(1.28, 1.61, s));
    };
    u.uBar.value = light.bar(s);
    u.uDoor.value = light.door(s) * mix(0.88, 1, cloud(0));
    u.uAir.value = light.air(s);
    const read = ramp(1.89, 2, s) * (1 - ramp(2.19, 2.28, s));
    if (read === 0) this.readFrom = null;
    else this.readFrom ??= this.T;
    u.uRead.value = read * this.rate;
    const clock = this.readFrom === null ? 0 : (this.T - this.readFrom) % 12;
    this.beams.visible = u.uAir.value > 0.001;
    const floor = 1 - ramp(2.28, 2.52, s);
    const home = 1 - ramp(2.24, 2.38, s);
    const tread = ramp(2.38, 2.71, s);
    const solo = light.solo(s);
    for (let i = 0; i < COUNT; i++) {
      const target = this.hot === i ? 1 : 0;
      const d = target - this.heat[i]!;
      this.heat[i] = Math.abs(d) < 0.004 ? target : this.heat[i]! + d * (1 - Math.exp(-dt * 11));
      moving ||= d !== 0;
      const lit = i === CASE ? ease(this.lit) : 1;
      const amber = isFlagged(this.marks[i]!) ? amberOn(s, i) * lit : 0;
      const n = this.rank[i]!;
      // The amber mark answers once as the reading reaches it. It never goes out.
      const since = clock - i * 0.42 - 0.65;
      const swell = since > 0 ? Math.min(1, since / 0.12) * Math.exp(-Math.max(0, since - 0.12) / 0.35) * u.uRead.value : 0;
      u.uB.value[i]!.set(slitOpen(s, i) * lit * mix(0.55, 1, cloud(i)), amber * floor * (1 + 0.5 * swell), this.heat[i]!, clamp01((clock - i * 0.42) / 1.1));

      /* glass */
      const pose = poseAt(this.poses[i]!, s, i);
      p.set(...pose.p);
      q.setFromEuler(e.set(...pose.r));
      k.set(1, pose.sy, 1);
      this.slabs.setMatrixAt(i, m.compose(p, q, k));
      // Highest priority first, a glow climbs the steps. It shows the order and leaves each one as it was.
      const climb = n < 0 ? 0 : Math.exp(-((((this.T % 8) - 0.4 - n * 0.5) / 0.45) ** 2)) * tread * this.rate;
      const level = mix(1, mix(1.25, 0.6, n / Math.max(1, this.treads - 1)), tread) * (1 + 0.45 * climb);
      const gap = this.marks[i] === "gap" || (n >= 0 && o.records[i]!.priority !== null && tread > 0);
      // Beside the camera the fill is held back, so the question can still be read on the glass.
      const fill = gap ? amber * level * (this.marks[i] === "gap" ? mix(1, 0.3, solo) : tread) : 0;
      this.aSlab.setXYZW(i, i, fill, amber * level, 0);
      this.aLight.setXYZW(i, home, this.heat[i]!, mix(1, 0.55, tread), n < 0 && tread > 0 ? mix(1, 0.45, tread) : 1);

      const arrive = (i === CASE ? this.paper > 0 : o.records[i]!.evidence) ? leafOn(s, i) : 0;
      q.setFromEuler(e.set(0, (1 - arrive) * 1.9 * o.dir, (1 - arrive) * (0.5 + 0.06 * i)));
      p.set(mix(6.5, SLAB.x + 0.075, arrive) * o.dir, 1.32 + Math.sin(arrive * Math.PI) * 0.9, SLAB_Z[i]! + (1 - arrive) * 2.2);
      k.setScalar(Math.min(1, arrive * 6) * (1 - leafGone(s)));
      this.leaves.setMatrixAt(i, m.compose(p, q, k));
    }
    this.slabs.instanceMatrix.needsUpdate = this.leaves.instanceMatrix.needsUpdate = true;
    this.aSlab.needsUpdate = this.aLight.needsUpdate = true;
    this.leaves.visible = s > 0.45 && s < 1.44;
    this.mirror.visible = !o.phone && this.slow.step < 4 && cam.p[1] < 12;
    return moving;
  }

  /** From above, a whole line of the page answers to the pointer. Elsewhere, the slab itself does. */
  private pick() {
    let next: number | null = null;
    if (this.over && this.hasPointer) {
      this.ray.setFromCamera(this.pointer, this.camera);
      if (this.s > 1.61 && this.s < 2.26) {
        const { origin, direction } = this.ray.ray;
        const t = -origin.y / direction.y;
        const x = (origin.x + direction.x * t) * this.o.dir;
        const z = origin.z + direction.z * t;
        const i = SLAB_Z.findIndex((v) => Math.abs(v - z) < 0.525);
        if (i >= 0 && x > WALL.x && x < 6) next = i;
      } else next = this.ray.intersectObject(this.slabs).find((hit) => hit.point.y > 0)?.instanceId ?? null;
    }
    if (next === this.hot) return;
    this.hot = next;
    this.o.onHover(next);
  }
  get target() {
    return this.hot;
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.o.canvas.removeEventListener("webglcontextlost", this.o.onLost);
    for (const mesh of [this.slabs, this.leaves, this.beams, ...this.mirror.children, this.scene.children[0]!] as Mesh[]) {
      mesh.geometry.dispose();
      (mesh.material as ShaderMaterial).dispose();
    }
    this.u.uBars.value.dispose();
    this.u.uText.value?.dispose();
    this.cinema?.dispose();
    this.gl.dispose();
    if (!this.gl.getContext().isContextLost()) this.gl.forceContextLoss();
  }
}
