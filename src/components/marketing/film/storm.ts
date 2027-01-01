import {
  BackSide, BufferGeometry, CanvasTexture, CircleGeometry, Color, DataTexture, DoubleSide, Euler, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter, LinearMipmapNearestFilter,
  LinearSRGBColorSpace, Matrix4, Mesh, NoColorSpace, PerspectiveCamera, PlaneGeometry, Quaternion, RepeatWrapping, Scene, ShaderMaterial, SphereGeometry, Texture, Vector2, Vector3, Vector4, WebGLRenderer,
  type InstancedBufferGeometry, type IUniform, type Object3D,
} from "three";
import { Batch, newSheet } from "./storm-batch";
import { COUNT, kindOf, RING, sameFace, STACK_ANGLE, TOPIC_ANGLE, type Kind, type RecordFace, type StormData } from "./storm-data";
import { blend, clamp, fract, lerp, random, sm, turn, type Quat } from "./storm-math";
import { atlas, claimPage, finalPage, FLOOR, floorPlan, pageEdges, paintPiece, pieces, procedurePage, slipPage, stepStrips, wordDrawing, type Fonts, type Print } from "./storm-papers";
import { ABOVE, C, cameraTrack, DOOR, EYE, halfWidth, LENGTH, pagePlaces, shapeOf, wordRoom, type Place, type Shape } from "./storm-path";
import * as GLSL from "./storm-shaders";
import { cutWord, eyeAt, readWant, type Box, type Want, type WordSheet } from "./storm-word";

/**
 * The paper storm. One company's documents, loose in the air, that come to rest as an answer.
 *
 * The picture is a pure function of progress (screens scrolled), storm time and the pointer, so it runs backwards exactly.
 * It is worked out for English. For Arabic the finished scene is mirrored, the writing on the paper is not.
 */
export type Tier = "soft" | "card";
/** slow: this computer cannot keep the storm moving, so it holds still between scrolls. steady: it moves again. */
export type StormEvent = "lost" | "slow" | "steady";
export type Label = { /** Pixels from the top left of the canvas. */ x: number; y: number; /** Which side of the point the text stands on. */ side: "left" | "right" | "centre"; shown: number; maxWidth: number; /** The share of its own height that stands above the point. */ above: number };
export type StormFrame = {
  progress: number;
  /** From 0 in the dark to 1 in daylight. Words and header turn dark at a half. */
  day: number;
  /** One per topic, in the order of TOPICS. */
  topics: Label[];
  /** One per step of the plan, in the order of data.steps. */
  steps: Label[];
};
export type StormOptions = {
  canvas: HTMLCanvasElement;
  /** Lies under the canvas. Keeps the last coarse picture for a moment, so the sharp one can come in softly. */
  veil?: HTMLCanvasElement;
  data: StormData;
  fonts: Fonts;
  tier: Tier;
  /** False stops everything that moves by itself. The scene still answers to scrolling. */
  motion?: boolean;
  /** Width over height of the still this scene opens over. Without it, the window's own. */
  frame?: number;
  /** Called after each drawing. The object is reused. */
  onFrame?: (frame: StormFrame) => void;
  onEvent?: (event: StormEvent) => void;
};

/** Storm time of the first picture, so a poster and the live scene show the same one. */
export const FIRST_TIME = 20;

const { sin, cos, PI, max, min, abs, exp, sqrt, hypot, floor } = Math;
const TAU = PI * 2;
const STACK = { size: 3.7, height: 19 };
const STEP = { size: 3, across: 4, rise: 1.5, run: 3.5, z: -9 };
/** When the sheets of an open question leave their stack. */
const LEAVES = 8.92;
/** From when to when the bodies of the stacks rise under the sheets that land. */
const RISE = { from: 6.12, to: 6.64 };
const DYE: Record<Kind, [number, number, number]> = { gap: [0.985, 0.68, 0.235], open: [0.985, 0.68, 0.235], full: [0.56, 0.87, 0.74], wait: [0.86, 0.865, 0.85], na: [0.4, 0.44, 0.45] };
const THREAD: Record<Kind, [number, number, number]> = { gap: [0.94, 0.66, 0.23], open: [0.94, 0.66, 0.23], full: [0.56, 0.85, 0.73], wait: [0.6, 0.66, 0.66], na: [0.3, 0.35, 0.36] };
const BAR: Record<Kind, string> = { gap: "#f0a93a", open: "#f0a93a", full: "#8fd9bb", wait: "#d6d8d0", na: "#7d8a8b" };
/** The axis of the whirl. */
const AXIS = { x: 1, z: -5, turns: 2.7 };

/** Both tiers open with this many sheets, so one still fits both. The others of a graphics card come in during the first seconds. */
const OPENING = 48 * COUNT;
/** How long something that arrives late takes to appear, in milliseconds. */
const LATE = 450;

/** How often the speed is looked at, in milliseconds, and how long after giving up pixels they are not taken back. */
const LOOK = 400, CALM_DOWN = 5000;
/** When a storm that had to hold still tries again, in milliseconds. Every time it fails it waits three times as long. */
const RETRY = 15_000;
/** How long the pages of the record shake after a change, in milliseconds. */
const KICK = 700;

/** How many pixels the software tier may draw while things move, before it adapts. */
const SOFT_PIXELS = 1.02e6;
/** Milliseconds the picture takes to catch up with the page. */
const FOLLOW = 120;

export class Storm {
  /** Settles when the opening can be drawn. Rejects if the scene cannot be set up. */
  readonly ready: Promise<void>;
  /** Settles when every later part is uploaded too. */
  readonly complete: Promise<void>;
  readonly tier: Tier;
  private readonly soft: boolean;
  private readonly side: 1 | -1;
  private readonly gl: WebGLRenderer;
  private readonly scene = new Scene();
  /** cam: the scene as described. lens: the same camera after mirroring, which draws. */
  private readonly cam = new PerspectiveCamera(40, 1, 0.3, 420);
  private readonly lens = new PerspectiveCamera(40, 1, 0.3, 420);
  private readonly kinds: Kind[];
  private readonly stepOf: number[];
  private readonly layers: number;
  private readonly total: number;
  private readonly traits;
  private readonly order: Uint32Array;
  private readonly depth: Float32Array;
  private readonly sheets;
  private readonly trash: { dispose(): void }[] = [];

  /* uniforms: shared by all, and the ones each light has of its own */
  private readonly u = {
    uGlow: { value: new Vector3(0, 1, 0) }, uGlowColour: { value: new Vector3() }, uDay: { value: 0 }, uFog: { value: new Vector2(20, 66) }, uPixel: { value: 0 },
    uCalm: { value: [new Vector4(0, 0, 1, 1), new Vector4(0, 0, 1, 1), new Vector4(0, 0, 1, 1)] }, uCalmBy: { value: new Vector3() },
  };
  private readonly stormLight = { uLight: { value: new Vector3() }, uKey: { value: 1 } };
  private readonly frontLight = { uLight: { value: new Vector3() }, uKey: { value: 1 }, uBlank: { value: 0 } };
  private readonly doorLight = { uLight: { value: new Vector3(-4, 38, -40) }, uKey: { value: 2.1 }, uBlank: { value: 0 } };
  private readonly wordU = { uWord: { value: null as Texture | null }, uInk: { value: 0 }, uEye: { value: new Matrix4() }, uBox: { value: new Vector4(0, 0, 1, 1) } };

  private back!: Batch;
  private far!: Batch;
  private mid!: Batch;
  private near!: Batch;
  private wordBatch!: Batch;
  private door!: Batch;
  private pages: Batch[] = [];
  private pageMaps: Texture[] = [];
  /** How often each page was asked for. An older one that arrives later is thrown away. */
  private readonly asked = [0, 0, 0];
  /** Everything printed piece by piece. Nobody else has a copy, so a lost graphics card gets it printed again. */
  private readonly prints = new Map<Texture, Print>();
  private readonly plates = new Map<string, { x: CanvasRenderingContext2D; texture: Texture }>();
  private floorMesh!: Mesh<BufferGeometry, ShaderMaterial>;
  private threads!: Mesh<BufferGeometry, ShaderMaterial>;
  private strips!: Mesh<BufferGeometry, ShaderMaterial>;
  private reams!: Mesh<BufferGeometry, ShaderMaterial>;
  private bars: Mesh<BufferGeometry, ShaderMaterial>[] = [];

  private want: Want | null = null;
  private wantRatio = 1;
  private word: (WordSheet | null)[] = [];
  private path: ReturnType<typeof cameraTrack> | null = null;
  private places = pagePlaces("wide", 2);
  private shape: Shape = "wide";
  private large = false;

  private width = 1;
  private height = 1;
  private aspect = 1;
  /** The window shape that is being drawn. Only in the opening does it differ from the real one, see FRAMES. */
  private shapeNow = 1;
  private frame: number | undefined;
  private coverX = 1;
  private coverY = 1;
  private wordSince = 0;
  private pagesSince = 0;
  /** Leaves the three pages out of a still. */
  private bare = false;
  private base = 1;
  private level = 1;
  private density = 1;
  private at = 0;
  private goal = 0;
  private time = FIRST_TIME;
  private breath = 1;
  private px = 0;
  private py = 0;
  private tx = 0;
  private ty = 0;
  private gust = 0;
  private face: RecordFace;
  private flip = -1e9;
  private motion: boolean;
  private running = false;
  private raf = 0;
  private last = 0;
  private moved = 0;
  private dirty = true;
  private sharp = false;
  private average = 16;
  private sinceLook = 0;
  private sinceCut = 0;
  private struggling = 0;
  private fine = 0;
  private holding = false;
  private retry = 0;
  private retryIn = RETRY;
  /** Level and speed from before pixels were given up, until it is known whether that helped. */
  private trial: { level: number; average: number } | null = null;
  /** The pace the browser itself keeps to, as in a battery saver, when drawing less does not change it. */
  private cap = 0;
  private probe: { average: number; looks: number } | null = null;
  private probed = false;
  private evenly = 0;
  private opened = false;
  private gone = false;
  private lost = false;
  private readonly queue: (() => void)[] = [];
  private slice = 0;
  private readonly row: number[] = [];
  private readonly frameOut: StormFrame;

  constructor(private readonly options: StormOptions) {
    const { canvas, data, tier } = options;
    this.tier = tier;
    this.soft = tier === "soft";
    this.side = data.lang === "ar" ? -1 : 1;
    this.motion = options.motion ?? true;
    this.frame = options.frame;
    this.face = data.face;
    this.kinds = data.status.map(kindOf);
    this.stepOf = this.kinds.map((_, i) => data.steps.findIndex((s) => s.question === i));
    this.layers = this.soft ? 48 : 100;
    this.total = this.layers * COUNT;
    this.order = new Uint32Array(this.total);
    this.depth = new Float32Array(this.total);
    this.sheets = Array.from({ length: this.total }, newSheet);
    this.traits = this.makeTraits();
    const label = (): Label => ({ x: 0, y: 0, side: "centre", shown: 0, maxWidth: 200, above: 0.5 });
    this.frameOut = { progress: 0, day: 0, topics: TOPIC_ANGLE.map(label), steps: data.steps.map(label) };

    this.gl = new WebGLRenderer({ canvas, antialias: !this.soft, alpha: false, stencil: false, powerPreference: "high-performance" });
    this.gl.outputColorSpace = LinearSRGBColorSpace;
    this.gl.setClearColor(new Color(0.043, 0.082, 0.098), 1);
    canvas.addEventListener("webglcontextlost", this.onLost);
    canvas.addEventListener("webglcontextrestored", this.onRestored);

    let complete!: () => void;
    this.complete = new Promise((resolve) => (complete = resolve));
    this.ready = this.open(complete);
  }

  /* ------------------------------------------------------------------ setting up */

  private makeTraits() {
    const rnd = random(11), bell = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
    return Array.from({ length: this.total }, (_, i) => {
      const loose = rnd() < 0.2, arm = i % 2, big = rnd() < 0.16;
      return {
        stack: i % COUNT, layer: floor(i / COUNT),
        // where it is in the whirl: how far along its band, which band, and how far beside it
        u: rnd(), arm, pace: 0.0085 * (0.94 + 0.12 * rnd()), dr: bell() * (loose ? 9 : 2.5) + (loose ? 3 : 0), dy: bell() * (loose ? 8 : 1.9),
        size: big ? 2.1 + rnd() * 0.9 : 1.15 + rnd() * 0.75,
        phase: rnd() * TAU, beat: 0.35 + rnd() * 0.5, rx: bell() * 0.9, ry: bell() * 1.1, rz: rnd() * TAU, tumble: rnd() < 0.3 ? 0.3 + rnd() * 0.4 : 0,
        bend: 0.12 + rnd() * 0.32, bendTo: rnd() * PI, design: floor(rnd() * 16), j: rnd(), k: rnd() - 0.5, e: rnd(), light: 0.86 + rnd() * 0.14,
      };
    });
  }

  private sheetMaterial(kind: "storm" | "page" | "word", map: Texture, light: Record<string, IUniform>) {
    const m = new ShaderMaterial({
      uniforms: { ...this.u, ...light, ...(kind === "word" ? this.wordU : {}), map: { value: map } },
      defines: kind === "word" ? { WORD: "", FRONT: "" } : kind === "page" ? { FRONT: "" } : {},
      vertexShader: GLSL.SHEET_VERTEX, fragmentShader: GLSL.sheetFragment(kind), side: DoubleSide, transparent: true, depthWrite: kind !== "storm",
    });
    this.trash.push(m);
    return m;
  }

  /** read: something people read. It gets an even sharpness all over, which costs a processor more. */
  private texture(canvas: HTMLCanvasElement, read = false, mips = true) {
    return this.smooth(new CanvasTexture(canvas), read, mips);
  }
  private smooth<T extends Texture>(t: T, read: boolean, mips = true): T {
    t.colorSpace = NoColorSpace;
    t.magFilter = LinearFilter;
    t.anisotropy = this.soft ? (read ? 2 : 1) : 8;
    t.generateMipmaps = mips;
    t.minFilter = !mips ? LinearFilter : this.soft && !read ? LinearMipmapNearestFilter : LinearMipmapLinearFilter;
    this.trash.push(t);
    return t;
  }

  /** Gives the texture at once and fills it piece by piece. then runs when all of it is there. */
  private printed(print: Print, read: boolean, then?: (t: Texture) => void): Texture {
    const t = this.smooth(new DataTexture(null, print.width, print.height), read);
    t.flipY = true;
    t.source.dataReady = false;
    t.needsUpdate = true;
    this.prints.set(t, print);
    this.fill(t, print);
    if (then) this.later(() => then(t));
    return t;
  }
  private fill(t: Texture, print: Print) {
    const { w, h } = print.piece, n = pieces(print), key = `${w}x${h}`, across = print.width / w, down = print.height / h;
    if (!this.plates.has(key)) {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      this.plates.set(key, { x: canvas.getContext("2d")!, texture: new Texture(canvas) });
    }
    const plate = this.plates.get(key)!;
    this.later(() => this.gl.initTexture(t));
    for (let i = 0; i < n; i++) this.later(() => {
      if (!this.prints.has(t)) return;
      paintPiece(print, plate.x, i);
      // the smaller versions are made once, from the whole
      t.generateMipmaps = i === n - 1;
      this.gl.copyTextureToTexture(plate.texture, t, null, new Vector2((i % across) * w, (down - 1 - floor(i / across)) * h));
      t.generateMipmaps = true;
    });
  }
  private drop(t: Texture) {
    this.prints.delete(t);
    t.dispose();
  }

  /** Runs short jobs one by one and gives the page a chance to breathe between them. */
  private later(job: () => void) {
    this.queue.push(job);
    if (!this.slice) this.slice = window.setTimeout(this.work, 0);
  }
  private readonly work = () => {
    this.slice = 0;
    // Until the opening is up, nothing matters more. Afterwards the picture must keep moving.
    const end = performance.now() + (this.opened ? 8 : 22);
    while (this.queue.length && !this.gone) {
      this.queue.shift()!();
      if (performance.now() > end) break;
    }
    if (this.queue.length && !this.gone && !this.slice) this.slice = window.setTimeout(this.work, this.opened ? 4 : 0);
  };
  private flush() {
    return new Promise<void>((resolve) => this.later(resolve));
  }

  private async open(complete: () => void) {
    const { data, fonts } = this.options;
    const faces = [`500 20px ${fonts.display}`, `400 20px ${fonts.text}`, `500 20px ${fonts.text}`, `600 20px ${fonts.text}`];
    await Promise.all(faces.flatMap((f) => [document.fonts.load(f, "abc 30"), document.fonts.load(f, "بيّن سجل")])).catch(() => []);
    if (this.gone) return;

    const map = this.printed(atlas(data, fonts), false), storm = this.sheetMaterial("storm", map, this.stormLight), { side, total } = this;
    this.back = new Batch(2, 3, total, storm, 10, side);
    const blank = this.texture(tiny(), false, false);
    this.wordU.uWord.value = this.texture(tiny("#000"), false, false);
    this.wordBatch = new Batch(5, 7, total, this.sheetMaterial("word", map, this.frontLight), 11, side, true);
    this.far = new Batch(2, 3, total, storm, 12, side);
    this.mid = new Batch(5, 7, total, storm, 13, side);
    this.near = new Batch(13, 17, total, storm, 30, side);
    this.door = new Batch(6, 8, 1, this.sheetMaterial("page", blank, this.doorLight), 5, side);
    this.pages = [0, 1, 2].map(() => new Batch(14, 18, 1, this.sheetMaterial("page", blank, this.frontLight), 20, side));
    this.scene.add(...[this.back, this.wordBatch, this.far, this.mid, this.near, this.door, ...this.pages].map((b) => b.mesh));
    this.scenery(blank);
    if (this.width > 1) this.layout();

    const compiled = this.gl.compileAsync(this.scene, this.lens);
    await Promise.all([this.flush(), compiled]);
    if (this.gone) return;
    this.opened = true;
    this.touch();
    void this.rest().then(complete);
  }

  /** What comes after the opening. Each piece is drawn and uploaded on its own. */
  private async rest() {
    const { data, fonts } = this.options;
    this.later(() => {
      const { ink, want } = wordDrawing(this.soft ? 2048 : 3072, fonts);
      this.printed(ink, false, (t) => {
        this.wordU.uWord.value = t;
        this.want = readWant(want);
        this.wantRatio = want.width / want.height;
        this.placeWord();
        this.wordSince = performance.now();
      });
    });
    this.large = this.wantsLarge();
    [0, 1, 2].forEach((i) => this.printPage(i));
    this.printed(finalPage(data, { lang: data.lang, large: false }, fonts), true, (t) => {
      (this.door.mesh.material as ShaderMaterial).uniforms.map!.value = t;
    });
    this.later(() => {
      const t = this.texture(floorPlan(this.kinds), true);
      this.floorMesh.material.uniforms.map!.value = t;
      this.gl.initTexture(t);
    });
    this.later(() => {
      const t = this.texture(pageEdges(), true);
      t.wrapS = t.wrapT = RepeatWrapping;
      this.reams.material.uniforms.map!.value = t;
      this.gl.initTexture(t);
    });
    this.printed(stepStrips(data, fonts), true, (t) => {
      this.strips.material.uniforms.map!.value = t;
    });
    // jobs may add jobs of their own, so the line is run down twice
    await this.flush();
    await this.flush();
    // one at a time, with room between them, so that none of them is felt
    if (this.soft && this.running) for (const mesh of this.scene.children.filter((m) => !m.visible)) {
      await new Promise((resolve) => window.setTimeout(resolve, 140));
      if (this.gone) return;
      this.warm(mesh);
    }
    await this.flush();
    if (this.gone) return;
    this.touch();
  }

  /**
   * A processor translates a shader when it first draws with it, which would stop the page for a tenth of a second in the
   * middle of a scroll. So each piece draws one pixel now, and the real picture goes over it in the same moment.
   */
  private warm(mesh: Object3D) {
    if (!this.path || this.lost || mesh.visible) return;
    const others = this.scene.children.filter((m) => m.visible), { geometry } = mesh as Mesh<InstancedBufferGeometry>, { instanceCount } = geometry;
    for (const m of others) m.visible = false;
    mesh.visible = true;
    if (instanceCount === 0) geometry.instanceCount = 1;
    this.gl.setScissor(0, 0, 1, 1);
    this.gl.setScissorTest(true);
    this.gl.render(this.scene, this.lens);
    this.gl.setScissorTest(false);
    if (instanceCount === 0) geometry.instanceCount = 0;
    mesh.visible = false;
    for (const m of others) m.visible = true;
    this.draw(performance.now());
  }

  private pageDrawing(i: number) {
    const { data, fonts } = this.options, lead = { lang: data.lang, large: this.large };
    return i === 0 ? claimPage(this.face, lead, fonts) : i === 1 ? procedurePage(this.face, data, lead, fonts) : slipPage(this.face, lead, fonts);
  }
  /** The old page stays until the new one is whole. */
  private printPage(i: number) {
    const mine = ++this.asked[i]!;
    this.printed(this.pageDrawing(i), true, (t) => {
      if (mine !== this.asked[i]) return this.drop(t);
      const old = this.pageMaps[i];
      this.pageMaps[i] = t;
      (this.pages[i]!.mesh.material as ShaderMaterial).uniforms.map!.value = t;
      if (old) this.drop(old);
      else this.pagesSince = performance.now();
      this.touch();
    });
  }
  private wantsLarge() {
    return this.places.three[0]!.h * this.height * 0.707 < 230;
  }

  /** The sky, the floor, the threads above the stacks, the fronts of the steps and the line through the record. */
  private scenery(blank: Texture) {
    const keep = <M extends Mesh>(m: M, order: number) => {
      m.frustumCulled = false;
      m.renderOrder = order;
      this.scene.add(m);
      this.trash.push(m.geometry, m.material as ShaderMaterial);
      return m;
    };
    keep(new Mesh(new SphereGeometry(200, 40, 28), new ShaderMaterial({ uniforms: this.u, side: BackSide, depthWrite: false, depthTest: false, vertexShader: GLSL.DOME_VERTEX, fragmentShader: GLSL.DOME_FRAGMENT })), 0);
    this.floorMesh = keep(new Mesh<BufferGeometry, ShaderMaterial>(new CircleGeometry(FLOOR, 48).rotateX(-PI / 2), new ShaderMaterial({
      depthWrite: false, side: DoubleSide, uniforms: { ...this.u, map: { value: blank }, uShow: { value: 0 }, uSide: { value: this.side } }, vertexShader: GLSL.FLOOR_VERTEX, fragmentShader: GLSL.FLOOR_FRAGMENT,
    })), 1);

    const line = { pos: [] as number[], other: [] as number[], tint: [] as number[], at: [] as number[], index: [] as number[] }, { side } = this;
    /** One thread through the points of a curve, as a ribbon. grown: how far along it each point is. */
    const thread = (n: number, point: (u: number) => [number, number, number], tint: readonly number[], grown: (u: number) => number) => {
      for (let i = 0; i <= n; i++) {
        const u = i / n, p = point(u), q = point(u + 1 / n), base = line.pos.length / 3;
        for (const edge of [-1, 1]) {
          line.pos.push(...p);
          line.other.push(...q);
          line.tint.push(...tint);
          line.at.push(grown(u), edge);
        }
        if (i < n) line.index.push(...[0, 1, 3, 0, 3, 2].map((v) => base + v));
      }
    };
    this.kinds.forEach((kind, k) => thread(20, (u) => {
      const r = lerp(RING - 2.4, 3, u), a = STACK_ANGLE[k]!;
      return [cos(a) * r * side, lerp(STACK.height + 0.2, 12, u) - sin(u * PI) * 2, sin(a) * r];
    }, THREAD[kind], (u) => u));
    thread(64, (u) => [cos(u * TAU) * 3, 12, sin(u * TAU) * 3], [0.93, 0.94, 0.9], () => 1);
    const lines = new BufferGeometry();
    for (const [name, list, size] of [["position", line.pos, 3], ["other", line.other, 3], ["tint", line.tint, 3], ["at", line.at, 2]] as const) lines.setAttribute(name, new Float32BufferAttribute(list, size));
    lines.setIndex(line.index);
    this.threads = keep(new Mesh<BufferGeometry, ShaderMaterial>(lines, new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uGrown: { value: 0 }, uShow: { value: 1 }, uWide: { value: new Vector2() } }, vertexShader: GLSL.THREAD_VERTEX, fragmentShader: GLSL.THREAD_FRAGMENT,
    })), 9);

    this.reams = keep(new Mesh<BufferGeometry, ShaderMaterial>(this.reamShape(), new ShaderMaterial({
      uniforms: { ...this.stormLight, map: { value: blank }, uLanded: { value: 0 }, uBurn: { value: 0 }, uLeave: { value: 0 }, uSink: { value: 0 } }, vertexShader: GLSL.REAM_VERTEX, fragmentShader: GLSL.REAM_FRAGMENT, side: DoubleSide,
    })), 4);

    const n = this.options.data.steps.length, half = (STEP.across * STEP.size) / 2 + 0.12;
    const q = { pos: [] as number[], uv: [] as number[], at: [] as number[], foot: [] as number[], index: [] as number[] };
    for (let i = 0; i < n; i++) {
      const z = STEP.z - i * STEP.run + STEP.size * 0.7071 + 0.1, y0 = i * STEP.rise + 0.12, y1 = y0 + STEP.rise - 0.06;
      for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]] as const) {
        q.pos.push(x * half, y ? y1 : y0, z);
        q.uv.push((x + 1) / 2, 1 - (i + 1 - y) / n);
        q.at.push(i / n);
        q.foot.push(y0);
      }
      q.index.push(...[0, 1, 2, 0, 2, 3].map((v) => v + i * 4));
    }
    const fronts = new BufferGeometry();
    fronts.setAttribute("position", new Float32BufferAttribute(q.pos, 3));
    fronts.setAttribute("uv", new Float32BufferAttribute(q.uv, 2));
    fronts.setAttribute("at", new Float32BufferAttribute(q.at, 1));
    fronts.setAttribute("foot", new Float32BufferAttribute(q.foot, 1));
    fronts.setIndex(q.index);
    this.strips = keep(new Mesh<BufferGeometry, ShaderMaterial>(fronts, new ShaderMaterial({ uniforms: { map: { value: blank }, uBuilt: { value: 0 }, uTall: { value: 0 } }, vertexShader: GLSL.STRIP_VERTEX, fragmentShader: GLSL.STRIP_FRAGMENT })), 8);

    this.bars = [0, 1, 2].map(() => keep(new Mesh<BufferGeometry, ShaderMaterial>(new PlaneGeometry(1, 1), new ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: { uColour: { value: new Color() }, uShow: { value: 0 } }, vertexShader: GLSL.BAR_VERTEX, fragmentShader: GLSL.BAR_FRAGMENT,
    })), 19));
  }

  private reamShape() {
    const pos: number[] = [], uv: number[] = [], tint: number[] = [], extra: number[] = [], normal: number[] = [], index: number[] = [], w = STACK.size * 0.465, d = w * 1.41421, { side } = this;
    this.kinds.forEach((kind, k) => {
      const a = STACK_ANGLE[k]!, c = cos(a), s = sin(a), step = this.stepOf[k]!;
      // out from the middle of the ring is the long side of a sheet
      const put = (r: number, t: number) => [(c * (RING + r) - s * t) * side, s * (RING + r) + c * t] as const;
      const sides = [[[-d, w], [-d, -w], [-1, 0]], [[-d, -w], [d, -w], [0, -1]], [[d, -w], [d, w], [1, 0]], [[d, w], [-d, w], [0, 1]]] as const;
      sides.forEach(([from, to, out], f) => {
        const base = pos.length / 3, shift = fract(k * 0.37 + f * 0.21);
        // several rows, so the light can change on the way up
        for (let j = 0; j <= 4; j++)
          for (const [p, u] of [[from, 0], [to, 1]] as const) {
            const [x, z] = put(p[0], p[1]);
            pos.push(x, (j / 4) * (STACK.height - 0.1), z);
            uv.push(u, (j / 4) * 0.62 + shift);
            tint.push(...DYE[kind]);
            extra.push(k / COUNT, step, this.sinks(k) ? 1 : 0);
            normal.push((c * out[0] - s * out[1]) * side, 0, s * out[0] + c * out[1]);
          }
        for (let j = 0; j < 4; j++) index.push(...[0, 1, 3, 0, 3, 2].map((v) => base + j * 2 + v));
      });
    });
    const g = new BufferGeometry();
    for (const [name, list, size] of [["position", pos, 3], ["uv", uv, 2], ["tint", tint, 3], ["turn", extra, 3], ["normal", normal, 3]] as const) g.setAttribute(name, new Float32BufferAttribute(list, size));
    g.setIndex(index);
    return g;
  }
  /** Stacks that would stand between the reader and the steps go down into the floor. */
  private sinks(k: number) {
    return this.stepOf[k]! < 0 && (sin(STACK_ANGLE[k]!) * RING > -12 || cos(STACK_ANGLE[k]!) * RING < 9);
  }

  /* ------------------------------------------------------------------ sizes */

  setSize(width: number, height: number, density = window.devicePixelRatio || 1, frame = this.frame) {
    if (width < 1 || height < 1 || (width === this.width && height === this.height && density === this.density && frame === this.frame)) return;
    this.frame = frame;
    this.width = width;
    this.height = height;
    this.density = density;
    this.aspect = width / height;
    this.shape = shapeOf(width, height);
    this.places = pagePlaces(this.shape, this.aspect);
    this.base = this.soft ? clamp(sqrt(SOFT_PIXELS / (width * height)), 0.45, max(1, min(density, 1.5))) : clamp(density, 1, 2);
    this.setRatio(this.base * this.level);
    if (this.far) this.layout();
    this.touch();
    // A new size empties the canvas. Browsers report a resize after the drawing of a frame, so waiting for the next one would show a dark one.
    if (this.opened && this.running) {
      this.soften();
      this.moved = performance.now();
      this.draw(this.moved);
    }
  }
  private setRatio(r: number) {
    this.gl.setPixelRatio(r);
    this.gl.setSize(this.width, this.height, false);
  }

  private eyeTan() {
    return Math.tan((44 * PI) / 360) * (this.shape === "tall" ? 1.3 : lerp(1, 1.9 / min(this.aspect, 1.9), 0.4));
  }

  private layout() {
    const { width: W, height: H, aspect } = this;

    // Seen from above, the ring and its names fill the place the words leave free.
    const cam = new PerspectiveCamera(90, 1);
    cam.position.set(...ABOVE.position);
    cam.lookAt(...ABOVE.target);
    cam.updateMatrixWorld();
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    const v = new Vector3();
    for (let i = 0; i < 48; i++) {
      v.set(cos((i / 48) * TAU) * (RING + 3.4), STACK.height, sin((i / 48) * TAU) * (RING + 3.4)).applyMatrix4(cam.matrixWorldInverse);
      x0 = min(x0, v.x / -v.z);
      x1 = max(x1, v.x / -v.z);
      y0 = min(y0, v.y / -v.z);
      y1 = max(y1, v.y / -v.z);
    }
    const tall = this.shape === "tall", named = this.named(), name = named ? this.nameWidth() : 0, gap = !named ? 4 : tall ? 24 : 14;
    const room = tall ? { l: 8, r: W - 8, t: H * 0.33, b: H * 0.77 } : { l: W * (this.shape === "mid" ? 0.33 : 0.3), r: W - 24, t: max(70, H * 0.085), b: H - max(20, H * 0.03) };
    const lines = !named ? 4 : tall ? 46 : max(30, H * 0.05), rw = (room.r - room.l) / 2 - name - gap, rh = (room.b - room.t) / 2 - lines, r = min(rw, rh * ((x1 - x0) / (y1 - y0)));
    const tan = (((x1 - x0) / 2) * (H / 2)) / r, cx = (room.l + room.r) / W - 1, cy = 1 - (room.t + room.b) / H;
    this.path = cameraTrack(this.shape, aspect, this.eyeTan(), { tan, x: cx - (x0 + x1) / 2 / tan / aspect, y: cy - (y0 + y1) / 2 / tan }, this.frame);
    this.placeWord();
    if (this.asked[0] && this.large !== this.wantsLarge()) {
      this.large = !this.large;
      for (let i = 0; i < 3; i++) this.printPage(i);
    }
  }
  /** On a phone the names would take more room than the ring. There the list of groups in the page has to do. */
  private named() {
    return this.width >= 600;
  }
  private nameWidth() {
    return this.shape === "tall" ? clamp(this.width * 0.215, 78, 160) : clamp(this.width * 0.1, 112, 250);
  }

  private placeWord() {
    if (!this.want) return;
    const { aspect, side } = this, tan = this.eyeTan(), eye = eyeAt(new Vector3(...EYE.position), new Vector3(...EYE.target), tan, aspect);
    const room = wordRoom(this.shape), h = min(room.h, (room.w * aspect) / this.wantRatio), box: Box = { x: room.x, y: room.y, w: (h * this.wantRatio) / aspect, h };
    const count = this.soft ? 210 : 430, cut = cutWord({ want: this.want, box, eye, tan, aspect, count, near: EYE.near, far: EYE.far, mirrored: side < 0 });
    this.word = Array.from({ length: this.total }, () => null);
    const stride = floor(this.total / cut.length);
    cut.forEach((c, i) => (this.word[i * stride] = c));
    const [x, y, z] = EYE.position, [a, b, c] = EYE.target;
    this.wordU.uEye.value.copy(side > 0 ? eye.matrix : eyeAt(new Vector3(-x, y, z), new Vector3(-a, b, c), tan, aspect).matrix);
    this.wordU.uBox.value.set(box.x * side - box.w, box.y - box.h, 0.5 / box.w, 0.5 / box.h);
    this.touch();
  }

  /* ------------------------------------------------------------------ what the page tells the scene */

  /** Screens scrolled from the top of the story. jump: be there at once, as after a reload or a link. */
  setProgress(progress: number, jump = false) {
    this.goal = clamp(progress, 0, LENGTH);
    if (jump) {
      this.at = this.goal;
      this.touch();
    } else if (this.goal !== this.at) this.wake();
  }
  /** From -1 to 1 across the window, y up. Null when the pointer has left. */
  setPointer(at: { x: number; y: number } | null) {
    const x = at?.x ?? 0, y = at?.y ?? 0;
    // A sharp picture that people are reading stays as it is. The next scroll takes the new place into account.
    if (this.reads() && this.sharp) {
      this.tx = x;
      this.ty = y;
      return;
    }
    this.gust = min(1, this.gust + hypot(x - this.tx, y - this.ty) * (at ? 1.2 : 0));
    this.tx = x;
    this.ty = y;
    this.wake();
  }
  setRecord(face: RecordFace) {
    if (sameFace(face, this.face)) return;
    const old = this.face;
    this.face = face;
    // Only what the change touches, page by page: on the processor one page takes a tenth of a second.
    [old.answer !== face.answer, old.shown !== face.shown, old.kind !== face.kind || old.conclusion !== face.conclusion || old.note !== face.note].forEach((changed, i) => {
      if (changed && this.asked[i]) this.printPage(i);
    });
    // A picture at rest on the processor is drawn once more as it is, sharp. Shaking the pages would blur them just when people look for the change.
    this.flip = performance.now() - (this.sharp && this.reads() ? KICK + 200 : 0);
    this.touch();
  }
  setMotion(on: boolean) {
    this.motion = on;
    if (on) this.release();
    this.wake();
  }
  start() {
    if (this.running) return;
    this.running = true;
    this.last = 0;
    this.touch();
  }
  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
  private touch() {
    this.dirty = true;
    this.wake();
  }
  private wake() {
    if (this.running && !this.raf && this.opened && !this.lost) this.raf = requestAnimationFrame(this.loop);
  }

  /** In pixels: the centres of the three record pages and the edges they stand between, for placing controls under them. */
  recordColumns() {
    const { three } = this.places, { side, width: W, height: H, aspect } = this, p = three[0]!;
    return { centres: three.map((c) => (c.x * side * 0.5 + 0.5) * W), half: halfWidth(p.h, aspect) * W * 0.5, top: (0.5 - p.y * 0.5 - p.h * 0.5) * H, bottom: (0.5 - p.y * 0.5 + p.h * 0.5) * H };
  }

  /** One exact picture, for posters. Draws on the scene's own canvas, and puts its size back. take runs while the picture is there. */
  async still<T>(progress: number, width: number, height: number, density: number, take: (canvas: HTMLCanvasElement) => T, bare = false): Promise<T> {
    await this.complete;
    const before = { at: this.at, goal: this.goal, time: this.time, px: this.px, py: this.py }, { width: w, height: h, density: d, frame } = this;
    this.setSize(width, height, density, width / height);
    this.unveil();
    this.sharp = false;
    this.setRatio(density);
    Object.assign(this, { at: progress, goal: progress, time: FIRST_TIME, px: 0, py: 0, wordSince: 0, pagesSince: 0, bare });
    this.draw(performance.now());
    const taken = take(this.options.canvas);
    Object.assign(this, before, { width: 0, bare: false });
    this.setSize(w, h, d, frame);
    return taken;
  }

  dispose() {
    this.gone = true;
    this.stop();
    clearTimeout(this.slice);
    clearTimeout(this.retry);
    this.options.canvas.removeEventListener("webglcontextlost", this.onLost);
    this.options.canvas.removeEventListener("webglcontextrestored", this.onRestored);
    for (const b of [this.back, this.far, this.mid, this.near, this.wordBatch, this.door, ...this.pages]) b?.dispose();
    for (const t of [...this.trash, ...this.prints.keys()]) t.dispose();
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
  private readonly onLost = (e: Event) => {
    e.preventDefault();
    this.lost = true;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    if (!this.gone) this.options.onEvent?.("lost");
  };
  private readonly onRestored = () => {
    for (const [t, print] of this.prints) this.fill(t, print);
    void this.flush().then(() => {
      if (this.gone || this.gl.getContext().isContextLost()) return;
      this.lost = false;
      this.touch();
    });
  };

  /* ------------------------------------------------------------------ the loop */

  /** On the processor, a picture that people are reading comes to rest at once and is then left alone. A graphics card draws sharp all the time. */
  private reads() {
    const s = this.at;
    return this.soft && this.goal === s && ((s > 1.15 && s < 1.9) || (s > 2.5 && s < 5.75) || (s > 6.9 && s < 11.3));
  }

  private readonly loop = (now: number) => {
    this.raf = 0;
    if (!this.running || this.lost) return;
    const first = this.last === 0, passed = first ? 16 : now - this.last, dt = min(100, passed);
    this.last = now;
    const before = this.at;
    this.at += (this.goal - this.at) * (1 - exp(-dt / FOLLOW));
    if (abs(this.goal - this.at) < 0.0004) this.at = this.goal;
    const ease = 1 - exp(-dt / 160);
    this.px += (this.tx - this.px) * ease;
    this.py += (this.ty - this.py) * ease;
    this.gust *= exp(-dt / 700);
    const s = this.at, calm = this.reads(), travels = abs(s - before) > 1e-5 || now - this.flip < KICK + 100 || now - max(this.wordSince, this.pagesSince) < LATE + 100;
    const moving = travels || (!calm && abs(this.tx - this.px) + abs(this.ty - this.py) > 0.002);
    if (moving) this.moved = now;

    // While people read, the storm holds its breath. Then the picture is drawn once more at full size.
    const reading = (s > 1.15 && s < 1.9) || (s > 2.5 && s < 5.75) || (s > 6.9 && s < 11.3);
    const want = !this.motion || this.holding ? 0 : reading ? (now - this.moved > (calm ? 100 : 900) ? 0 : 0.35) : 1;
    this.breath += (want - this.breath) * (1 - exp(-dt / (calm && want === 0 ? 50 : 350)));
    if (want === 0 && this.breath < 0.004) this.breath = 0;
    this.time += (dt / 1000) * this.breath;

    const rested = now - this.moved > 250;
    if (moving || this.breath > 0 || this.dirty) {
      this.dirty = false;
      const still = this.sharp && !moving && this.breath === 0;
      if (still) this.unveil();
      else if (this.sharp) this.soften();
      // after a pause in a hidden tab the time says nothing about the speed
      else if (!first && passed < 1000 && (!this.queue.length || passed > 60)) this.adapt(passed);
      this.draw(now);
    } else if (rested) {
      // At rest: one sharp picture, and then nothing runs until something changes.
      if (!this.sharp) this.sharpen(now);
      this.last = 0;
      return;
    }
    this.raf = requestAnimationFrame(this.loop);
  };

  private fade: Animation | null = null;
  private sharpen(now: number) {
    const { canvas, veil } = this.options, to = max(1, this.base);
    this.sharp = true;
    if (to <= this.gl.getPixelRatio() * 1.02) return this.draw(now);
    if (veil) {
      // the last coarse picture stays underneath while the sharp one comes in, so nothing jumps
      this.draw(now);
      veil.width = canvas.width;
      veil.height = canvas.height;
      veil.getContext("2d", { alpha: false })!.drawImage(canvas, 0, 0);
      veil.style.visibility = "visible";
    }
    this.setRatio(to);
    this.draw(now);
    if (!veil) return;
    const fade = (this.fade = canvas.animate([{ opacity: 0 }, { opacity: 1 }], 160));
    fade.onfinish = () => this.unveil();
  }
  private unveil() {
    this.fade?.cancel();
    this.fade = null;
    if (this.options.veil) this.options.veil.style.visibility = "hidden";
  }
  /** Back to the size that can move. A drawing has to follow at once, because the new size empties the canvas. */
  private soften() {
    this.unveil();
    this.sharp = false;
    const ratio = this.base * this.level;
    if (abs(ratio - this.gl.getPixelRatio()) > 1e-4) this.setRatio(ratio);
  }

  /** If this computer falls behind, draw fewer pixels. Give them back when there is room. Everything here counts time, not frames: a slow computer has few of those. */
  private adapt(dt: number) {
    const low = this.soft ? 0.62 : 0.5, { level } = this;
    // One long frame is a hitch, several are a slow computer.
    this.average += (min(dt, 120) - this.average) * min(0.2, 1 - exp(-dt / 250));
    this.struggling = level <= low && this.average > 50 ? this.struggling + dt : 0;
    if (this.holding) {
      // it draws only while the page is scrolled, and if that runs well for a while, so will the storm
      this.fine = this.average < 30 ? this.fine + dt : 0;
      if (this.fine > 2000) this.release();
    } else if (this.struggling > 2000) this.hold();

    this.sinceCut += dt;
    if ((this.sinceLook += dt) < LOOK) return;
    this.sinceLook = 0;
    // Battery savers let a page draw 30 times a second, whatever it draws. That is a pace, not a weakness.
    if (this.trial && level <= low) {
      if (this.average > 28 && this.average < 40 && this.average > this.trial.average * 0.92) {
        this.cap = this.average;
        this.level = this.trial.level;
        this.trial = null;
        return this.setRatio(this.base * this.level);
      }
      this.trial = null;
    }
    if (this.cap && this.average < this.cap * 0.75) this.cap = 0;
    // A hitch while loading can send the size straight to the bottom, and then nothing was compared. So look once from there.
    if (this.probe) {
      if (++this.probe.looks < 3) return;
      const even = this.average < this.probe.average * 1.08;
      this.probe = null;
      if (even) this.cap = this.average;
      else this.setRatio(this.base * (this.level = low));
      return;
    }
    if (!this.cap && !this.probed && level <= low && this.average > 28 && this.average < 40) {
      if (++this.evenly < 5) return;
      this.probed = true;
      this.probe = { average: this.average, looks: 0 };
      this.level = min(1, low + 0.3);
      return this.setRatio(this.base * this.level);
    }
    this.evenly = 0;
    const slow = this.cap ? this.cap * 1.3 : this.soft ? 26 : 23, quick = this.cap ? this.cap * 1.08 : this.soft ? 20 : 17.6;
    let next = level;
    if (this.average > slow) {
      this.trial ??= { level, average: this.average };
      next = max(low, this.average > 50 ? low : level - 0.1 * clamp((this.average - slow) / 4, 1, 3));
      this.sinceCut = 0;
    } else {
      this.trial = null;
      if (this.average < quick && this.sinceCut > CALM_DOWN) next = min(1, level + 0.05);
    }
    if (next === level) return;
    this.level = next;
    this.setRatio(this.base * next);
  }

  /** Too slow even at the lowest setting: the storm stands still between scrolls, and tries again later. */
  private hold() {
    this.holding = true;
    this.struggling = this.fine = 0;
    this.options.onEvent?.("slow");
    clearTimeout(this.retry);
    this.retry = window.setTimeout(() => {
      this.release();
      // one look is enough this time
      this.average = 60;
      this.struggling = 2000 - LOOK;
      this.wake();
    }, this.retryIn);
    this.retryIn *= 3;
  }
  private release() {
    if (!this.holding) return;
    clearTimeout(this.retry);
    this.holding = false;
    this.struggling = this.fine = 0;
    this.average = 16;
    this.options.onEvent?.("steady");
  }

  /* ------------------------------------------------------------------ one picture */

  private readonly right = new Vector3();
  private readonly up = new Vector3();
  private readonly fwd = new Vector3();
  private readonly v = new Vector3();
  private readonly qa: Quat = [0, 0, 0, 1];
  private readonly qb: Quat = [0, 0, 0, 1];
  private readonly quat = new Quaternion();
  private readonly tilt = new Quaternion();
  private readonly euler = new Euler();
  private readonly one = newSheet();
  private tan = 0.4;
  private sx = 0;
  private sy = 0;
  private focus = 16;

  private axes() {
    this.right.setFromMatrixColumn(this.cam.matrixWorld, 0);
    this.up.setFromMatrixColumn(this.cam.matrixWorld, 1);
    this.fwd.setFromMatrixColumn(this.cam.matrixWorld, 2).negate();
  }
  private look() {
    const { cam, lens, side } = this, k = this.path!(this.at, this.row), px = this.px * side, lean = k[C.lean]! * lerp(1.5, 0.75, sm(5.8, 7, this.at));
    this.tan = k[C.tan]!;
    this.sx = k[C.sx]!;
    this.sy = k[C.sy]!;
    this.focus = k[C.focus]!;
    cam.fov = (Math.atan(this.tan) * 360) / PI;
    // like object-fit: cover, for a still of another shape
    this.shapeNow = lerp(this.frame ?? this.aspect, this.aspect, sm(0.02, 0.7, this.at));
    this.coverX = max(1, this.shapeNow / this.aspect);
    this.coverY = max(1, this.aspect / this.shapeNow);
    cam.aspect = this.shapeNow;
    cam.updateProjectionMatrix();
    // the lens is shifted rather than turned, so upright things stay upright wherever they stand in the frame
    cam.projectionMatrix.elements[8] = -this.sx;
    cam.projectionMatrix.elements[9] = -this.sy;
    cam.position.set(k[C.px]!, k[C.py]!, k[C.pz]!);
    this.v.set(k[C.tx]!, k[C.ty]!, k[C.tz]!);
    cam.lookAt(this.v);
    cam.updateMatrixWorld();
    this.axes();
    cam.position.addScaledVector(this.right, px * lean).addScaledVector(this.up, this.py * lean * 0.6);
    cam.lookAt(this.v);
    cam.rotateZ(k[C.roll]! - px * 0.012 * min(1, k[C.lean]!));
    cam.updateMatrixWorld();
    this.axes();
    lens.position.set(cam.position.x * side, cam.position.y, cam.position.z);
    lens.quaternion.set(cam.quaternion.x, cam.quaternion.y * side, cam.quaternion.z * side, cam.quaternion.w);
    lens.projectionMatrix.copy(cam.projectionMatrix);
    lens.projectionMatrix.elements[8] = -this.sx * side;
    const m = lens.projectionMatrix.elements;
    m[0]! *= this.coverX;
    m[8]! *= this.coverX;
    m[5]! *= this.coverY;
    m[9]! *= this.coverY;
    lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert();
    lens.updateMatrixWorld();
  }

  private draw(now: number) {
    if (!this.path || this.lost) return;
    this.look();
    const { u, side, cam } = this, s = this.at, tall = this.shape === "tall";
    const hero = 1 - sm(0.3, 0.85, s), word = sm(0.6, 1.15, s) * (1 - sm(1.88, 2.25, s)), held = sm(2.1, 2.55, s) * (1 - sm(5.72, 5.98, s));
    const settled = sm(5.95, 6.9, s), plan = sm(8.95, 9.7, s), day = s > 10.8 ? 1 - sm(DOOR.z + 2.5, DOOR.z + 8, cam.position.z) : 0;
    /** What the header stands on. The bright page is behind it before the day is. */
    let daylight = day;

    const light = this.stormLight.uLight.value.set(lerp(7, 0, settled), lerp(25, 32, settled), lerp(-15, -5, settled));
    u.uGlow.value.copy(light).lerp(this.v.set(0, 30, -104), plan);
    if (plan > 0) light.lerp(this.v.set(0, 35, -52), plan);
    light.x *= side;
    u.uGlow.value.x *= side;
    u.uGlow.value.sub(this.lens.position).normalize();
    u.uGlowColour.value.set(1, 1, 1).multiplyScalar((1 - 0.75 * sm(30, 62, cam.position.y)) * (1 - 0.35 * word) * (1 - 0.45 * held));
    this.stormLight.uKey.value = lerp(2.1, 1.6, settled);
    u.uDay.value = day;
    u.uPixel.value = (2 * this.tan) / (this.height * this.gl.getPixelRatio());
    const high = tall ? 1 + sm(40, 90, cam.position.y) : 1;
    u.uFog.value.set(lerp(lerp(19, 60, settled) * high, 34, day), lerp(lerp(64, 190, settled) * high, 135, day));
    // the pages in front of the lens have a lamp of their own, above the reader's left shoulder
    const lamp = this.frontLight.uLight.value.copy(cam.position).addScaledVector(this.right, -6).addScaledVector(this.up, 9).addScaledVector(this.fwd, -2);
    lamp.x *= side;
    this.frontLight.uKey.value = lerp(1.25, 1.5, word);
    this.wordU.uInk.value = sm(0.42, 0.85, s) * (1 - sm(2.05, 2.4, s));

    const calm = u.uCalm.value, text = tall ? [0, -0.42, 1.35, 0.86] : [-0.46, -0.4, 0.86, 0.72];
    calm[0]!.set(0, 1.04, 1.6, tall ? 0.17 : 0.2);
    if (s < 0.9) calm[1]!.set(text[0]! * side, text[1]!, text[2]!, text[3]!);
    else if (s < 2.2) calm[1]!.set((tall ? 0 : -0.68) * side, tall ? -0.66 : -0.55, tall ? 1.3 : 0.5, 0.5);
    else calm[1]!.set(0, 0, 1.6, 1.6);
    for (const r of calm) r.set(r.x * this.coverX, r.y * this.coverY, r.z * this.coverX, r.w * this.coverY);
    u.uCalmBy.value.set(0.3 * (1 - day), s < 0.9 ? 0.82 * hero : s < 2.2 ? 0.85 * word : 0.7 * held, 0);

    this.storm(hero, word, held, day, text);
    this.record(now);

    const lit = sm(6.2, 6.9, s) * (day > 0.9 ? 0 : 1);
    this.floorMesh.visible = lit > 0;
    this.floorMesh.material.uniforms.uShow!.value = lit * lerp(1, 0.55, plan);
    const r = this.reams.material.uniforms;
    this.reams.visible = s > 6.1 && day < 1;
    r.uLanded!.value = clamp((s - RISE.from) / (RISE.to - RISE.from));
    r.uBurn!.value = clamp((s - 6.72) / 0.45);
    r.uLeave!.value = s - LEAVES;
    r.uSink!.value = sm(9.0, 9.7, s) * (STACK.height + 1);
    // They belong to the view from above. Down on the floor they would only cross the picture.
    const threads = 0.8 * (1 - sm(7.84, 8.1, s)), wide = 2 / this.gl.getPixelRatio();
    this.threads.visible = s > 6.75 && threads > 0.01;
    this.threads.material.uniforms.uGrown!.value = sm(6.75, 7.2, s) * 1.001;
    this.threads.material.uniforms.uShow!.value = threads;
    (this.threads.material.uniforms.uWide!.value as Vector2).set(max(1.6, wide) / this.width, max(1.6, wide) / this.height);
    this.strips.visible = s > 9.2 && day < 1;
    this.strips.material.uniforms.uBuilt!.value = sm(9.3, 9.85, s);
    this.strips.material.uniforms.uTall!.value = (STEP.rise * this.height) / (2 * this.tan);
    if (s > 8.8) {
      const d = Object.assign(this.one, { x: 0, y: DOOR.y, z: DOOR.z, size: DOOR.size, bend: 0.03, bendTo: 0.4, phase: 1, r: 1, g: 1, b: 1, packed: 0, blur: 0, day: 0, light: 1 });
      d.q[0] = d.q[1] = d.q[2] = 0;
      d.q[3] = 1;
      d.alpha = sm(8.8, 9.3, s) * sm(1.5, 8, cam.position.z - DOOR.z);
      if (d.alpha > 0.005) this.door.put(d);
      // Once the page is wider than the window, its lines would be cut at both ends. It is blank before that.
      const near = this.tan * max(0.1, cam.position.z - DOOR.z), wide = (DOOR.size / 2) / (near * this.aspect);
      this.doorLight.uBlank.value = sm(0.86, 1.3, wide);
      daylight = max(day, sm(1, 1.3, wide) * sm(1.1, 1.3, (DOOR.size * 0.7071) / near));
    }
    this.door.mesh.renderOrder = day > 0 ? 14 : 5;
    this.door.done();
    this.gl.render(this.scene, this.lens);
    this.report(daylight);
  }

  /** Loose in the whirl, then for a moment part of the word, then on the stack of its question, then part of a step, and at the end laid out in order. */
  private storm(hero: number, word: number, held: number, day: number, text: number[]) {
    const { traits, sheets, depth, order, right, up, fwd, qa, qb, tan, shapeNow: aspect, focus, layers, time: T } = this, s = this.at, px = this.px * this.side, py = this.py;
    const cx = this.cam.position.x, cy = this.cam.position.y, cz = this.cam.position.z, last = layers - 1, perStep = Math.ceil(layers / STEP.across);
    // where loose sheets may not be: behind the words, and around what is being read
    const clear = max(hero, word, held), t = sm(0.25, 0.8, s), hx = lerp(text[0]!, 0, t), hy = lerp(text[1]!, 0, t), hw = lerp(text[2]! * 0.94, 1.06, t), hh = lerp(text[3]! * 0.94, 1.12, t);
    const limit = s < 1.9 ? lerp(22, EYE.far + 3, t) : lerp(EYE.far + 3, 15, sm(1.95, 2.4, s));
    const bodies = sm(RISE.from, RISE.to, s) * STACK.height;
    const formed = sm(0, LATE, performance.now() - this.wordSince), more = sm(0, 3, T - FIRST_TIME);
    let count = 0;
    for (let i = 0; i < this.total; i++) {
      const c = traits[i]!, b = sheets[i]!, q = b.q, w = this.word[i];
      let flies = 0;
      let x = 0, y = 0, z = 0, size = c.size, bend = c.bend, packed = 0, shade = 0, inWord = 0, seen = 1;
      const from = 5.96 + c.e * 0.2 + (c.layer / layers) * 0.3, fell = sm(from, from + 0.34, s), e = 1 - (1 - fell) * (1 - fell);
      if (day > 0) {
        // the far side: every sheet in its place
        const cols = 30, line = floor(i / cols), wave = T * 0.7;
        x = ((i % cols) - (cols - 1) / 2 + (line % 2) * 0.5) * 3.5;
        z = DOOR.z - 11 - line * 4.75;
        const lift = max(0, sin(x * 0.11 - z * 0.07 + T * 0.45 + 1.3)) ** 6, roll = sin(x * 0.16 + z * 0.11 + wave);
        y = DOOR.y - 9 + roll * 0.22 + lift * 1.5;
        turn(q, -PI / 2 + lift * 0.5 * cos(c.phase) + roll * 0.03, c.k * 0.05, 0);
        size = 3.05;
        bend = 0.03 + lift * 0.3;
      } else {
        if (e < 1) {
          const along = fract(c.u + T * c.pace), a = -1.9 + c.arm * PI + along * AXIS.turns * TAU, r = max(5, 8 + 15.5 * along ** 0.85 + c.dr + 0.6 * sin(T * 0.19 + c.phase * 2));
          x = AXIS.x + cos(a) * r;
          z = AXIS.z + sin(a) * r;
          y = -7 + along * 43 + c.dy + 0.7 * sin(T * c.beat * 0.6 + c.phase);
          size = c.size * lerp(0.85, 1.2, along) * sm(0, 0.05, along) * (1 - sm(0.95, 1, along));
          turn(q, c.rx + 0.45 * sin(T * c.beat + c.phase) + T * c.tumble, -a - PI / 2 + c.ry + 0.4 * sin(T * c.beat * 0.7 + c.phase), c.rz + 0.3 * sin(T * 0.3 + c.phase) + T * c.tumble * 0.3);
          bend = c.bend * (1 + 0.5 * sin(T * c.beat * 1.3 + c.phase));
          if (w) {
            const start = 0.34 + 0.24 * c.e, end = 1.9 + 0.16 * c.j, go = sm(start, start + 0.46, s) * (1 - sm(end, end + 0.5, s)) * formed;
            if (go > 0) {
              const arc = sin(go * PI) * 2.4;
              inWord = go;
              x = lerp(x, w.x, go) + arc * c.k * 2;
              y = lerp(y, w.y, go) + arc * (c.j - 0.3);
              z = lerp(z, w.z, go);
              blend(q, q, w.q, go);
              size = lerp(size, w.size, go);
              bend = lerp(bend, w.curl, go);
            }
          }
        }
        if (e > 0) {
          const ka = STACK_ANGLE[c.stack]!, top = c.layer === last, X = cos(ka) * RING + c.k * 0.22, Z = sin(ka) * RING + (c.j - 0.5) * 0.22, Y = 0.15 + (c.layer / last) * STACK.height;
          turn(qa, -PI / 2, -ka - PI / 2 + c.k * 0.15, c.j > 0.5 ? PI : 0);
          const arc = sin(e * PI), sweep = arc * 6;
          x = lerp(x, X, e) - sin(ka) * sweep;
          z = lerp(z, Z, e) + cos(ka) * sweep;
          y = lerp(y, Y, e) + arc * 4;
          blend(q, q, qa, e * e * (3 - 2 * e));
          size = lerp(size, STACK.size, e);
          bend = lerp(bend, 0.035 + c.j * 0.05, e);
          packed = top ? 0 : sm(0.8, 1, e);
          // Most of a landed sheet is inside the body of its stack. A processor would still work it out, so only some stay, as loose edges.
          if (this.soft && !top && c.j > 0.3) seen = 1 - sm(0.7, 1, e) * sm(0.2, 1.4, bodies - Y);
          const lag = (c.stack / COUNT) * 0.22, step = this.stepOf[c.stack]!;
          shade = sm(6.72 + lag, 6.95 + lag, s);
          if (step < 0 && s > 9 && this.sinks(c.stack)) {
            y -= sm(9.0, 9.7, s) * (STACK.height + 1);
            seen *= 1 - sm(9.4, 9.56, s);
          }
          if (step >= 0 && s > LEAVES) {
            const go = LEAVES + step * 0.03 + (1 - c.layer / layers) * 0.2, e2 = sm(go, go + 0.46, s);
            seen = max(seen, sm(go, go + 0.06, s));
            if (e2 > 0) {
              const turned = last - c.layer, col = turned % STEP.across, lay = floor(turned / STEP.across), lid = lay === perStep - 1, rise = sin(e2 * PI);
              x = lerp(x, (col - (STEP.across - 1) / 2) * STEP.size + (lid ? 0 : ((lay % 2) - 0.5) * 0.2 + c.k * 0.1), e2);
              z = lerp(z, STEP.z - step * STEP.run + (c.j - 0.5) * 0.08, e2) + rise * 3;
              y = lerp(y, step * STEP.rise + 0.1 + ((lay + 1) / perStep) * STEP.rise, e2) + rise * (7 + c.j * 7);
              turn(qb, -PI / 2, c.k * 0.03, 0);
              turn(qa, -PI / 2 + rise * 1.6, -ka - PI / 2 + c.k * 0.15, c.j > 0.5 ? PI * (1 - e2) : 0);
              blend(q, qa, qb, e2);
              size = lerp(size, STEP.size, e2);
              bend = lerp(bend, 0.01, e2) + rise * 0.25;
              packed *= lid ? 1 - e2 : 1 - 0.5 * e2;
              flies = rise;
            }
          }
        }
      }

      if (seen < 0.01) continue;
      const dx = x - cx, dy = y - cy, dz = z - cz, vz = dx * fwd.x + dy * fwd.y + dz * fwd.z;
      if (vz < 0.8 || vz > 220 || (y < 0 && e === 1)) continue;
      const lim = vz * tan;
      let nx = (dx * right.x + dy * right.y + dz * right.z) / (lim * aspect) + this.sx, ny = (dx * up.x + dy * up.y + dz * up.z) / lim + this.sy;
      if (e < 1 && day === 0 && inWord < 1) {
        let mx = 0, my = 0;
        if (clear > 0 && vz < limit && inWord === 0) {
          const ex = (nx - hx) / hw, ey = (ny - hy) / hh, rr = hypot(ex, ey) || 0.01, push = 1 + ((size * 0.8) / lim) * (abs(ex) / aspect / hw + abs(ey) / hh) / rr - rr;
          if (push > 0) {
            const by = (push / rr) * clear * (1 - e) * (1 - sm(limit - 3, limit, vz));
            mx = ex * by * hw;
            my = ey * by * hh;
          }
        }
        // the pointer is a breath of wind
        const ax = (nx - px) * aspect, ay = ny - py, g = exp(-(ax * ax + ay * ay) * 7) * (1 - e) * (1 - inWord) * (0.25 + this.gust);
        if (g > 0.004) {
          mx += ax * g * 0.5;
          my += ay * g * 0.5;
          bend += g * 0.5;
          qa[0] = q[3] * 0.6;
          qa[1] = q[0] * 0.6;
          qa[2] = -q[1] * 0.6;
          qa[3] = q[2];
          blend(q, q, qa, g * 0.35);
        }
        if (mx || my) {
          const ox = mx * lim * aspect, oy = my * lim;
          x += right.x * ox + up.x * oy;
          y += right.y * ox + up.y * oy;
          z += right.z * ox + up.z * oy;
          nx += mx;
          ny += my;
        }
      }
      const reach = (size * 0.95) / lim;
      if (abs(nx) > 1 + reach / aspect || abs(ny) > 1 + reach) continue;
      let alpha = seen * sm(0.9, inWord > 0 ? 3.2 : 2.6, vz);
      // on their way to the steps, the sheets right over the lens would only be a dark lid
      if (flies > 0) alpha *= lerp(1, min(sm(6, 13, vz), 1 - sm(0.1, 0.5, ny) * (1 - sm(12, 22, vz))), min(1, flies * 2));
      // in the opening nothing from the whirl comes right up to the lens: that place belongs to the few sheets in sweep()
      if (hero > 0 && e === 0) alpha *= lerp(1, sm(7, 11, vz), hero);
      if (i >= OPENING) alpha *= lerp(more, 1, max(e, inWord, day));
      // past the word the camera flies through its pieces, and none of them may fill the lens
      if (w && s > 1.9 && e === 0) alpha *= lerp(1, sm(4, 9, vz), sm(1.9, 2.1, s));
      // While the large pages are read, nothing loose comes between them and the reader, or cuts through them. They stand at a distance of 8.
      if (held > 0) alpha *= lerp(1, sm(10.5, 13, vz), held);
      // leaving the record, the camera backs out through the storm
      if (e < 1 && s > 5.5 && s < 7) alpha *= lerp(1, sm(5, 12, vz), sm(5.66, 5.84, s) * (1 - e));
      if (alpha < 0.01) continue;
      const off = abs(1 - vz / focus), dye = DYE[this.kinds[c.stack]!]!;
      b.x = x;
      b.y = y;
      b.z = z;
      b.size = size;
      b.bend = bend;
      b.bendTo = c.bendTo;
      b.phase = inWord === 1 ? c.phase : c.phase + T * c.beat * 2.4;
      b.design = c.design;
      b.r = lerp(1, dye[0], shade);
      b.g = lerp(1, dye[1], shade);
      b.b = lerp(1, dye[2], shade);
      b.packed = packed;
      b.blur = (vz < focus ? 0.2 * max(0, off - 0.4) : min(0.05, 0.02 * off)) * lerp(1, 0.15, max(e, inWord));
      b.alpha = alpha;
      b.day = day > 0 ? 1 : 0;
      b.light = c.light;
      depth[i] = vz;
      order[count++] = i;
    }
    for (const i of order.subarray(0, count).sort((a, b) => depth[b]! - depth[a]!)) {
      const b = sheets[i]!, z = depth[i]!, w = this.word[i];
      if (w && s > 0.34 && s < 2.6) {
        this.wordBatch.put(b);
        this.wordBatch.putWord(w.x, w.y, w.z, w.size, w.q);
      } else (z < 9.5 ? this.near : z < 26 && b.bend > 0.1 ? this.mid : z > 34 ? this.back : this.far).put(b);
    }
    if (hero > 0) this.sweep(hero);
    for (const b of [this.back, this.far, this.mid, this.near, this.wordBatch]) b.done();
  }

  /** A few large sheets that pass right in front of the lens, up the side that is free of words and out over the top. */
  private sweep(hero: number) {
    const { one: b, right, up, fwd, tan, shapeNow: aspect, time: T } = this, { position: o } = this.cam, n = 6, tall = this.shape === "tall";
    for (let i = n - 1; i >= 0; i--) {
      const v = fract(T / 30 + i / n + 0.06), w = 1 - v, far = 3.6 + ((i * 2.3) % 2.6), lim = far * tan;
      // a curve through the lower right corner, the right edge and the top right
      const x = (w * w * (tall ? 1.6 : 1.3) + 2 * w * v * (tall ? 1.25 : 1.16) + v * v * 0.42 + (1 - hero) * 0.9) * lim * aspect, y = (w * w * -1.9 + 2 * w * v * 0.35 + v * v * 1.75) * lim;
      b.x = o.x + fwd.x * far + right.x * x + up.x * y;
      b.y = o.y + fwd.y * far + right.y * x + up.y * y;
      b.z = o.z + fwd.z * far + right.z * x + up.z * y;
      turn(b.q, 0.35 * sin(v * 5 + i * 2.1), -0.5 + 0.6 * sin(v * 4.2 + i), -0.5 + v * 1.9 + i * 0.9);
      b.size = (1.02 + ((i * 0.37) % 0.3)) * (tall ? 0.72 : 1);
      b.bend = 0.24 + 0.12 * sin(T * 0.7 + i);
      b.bendTo = 0.5 + i;
      b.phase = i * 1.7 + T * 1.1;
      b.design = [4, 9, 6, 2, 13, 11][i]!;
      b.r = b.g = b.b = 1;
      b.packed = b.day = 0;
      b.blur = 0.018 + 0.02 * (i % 2);
      b.alpha = sm(0, 0.35, hero);
      b.light = 0.95;
      this.near.put(b);
    }
  }

  /** The pages of the example. They are placed on the screen, not in the storm, so they are whole in every window. */
  private record(now: number) {
    const { places, aspect, tan, right, up, fwd, cam, side } = this, s = this.at, far = 8, tall = this.shape === "tall", T = this.time;
    const late = sm(0, LATE, now - this.pagesSince);
    const in1 = sm(2.2, 2.66, s), in2 = sm(3.26, 3.72, s), all = sm(4.4, 4.8, s), out = sm(5.76, 6.08, s), age = (now - this.flip) / 1000, kick = age < KICK / 1000 ? exp(-age * 5) * sin(age * 16) * 0.09 : 0;
    // x, y, height, yaw, pitch, roll, distance
    type Pose = readonly [number, number, number, number, number, number, number];
    const rest = (p: Place, yaw: number, roll: number): Pose => [p.x, p.y, p.h, yaw, 0.015, roll, 1];
    const { alone, pair, three } = places, lean = tall ? 0.1 : 0.24;
    const paths: [Pose[], number[], number][] = [
      [[[-2.7, 1.3, 0.8, -2.4, 0.7, 0.9, 3], rest(alone, lean, 0.035), rest(pair[0]!, lean, 0.022), rest(three[0]!, lean * 0.7, 0.02)], [in1, in2, all], 0.5],
      [[[2.8, -0.8, 0.9, -2.2, 0.5, -0.7, 2.6], rest(pair[1]!, -lean, -0.022), rest(three[1]!, 0, -0.012)], [in2, all], 1.1],
      [[[2.6, 0.6, 0.5, -1.8, 0.3, 0.5, 1.8], rest(three[2]!, -lean * 0.7, 0.018)], [all], 2.2],
    ];
    paths.forEach(([poses, ins, phase], i) => {
      const on = ins[0]!, page = this.pages[i]!;
      if (on > 0 && out < 1 && this.pageMaps[i] && !this.bare) {
        const p: number[] = [...poses[0]!];
        ins.forEach((v, k) => p.forEach((from, j) => (p[j] = lerp(from, poses[k + 1]![j]!, v))));
        const d = far * p[6]!, h = d * tan, b = this.one, sway = sin(T * 0.5 + phase) * 0.012, away = out * out;
        const ox = (p[0]! - this.sx) * h * aspect + away * 12 * (i - 1 || 0.2), oy = (p[1]! - this.sy) * h + away * 7, oz = d * (1 + away * 4);
        b.x = cam.position.x + fwd.x * oz + right.x * ox + up.x * oy;
        b.y = cam.position.y + fwd.y * oz + right.y * ox + up.y * oy;
        b.z = cam.position.z + fwd.z * oz + right.z * ox + up.z * oy;
        this.tilt.setFromEuler(this.euler.set(p[4]! - this.py * 0.08 + sway + away * 2, p[3]! + this.px * side * 0.13 + kick + away * 3, p[5]! + sway * 0.6, "YXZ"));
        this.quat.copy(cam.quaternion).multiply(this.tilt).toArray(b.q);
        b.size = (p[2]! * 2 * h) / 1.41421;
        b.bend = 0.07 + 0.25 * (1 - on) + away * 0.4 + abs(kick);
        b.bendTo = phase;
        b.phase = T * 0.5 + phase;
        b.r = b.g = b.b = 1;
        b.packed = b.blur = b.day = 0;
        b.alpha = (1 - sm(0.8, 1, out)) * late;
        b.light = 1;
        page.put(b);
      }
      page.done();
    });

    // One line runs from the answer through the document to the reviewer. Only a supported answer gets further than that.
    const show = this.bare ? 0 : all * (1 - sm(5.66, 5.8, s)) * sm(4.66, 4.88, s), h = far * tan, half = halfWidth(three[0]!.h, aspect), edge = three[2]!.x, { kind, shown } = this.face;
    const bar = (i: number, x0: number, x1: number, colour: string) => {
      const m = this.bars[i]!;
      m.visible = show > 0.01 && x1 > x0;
      if (!m.visible) return;
      m.position.copy(cam.position).addScaledVector(fwd, far).addScaledVector(right, ((x0 + x1) / 2 - this.sx) * h * aspect).addScaledVector(up, (three[0]!.y - this.sy) * h);
      m.position.x *= side;
      m.quaternion.copy(this.lens.quaternion);
      m.scale.set(max(0.001, (x1 - x0) * h * aspect), tall ? 0.16 : 0.24, 1);
      (m.material.uniforms.uColour!.value as Color).set(colour).convertLinearToSRGB();
      m.material.uniforms.uShow!.value = show;
    };
    bar(0, -edge + half * 0.9, -half * 0.9, shown === "none" ? "#5b6a6c" : BAR[kind]);
    bar(1, half * 0.9, edge - half * 0.9, BAR[kind]);
    const from = edge + half * 0.9;
    bar(2, from, kind === "full" ? lerp(from, 1.1, sm(0.1, KICK / 1000, age)) : from, BAR[kind]);
  }

  private place(l: Label, x: number, y: number, z: number, shown: number, where: Label["side"]) {
    const p = this.v.set(x * this.side, y, z).project(this.lens);
    l.shown = p.z < 1 && abs(p.x) < 1.2 && abs(p.y) < 1.2 ? shown : 0;
    l.x = (p.x * 0.5 + 0.5) * this.width;
    l.y = (0.5 - p.y * 0.5) * this.height;
    l.side = where === "centre" || this.side > 0 ? where : where === "left" ? "right" : "left";
  }
  private report(day: number) {
    const { onFrame } = this.options, f = this.frameOut, s = this.at;
    if (!onFrame) return;
    f.progress = s;
    f.day = day;
    const names = this.named() ? sm(7.0, 7.22, s) * (1 - sm(7.74, 7.88, s)) : 0, width = this.nameWidth(), r = RING + 3.6;
    f.topics.forEach((l, i) => {
      const a = TOPIC_ANGLE[i]!, c = cos(a);
      this.place(l, c * r, STACK.height, sin(a) * r, names, c > 0.3 ? "right" : c < -0.3 ? "left" : "centre");
      l.maxWidth = width;
      // in a small window the names have several lines: those above and below the ring grow away from it
      const away = this.shape === "wide" ? 0 : sin(a) ** 3;
      l.above = 0.5 - away / 2;
      l.y += away * 9;
      if (this.shape === "tall") l.x += (l.side === "left" ? -1 : l.side === "right" ? 1 : 0) * 9 * (1 - abs(away));
    });
    const labels = sm(9.7, 9.95, s) * (1 - sm(10.56, 10.74, s));
    f.steps.forEach((l, i) => this.place(l, (STEP.across * STEP.size) / 2 + 0.5, (i + 0.55) * STEP.rise, STEP.z - i * STEP.run + STEP.size * 0.7, labels, "right"));
    onFrame(f);
  }
}

function tiny(colour = "#eeeade") {
  const c = document.createElement("canvas"), x = c.getContext("2d")!;
  c.width = c.height = 4;
  x.fillStyle = colour;
  x.fillRect(0, 0, 4, 4);
  return c;
}
