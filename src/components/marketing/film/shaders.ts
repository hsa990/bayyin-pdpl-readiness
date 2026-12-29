import { COUNT, DOOR, PAGE, SLAB, SLIT, SLOPE, WALL } from "./world";

const f = (n: number) => (Number.isInteger(n) ? `${n}.0` : String(n));
export const NEAR_CELLS = 64;

/**
 * The hall is not modelled, it is computed: each ray is tested against a floor, two walls and a door.
 * The same function answers "what is behind this glass" and "what does this surface reflect",
 * so reflections and refractions are exact without extra render passes.
 */
const HALL = /* glsl */ `
  precision highp float;
  uniform vec4 uA[${COUNT}]; // z, end of the light bar, slit height, mark
  uniform vec4 uB[${COUNT}]; // slit open, amber on the floor, pointer, how far the line has been read
  uniform int uNear[${NEAR_CELLS}];
  uniform sampler2D uBars;
  uniform float uBar, uDoor, uDir, uPix, uSlope, uTime, uPaper, uRead;
  uniform vec3 uCam;
  uniform vec4 uLamp; // position, strength

  const vec3 INK = vec3(0.0044, 0.0103, 0.0137);
  const vec3 MINT = vec3(0.274, 0.694, 0.515);
  const vec3 SUN = vec3(1.0, 0.86, 0.68);
  const vec3 FILL = vec3(0.004, 0.011, 0.017);
  const vec3 PAPER = vec3(0.92, 0.913, 0.879);
  const vec3 DAY = vec3(1.0, 0.90, 0.74);
  const vec3 AIR = vec3(0.50, 0.80, 0.80);
  const vec3 AMBER = vec3(0.767, 0.366, 0.045);

  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), u = fract(p); u = u * u * (3.0 - 2.0 * u);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y);
  }
  int nearest(float z) {
    return uNear[int(clamp((z - ${f(PAGE.z0)}) / ${f(PAGE.z1 - PAGE.z0)} * ${f(NEAR_CELLS)}, 0.0, ${f(NEAR_CELLS - 1)}))];
  }
  // The slit's opening by height, one row per slab. The sun's slope decides where that height lands.
  float words(float h, int i) { return texture2D(uBars, vec2(h / ${f(16 * SLOPE)}, (float(i) + 0.5) / ${f(COUNT)})).r; }
  // The lamp in the visitor's hand. It reads surfaces and never counts as light through a slab.
  float lamp(vec3 p) { vec3 d = p - uLamp.xyz; return uLamp.w / (1.0 + dot(d, d) * mix(0.45, 0.12, smoothstep(5.0, 30.0, uCam.y))); }
  float beyond(float x, float mark) {
    if (x < ${f(SLAB.x)}) return 1.0;
    if (mark < 0.5) return 1.0;
    if (mark < 1.5) return 0.34 * max(0.0, 1.0 - (x - ${f(SLAB.x)}) / 3.2);
    if (mark > 3.5) return 1.0;
    return 0.0;
  }
  float boxd(vec2 p, vec2 c, vec2 h) { vec2 q = abs(p - c) - h; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }

  // What the door opens on. q runs 0 to 1 across and up the opening.
  vec3 outside(vec2 q) {
    vec3 c = mix(vec3(1.0, 0.74, 0.55), vec3(0.50, 0.68, 0.76), smoothstep(0.10, 0.48, q.y));
    c = mix(c, vec3(0.08, 0.24, 0.42), smoothstep(0.40, 1.05, q.y));
    vec2 k = vec2(q.x * 1.5 - uTime * 0.06, q.y * 6.0);
    float cloud = smoothstep(0.42, 0.78, vnoise(k) * 0.65 + vnoise(k * 2.3 + 5.0) * 0.35);
    c = mix(c, vec3(1.0, 0.92, 0.84), cloud * 0.62 * smoothstep(0.14, 0.40, q.y));
    float dune = 0.12 + 0.05 * vnoise(vec2(q.x * 2.0, 3.0));
    c = mix(vec3(0.42, 0.25, 0.17), c, smoothstep(dune - 0.004, dune + 0.004, q.y));
    return mix(c, PAPER, uPaper);
  }

  vec3 ground(vec3 p, float px, out vec3 glow) {
    float page = boxd(p.xz, vec2(${f((PAGE.x0 + PAGE.x1) / 2)}, ${f((PAGE.z0 + PAGE.z1) / 2)}), vec2(${f((PAGE.x1 - PAGE.x0) / 2)}, ${f((PAGE.z1 - PAGE.z0) / 2)}));
    // The floor becomes a page only when seen from above. At eye level it simply goes on.
    float above = smoothstep(5.0, 30.0, uCam.y);
    float on = mix(1.0, smoothstep(px, -px, page), above);
    float grain = vnoise(p.xz * 1.7) * 0.5 + vnoise(p.xz * 7.0) * 0.5;
    vec3 col = INK * mix(0.42, 0.95 + 0.5 * grain, on);
    col += MINT * 0.018 * above * smoothstep(0.03 + px, 0.0, abs(page));
    col += FILL * uDoor * (0.35 + 0.65 * grain) * on;
    float held = lamp(p);
    col += PAPER * 0.15 * held * (0.5 + 0.8 * grain) * on;
    // Clouds, seen from above as their shadows on the page.
    float shade = above > 0.0 ? above * smoothstep(0.42, 0.72, vnoise(p.xz * 0.11 + vec2(uTime * 0.10, uTime * 0.04))) : 0.0;
    col += FILL * 2.2 * above * on * (1.0 - 0.75 * shade);
    glow = vec3(0.0);
    if (page < 1.5) {
      int i = nearest(p.z);
      vec4 a = uA[i], b = uB[i];
      float dz = abs(p.z - a.x);
      float soft = mix(0.012, 0.055, clamp((p.x + 10.0) / 15.0, 0.0, 1.0)) + px * 0.7;
      float lit = smoothstep(${f(SLIT.w / 2)} + soft, ${f(SLIT.w / 2)} - soft, dz) * words((p.x + 10.0) * uSlope, i) * step(-10.0, p.x);
      float open = b.x * (a.w > 3.5 ? 0.16 : 1.0);
      float through = beyond(p.x, a.w);
      vec3 tint = p.x > ${f(SLAB.x)} ? mix(SUN, MINT * 1.45, 0.72) : SUN;
      // Read line by line: a bright front runs along each one, and beyond() still decides where it ends.
      float e = (p.x - mix(-10.0, 6.0, b.w)) / 1.1;
      float pulse = exp(-e * e) * step(0.001, b.w) * step(b.w, 0.999);
      float bright = uBar * mix(1.0, 0.62 + 1.1 * pulse, uRead) * (1.0 - 0.22 * shade) * (1.0 + 0.5 * held);
      glow += tint * lit * open * through * bright * (1.0 + b.z * 0.8);
      glow += tint * exp(-dz * 3.2) * words((p.x + 10.0) * uSlope, i) * open * through * bright * 0.045;
      // Where the light stops.
      float d = boxd(vec2(p.x, p.z), vec2(${f(SLAB.x + 0.3)}, a.x), vec2(0.36, 0.38));
      float solid = smoothstep(px, -px, d);
      float rim = smoothstep(px, -px, abs(d + 0.05) - 0.05);
      float body = a.w < 2.5 ? solid : max(rim, solid * 0.22);
      glow += AMBER * b.y * (body * (1.35 + b.z) + 0.2 * exp(-max(d, 0.0) * 2.6));
    }
    return col;
  }

  // Walls, door and the open sky. blur widens every edge, for rough reflections.
  vec3 walls(vec3 ro, vec3 rd, float blur, out float dist) {
    dist = 120.0;
    vec3 col = INK * (0.30 + 0.35 * smoothstep(0.5, -0.1, rd.y));
    vec3 glow = vec3(0.0);
    float tw = rd.x < -1e-4 ? (${f(WALL.x)} - ro.x) / rd.x : -1.0;
    float te = rd.z < -1e-4 ? (${f(DOOR.z)} - ro.z) / rd.z : -1.0;
    vec3 w = ro + rd * tw, e = ro + rd * te;
    bool side = tw > 0.0 && w.y < ${f(WALL.h)} && w.y > 0.0 && w.z > ${f(DOOR.z)} && w.z < 14.0;
    bool end = te > 0.0 && e.y < ${f(DOOR.wall)} && e.y > 0.0 && e.x > ${f(WALL.x)} && e.x < 16.0;
    vec2 dc = vec2(${f((DOOR.x0 + DOOR.x1) / 2)}, ${f((DOOR.y0 + DOOR.y1) / 2)}), dh = vec2(${f((DOOR.x1 - DOOR.x0) / 2)}, ${f((DOOR.y1 - DOOR.y0) / 2)});
    if (side) {
      dist = tw;
      float px = tw * uPix / max(-rd.x, 0.06) + blur;
      float stone = vnoise(w.zy * vec2(0.9, 2.2)) * 0.6 + vnoise(w.zy * 6.0) * 0.4;
      // Board-marked concrete, barely there.
      float board = smoothstep(0.02 + px, 0.0, abs(fract(w.y / 1.6) - 0.5) * 1.6 - 0.78);
      col = INK * (0.50 + 0.45 * stone) * (1.0 - 0.25 * board) * mix(1.25, 0.7, w.y / 8.0);
      col += (FILL * uDoor + PAPER * 0.14 * lamp(w)) * (0.35 + 0.65 * stone);
      int i = nearest(w.z);
      vec4 a = uA[i], b = uB[i];
      float dz = w.z - a.x;
      float hole = smoothstep(0.15 + px, 0.15 - px, abs(dz)) * words(w.y, i);
      if (hole > 0.001) {
        // Follow the ray into the thickness of the wall: sky if it gets out, otherwise the lit reveal.
        float edge = rd.z > 0.0 ? 0.15 - dz : -0.15 - dz;
        float into = abs(rd.z) < 1e-4 ? 9.0 : -rd.x * edge / rd.z;
        float sky = smoothstep(${f(WALL.thick - 0.2)}, ${f(WALL.thick)}, into);
        float open = b.x * (a.w > 3.5 ? 0.16 : 1.0);
        float reveal = 0.16 + 0.55 * smoothstep(0.0, ${f(WALL.thick)}, into);
        glow += SUN * hole * open * mix(reveal * 0.6, 1.5, sky) * (0.35 + 0.65 * uBar);
        col *= 1.0 - hole;
      }
      glow += SUN * uBar * b.x * 0.010 * exp(-w.y * 0.7) * exp(-abs(dz) * 1.2);
      // The door lights this wall as well, so the corner does not show as an edge.
      float dd = length(vec3(${f(DOOR.x0 - WALL.x)}, max(${f(DOOR.y0)} - w.y, 0.0), w.z - (${f(DOOR.z)})));
      glow += uDoor * mix(DAY, AIR, 0.6) * 0.030 * exp(-dd * 0.30) * (1.0 - smoothstep(5.0, 8.5, w.y));
    } else if (end) {
      dist = te;
      float stone = vnoise(e.xy * vec2(1.6, 0.8)) * 0.6 + vnoise(e.xy * 5.0) * 0.4;
      col = INK * (0.55 + 0.5 * stone) + (FILL * uDoor + PAPER * 0.14 * lamp(e)) * (0.35 + 0.65 * stone);
      float d = boxd(e.xy, dc, dh);
      float px = te * uPix + blur;
      // Bright daylight wraps onto the stone around the opening.
      glow += uDoor * (DAY * 0.13 * exp(-max(d, 0.0) * 1.25) + mix(DAY, AIR, 0.6) * 0.030 * exp(-max(d, 0.0) * 0.30));
      float in_ = smoothstep(px, -px, d);
      float fall = mix(1.0, 0.86, smoothstep(${f(DOOR.y1)}, ${f(DOOR.y0)}, e.y));
      // The end wall has no visible top or far corner: it is lost in the dark before it stops.
      float seen = smoothstep(15.6, 11.5, e.y) * mix(1.0, smoothstep(-9.8, -5.5, e.x), smoothstep(5.0, 8.5, e.y));
      glow *= seen;
      col = mix(INK * 0.62, col, seen);
      if (in_ > 0.001) glow = mix(glow, outside((e.xy - dc) / (2.0 * dh) + 0.5) * uDoor * fall * 1.06, in_);
      col *= 1.0 - in_;
    }
    if (te > 0.0) {
      // Air in front of the door carries some of its light, more of it the further we look.
      float d = max(boxd(e.xy, dc, dh), 0.0);
      float path = min(dist, te) / max(te, 1.0);
      glow += mix(DAY, AIR, clamp(d * 0.16, 0.25, 1.0)) * uDoor * 0.024 * exp(-d * 0.17) * path * path;
    }
    float fog = 1.0 - exp(-0.020 * min(dist, 60.0) * length(rd.xz));
    return mix(col, INK * 0.62, fog) + glow * exp(-0.0035 * min(dist, 60.0));
  }

  vec3 hall(vec3 ro, vec3 rd, float blur, out float dist) {
    vec3 col = walls(ro, rd, blur, dist);
    float tf = rd.y < -1e-4 ? -ro.y / rd.y : -1.0;
    if (tf > 0.0 && tf < dist && ro.x + rd.x * tf > ${f(WALL.x - 0.01)}) {
      vec3 p = ro + rd * tf;
      dist = tf;
      vec3 glow;
      col = ground(p, tf * uPix / max(-rd.y, 0.05) * 0.8 + blur * 0.4, glow);
      float fog = 1.0 - exp(-0.020 * tf * length(rd.xz));
      col = mix(col, INK * 0.62, fog) + glow * exp(-0.004 * tf * length(rd.xz));
    }
    return col;
  }
  float fresnelFloor(float ny) { return 0.05 + 0.75 * pow(1.0 - clamp(ny, 0.0, 1.0), 4.0); }

  // Identity up to 0.75, then a soft shoulder. Brand colours stay exact, highlights never clip.
  vec3 shoulder(vec3 c) { return mix(c, 0.75 + 0.25 * (1.0 - exp(-(c - 0.75) / 0.25)), step(0.75, c)); }
  uniform float uDirect;
  vec4 finish(vec3 c, float a) { return vec4(uDirect > 0.5 ? shoulder(c) : c, a); }
`;

export const hallVertex = /* glsl */ `
  uniform mat4 uInv;
  varying vec3 vRay;
  void main() {
    vec4 far = uInv * vec4(position.xy, 1.0, 1.0);
    vRay = far.xyz / far.w - cameraPosition;
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }
`;
export const hallFragment = /* glsl */ `
  ${HALL}
  varying vec3 vRay;
  void main() {
    vec3 rd = normalize(vRay * vec3(uDir, 1.0, 1.0));
    float dist;
    vec3 col = hall(uCam, rd, 0.0, dist);
    vec3 p = uCam + rd * dist;
    if (p.y < 0.01 && rd.y < 0.0) {
      // Polished stone: not quite flat, so reflections stretch and waver a little.
      vec2 flow = uTime * vec2(0.05, 0.03);
      vec2 n = vec2(vnoise(p.xz * vec2(5.0, 1.1) + flow * 4.0) + 0.5 * vnoise(p.xz * vec2(17.0, 3.0) - flow * 6.0), vnoise(p.xz * 1.6 + 17.0 + flow * 3.0)) - 0.5;
      vec3 r = reflect(rd, normalize(vec3(n.x * 0.010, 1.0, n.y * 0.018)));
      float d2;
      vec3 mirror = walls(vec3(p.x, 0.002, p.z), r, 0.22, d2);
      col += mirror * fresnelFloor(-rd.y) * 0.9;
    }
    gl_FragColor = finish(col, 1.0);
    #include <colorspace_fragment>
  }
`;

export const slabVertex = /* glsl */ `
  attribute vec4 aSlab; // index, amber fill, amber edge, leaf
  attribute vec4 aLight; // home (standing in its own light), pointer, etching, brightness
  varying vec3 vP, vN, vLocal, vLocalN;
  varying vec4 vSlab, vLight;
  uniform float uDir;
  void main() {
    vLocal = position; vLocalN = normal; vSlab = aSlab; vLight = aLight;
    vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vP = w.xyz * vec3(uDir, 1.0, 1.0);
    vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal) * vec3(uDir, 1.0, 1.0);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
export const slabFragment = /* glsl */ `
  ${HALL}
  uniform sampler2D uText;
  uniform float uMirror;
  varying vec3 vP, vN, vLocal, vLocalN;
  varying vec4 vSlab, vLight;
  void main() {
    vec3 p = vP, cam = uCam, n = normalize(vN);
    if (uMirror > 0.5) { p.y = -p.y; cam.y = -cam.y; n.y = -n.y; }
    vec3 rd = normalize(p - cam);
    if (dot(n, rd) > 0.0) n = -n;
    int i = int(vSlab.x + 0.5);
    vec4 a = uA[i];
    float cosv = clamp(-dot(n, rd), 0.0, 1.0);
    float fres = 0.045 + 0.955 * pow(1.0 - cosv, 5.0);
    float px = length(p - cam) * uPix;
    bool face = abs(vLocalN.x) > 0.5;
    if (vSlab.w > 0.5) {
      // Evidence: a sheet of paper, lit through from behind.
      vec2 q = vec2(vLocal.z / 0.58, vLocal.y / 0.82) * vec2(vLocalN.x > 0.0 ? -1.0 : 1.0, 1.0);
      q.x *= uDir;
      float row = fract((0.36 - q.y) * 13.0);
      float line = floor((0.36 - q.y) * 13.0);
      float wide = line < 0.5 ? 0.05 : 0.30 + 0.12 * h21(vec2(line, float(i)));
      float text = step(-0.36, q.x) * step(q.x, wide) * step(0.0, line) * step(line, 8.5) * smoothstep(0.62, 0.5, abs(row - 0.5) + 0.32) * step(0.5, abs(line - 1.0));
      vec3 sheet = PAPER * (0.34 + 0.16 * q.y + 0.10 * uBar) * (1.0 - 0.55 * text);
      float f0 = 1.0 - exp(-0.017 * length((p - cam).xz));
      gl_FragColor = finish(mix(sheet, INK, f0 * 0.6), 1.0);
      #include <colorspace_fragment>
      return;
    }

    // Look through the glass, bent a little, and at what it mirrors.
    float dist;
    float ripple = (vnoise(vLocal.yz * vec2(1.3, 5.0) + vSlab.x * 7.0) - 0.5) * 0.05;
    vec3 bend = refract(rd, normalize(n + vec3(0.0, ripple, ripple * 0.6)), face ? 0.90 : 0.72);
    vec3 behind = hall(p + bend * 0.02, bend, 0.03, dist);
    vec3 mirror = hall(p + n * 0.02, reflect(rd, n), 0.02, dist);
    float absorb = face ? 1.0 - 0.35 * (1.0 - cosv) : 0.75;
    vec3 col = behind * mix(MINT * 1.5, vec3(1.0), 0.55) * 0.95 * absorb;
    col += INK * 1.1 + MINT * 0.010;
    col = mix(col, mirror, fres);

    // Thick glass collects light at its edges.
    // Samples at a slab's silhouette can fall outside it, so the distance is kept positive.
    vec2 q = vec2(abs(vLocal.z) - ${f(SLAB.d / 2)}, abs(vLocal.y) - ${f(SLAB.h / 2)});
    float border = max(0.0, -max(q.x, q.y));
    float side = clamp(${f(SLAB.t / 2)} - abs(vLocal.x), 0.0, ${f(SLAB.t / 2)});
    float line = face ? smoothstep(0.016 + px, 0.004, border) : 0.16 + 0.95 * smoothstep(0.014 + px, 0.002, side) + 0.22 * smoothstep(0.55, 0.9, vnoise(vec2(vLocal.y * 0.8 + vSlab.x * 3.0, vSlab.x)));
    float inner = face ? exp(-border * 16.0) * 0.16 : 0.0;
    float amber = clamp(max(vSlab.y, vSlab.z), 0.0, 1.0);
    float glint = 0.5 + 0.5 * vnoise(vec2(vLocal.y * 1.4 + vSlab.x, vSlab.x * 3.1));
    vec3 rimCol = mix(MINT * (0.42 + 0.35 * uDoor), AMBER * 1.5, amber);
    float vert = 0.55 + 0.45 * smoothstep(-2.1, 2.1, vLocal.y);
    float held = lamp(p);
    col += rimCol * (line * (0.55 + 0.6 * glint) + inner) * vert * vLight.w * (1.0 + vLight.y * 1.2 + held * 1.8) * (face ? 1.0 : 0.8);
    if (face) col += PAPER * 0.06 * held;

    if (face) {
      // Sunlight on the glass, broken by the lintels. It leaves the other side only if the record holds.
      float home = vLight.x;
      float strip = smoothstep(${f(SLIT.w / 2)} + 0.02 + px, ${f(SLIT.w / 2)} - 0.02, abs(vLocal.z));
      float y = p.y;
      float hit = strip * words(y + ${f(SLAB.x - WALL.x)} * uSlope, i) * home * uB[i].x * uBar * (a.w > 3.5 ? 0.16 : 1.0);
      bool sunSide = vLocalN.x * uDir < 0.0;
      float leaves = a.w < 0.5 ? 1.0 : a.w < 1.5 ? 0.30 : 0.0;
      col += mix(SUN, MINT * 1.4, sunSide ? 0.12 : 0.72) * hit * (sunSide ? 0.85 : leaves);

      // The question itself, etched. Always reads the right way round from either side.
      if (vSlab.w < 0.5) {
        vec3 right = vec3(0.0, 0.0, vLocalN.x > 0.0 ? -1.0 : 1.0);
        vec2 uv = vec2(vLocal.z * right.z / ${f(SLAB.d)} + 0.5, vLocal.y / ${f(SLAB.h)} + 0.5);
        vec2 cell = vec2(i % 10, 1 - i / 10);
        float ink = texture2D(uText, (cell + uv) / vec2(10.0, 2.0)).r;
        col += mix(MINT * 1.1 + 0.15, AMBER * 1.6, amber) * ink * vLight.z * (0.20 + 0.35 * vLight.y + 0.4 * hit + 0.6 * held);
      }
      float body = 0.55 + 0.45 * exp(-border * 5.0);
      col += AMBER * (vSlab.y * 0.85 + vSlab.z * 0.10) * body;
    } else col += AMBER * vSlab.y * (0.25 + 0.9 * smoothstep(0.02, -0.06, vLocal.x * uDir * sign(vP.y + 1.0)));
    col += MINT * vLight.y * 0.05;
    float fog = 1.0 - exp(-0.017 * length((p - cam).xz));
    col = mix(col, INK * 0.62, fog * (1.0 - 0.6 * amber));
    if (uMirror > 0.5) {
      float k = fresnelFloor(abs(rd.y));
      gl_FragColor = finish(col * (k * 0.9 + 0.05) + INK * 0.8, 0.82 * smoothstep(4.4, 0.0, p.y));
    } else gl_FragColor = finish(col, 1.0);
    #include <colorspace_fragment>
  }
`;

export const beamVertex = /* glsl */ `
  attribute float aIndex;
  varying vec3 vP;
  varying float vIndex;
  uniform float uDir;
  void main() {
    vec4 w = instanceMatrix * vec4(position, 1.0);
    vP = w.xyz * vec3(uDir, 1.0, 1.0);
    vIndex = aIndex;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
/** Lit air. Each beam is one sheet; its brightness is how far the eye looks through the light. */
export const beamFragment = /* glsl */ `
  ${HALL}
  uniform float uAir;
  varying vec3 vP;
  varying float vIndex;
  void main() {
    int i = int(vIndex + 0.5);
    float h = vP.y + (vP.x + 10.0) * uSlope;
    if (h > 7.0) discard;
    vec3 rd = normalize(vP - uCam);
    float path = min(${f(SLIT.w)} / max(abs(rd.z), 0.02), 3.2);
    float dust = 0.55 + 0.9 * vnoise(vP.xy * 1.6 + vec2(uTime * 0.12, uTime * -0.05) + vIndex * 9.0) * vnoise(vP.xy * 5.0 - uTime * 0.1);
    float lit = words(h, i) * uB[i].x * beyond(vP.x, uA[i].w) * (uA[i].w > 3.5 ? 0.16 : 1.0);
    float near = smoothstep(0.4, 3.0, length(vP - uCam));
    vec3 tint = vP.x > ${f(SLAB.x)} ? mix(SUN, MINT * 1.4, 0.72) : SUN;
    vec3 c = tint * lit * path * uAir * dust * near * (1.0 + uB[i].z);
    if (uDirect > 0.5) {
      // Without the grading pass these sheets add up after encoding, so each one has to stay faint.
      gl_FragColor = vec4(min(c * 1.5, vec3(0.12)), 1.0);
      return;
    }
    gl_FragColor = finish(c, 1.0);
    #include <colorspace_fragment>
  }
`;

export const quadVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
export const downFragment = /* glsl */ `
  uniform sampler2D tex; uniform vec2 texel; uniform float cut;
  varying vec2 vUv;
  vec3 take(vec2 o) { vec3 c = texture2D(tex, vUv + o * texel).rgb; float l = max(c.r, max(c.g, c.b)); return c * smoothstep(cut, cut + 0.5, l + (cut < 0.01 ? 1.0 : 0.0)); }
  void main() {
    vec3 c = take(vec2(0.0)) * 0.25;
    c += (take(vec2(1, 1)) + take(vec2(-1, 1)) + take(vec2(1, -1)) + take(vec2(-1, -1))) * 0.125;
    c += (take(vec2(2, 0)) + take(vec2(-2, 0)) + take(vec2(0, 2)) + take(vec2(0, -2))) * 0.0625;
    gl_FragColor = vec4(c, 1.0);
  }
`;
export const blurFragment = /* glsl */ `
  uniform sampler2D tex; uniform vec2 texel;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tex, vUv).rgb * 0.227;
    c += (texture2D(tex, vUv + texel * 1.385).rgb + texture2D(tex, vUv - texel * 1.385).rgb) * 0.316;
    c += (texture2D(tex, vUv + texel * 3.231).rgb + texture2D(tex, vUv - texel * 3.231).rgb) * 0.0703;
    gl_FragColor = vec4(c, 1.0);
  }
`;
export const gradeFragment = /* glsl */ `
  uniform sampler2D tex, b0, b1, b2; uniform float bloom, vignette;
  varying vec2 vUv;
  vec3 shoulder(vec3 c) { return mix(c, 0.75 + 0.25 * (1.0 - exp(-(c - 0.75) / 0.25)), step(0.75, c)); }
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  void main() {
    vec3 c = texture2D(tex, vUv).rgb;
    c += (texture2D(b0, vUv).rgb * 0.5 + texture2D(b1, vUv).rgb * 0.7 + texture2D(b2, vUv).rgb * 0.9) * bloom;
    vec2 v = vUv - 0.5;
    c *= 1.0 - vignette * smoothstep(0.25, 0.85, length(v));
    c = shoulder(c);
    // A still film grain. It hides banding in the dark and never moves on its own.
    c += (h21(gl_FragCoord.xy * 0.719) - 0.5) * (0.0016 + 0.012 * sqrt(max(c.g, 0.0)) * 0.6);
    gl_FragColor = vec4(max(c, 0.0), 1.0);
  }
`;
