// Curved-space lens projection and glowing path rendering.
import { lensFor } from './physics.js';
import { rough, saw, see } from './twin.js';

const N = 128;
const K = 112;
const DPSI = Math.PI * 2 / K;
const SIN = Math.sin(DPSI);
const COL = K + 1;
const REACH = 7;
const STRIDE = 16;
const PX = 1 / 540;

const a = [0, 0];
const b = [0, 0];
const ray = { u: 0, v: 0 };
let sweep = 0;
let sx = 0;
let sy = 0;
let sz = 0;
let lensR = NaN;
let lens = null;
let warmed = false;
let leap = false;
const twinDir = [0, 0, 0];

function bend(u) {
  return (u > 0 ? 1.5 * u * u : 0) - u;
}

function rayStep(u, v, h, out) {
  const a1 = bend(u);
  const v2 = v + a1 * h / 2;
  const a2 = bend(u + v * h / 2);
  const v3 = v + a2 * h / 2;
  const a3 = bend(u + v2 * h / 2);
  const v4 = v + a3 * h;
  const a4 = bend(u + v3 * h);
  const w = u + (v + 2 * v2 + 2 * v3 + v4) * h / 6;
  const nextV = v + (a1 + 2 * a2 + 2 * a3 + a4) * h / 6;
  // Reject rays before their candidate state is accepted.
  if (w > 4) return 1;
  if (u < 0 && w > u) return 2;
  out.u = w;
  out.v = nextV;
  return 0;
}

class Orbits {
  constructor() {
    this.u = new Float32Array(N * COL);
    this.s = new Float64Array(N);
    this.R = 0;
    this.used = 0;
    // Reuse the last lower bracket to make nearby lookups cheaper.
    this.near = N >> 1;
  }

  build(R) {
    this.R = R;
    const u0 = 1 / R;
    let edge = Math.sqrt(Math.max(0, 4 / 27 - u0 * u0 + u0 * u0 * u0));
    edge *= R < 1.5 ? -1 : 1;
    for (let i = 0; i < N; i++) {
      const s = edge + .02 * Math.sinh(REACH * (2 * i / (N - 1) - 1));
      this.s[i] = s;
      let u = u0;
      let v = s;
      const base = i * COL;
      this.u[base] = u0;
      for (let j = 0; j < K; j++) {
        const dead = rayStep(u, v, DPSI, ray);
        if (dead) {
          const value = dead === 1 ? 4 : 0;
          for (let col = j + 1; col <= K; col++) this.u[base + col] = value;
          break;
        }
        u = ray.u;
        v = ray.v;
        this.u[base + j + 1] = u;
      }
    }
    return this;
  }

  slope(u, psi) {
    const kf = Math.min(psi / DPSI, K - 1e-4);
    const k = Math.floor(kf);
    const x = (kf - k) * DPSI;
    const y = DPSI - x;
    const A = (y - y * y * y / 6) / SIN;
    const B = (x - x * x * x / 6) / SIN;
    const at = m => {
      const base = m * COL + k;
      return this.u[base] * A + this.u[base + 1] * B;
    };
    let lo = this.near;
    let hi = lo + 1;
    if (at(lo) >= u || at(hi) < u) {
      // The cached pair is useful only while it still brackets this ray.
      lo = 0;
      hi = N - 1;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (at(m) < u) lo = m;
        else hi = m;
      }
      this.near = lo;
    }
    const p = at(lo);
    const q = at(hi);
    // Keep interpolation defined if adjacent stored rays have collapsed.
    const f = q - p > 1e-9 ? (u - p) / (q - p) : .5;
    return this.s[lo] + (this.s[hi] - this.s[lo]) * f;
  }
}

const pool = [new Orbits(), new Orbits(), new Orbits(), new Orbits()];
let clock = 0;
let last = pool[0];

function orbits(R) {
  if (last.R === R) return last;
  let oldest = pool[0];
  for (const o of pool) {
    // Tiny camera changes do not warrant rebuilding a full ray table.
    if (Math.abs(o.R - R) < 1e-5 * R) {
      o.used = ++clock;
      last = o;
      return o;
    }
    if (o.used < oldest.used) oldest = o;
  }
  oldest.used = ++clock;
  oldest.build(R);
  last = oldest;
  return oldest;
}

export function slopeFor(R, r, psi) {
  const u1 = 1 / r;
  const n = Math.max(6, Math.ceil(psi / .09));
  const h = psi / n;
  // The direct limit avoids dividing by a near-zero sine.
  if (psi < 1e-3) return (u1 - Math.cos(psi) / R) / Math.max(1e-6, Math.sin(psi));
  const state = { u: 0, v: 0 };
  const end = s => {
    let u = 1 / R;
    let v = s;
    for (let i = 0; i < n; i++) {
      const dead = rayStep(u, v, h, state);
      if (dead === 1) return 4;
      if (dead === 2) return 0;
      u = state.u;
      v = state.v;
    }
    return u;
  };
  let lo = -40;
  let hi = 40 / Math.min(1, psi);
  for (let i = 0; i < 34; i++) {
    const m = (lo + hi) / 2;
    if (end(m) < u1) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

export function warmLenses() {
  if (!warmed) {
    // Prime the caches before the first frame needs them.
    lensFor(13);
    orbits(12.9);
    warmed = true;
  }
  return true;
}

export function leapt() {
  return leap;
}

export function projectFast(cam, x, y, z, out, image = 0) {
  leap = false;
  const R = cam.R;
  const r = Math.sqrt(x * x + y * y + z * z);
  // Avoid projecting points too close to the lens.
  if (!(r >= 1.01)) return false;
  let nx = cam.E[0] / R;
  let ny = cam.E[1] / R;
  let nz = cam.E[2] / R;
  x /= r;
  y /= r;
  z /= r;
  const c = Math.max(-1, Math.min(1, nx * x + ny * y + nz * z));
  let ex = x - nx * c;
  let ey = y - ny * c;
  let ez = z - nz * c;
  // Explicit square roots keep this hot path fast and consistently rounded.
  let l = Math.sqrt(ex * ex + ey * ey + ez * ez);
  if (l < 1e-5) {
    // At the pole, use screen-right because the point has no defined side.
    ex = cam.S[0];
    ey = cam.S[1];
    ez = cam.S[2];
    l = Math.sqrt(ex * ex + ey * ey + ez * ez);
  }
  // Negating the side selects the image on the opposite side of the lens.
  if (image) l = -l;
  ex /= l;
  ey /= l;
  ez /= l;
  const angle = Math.acos(c);
  const psi = image ? Math.PI * 2 - angle : angle;
  let a;
  let b;
  // Match the aiming lens where its precomputed radii are available.
  if (R >= 6 && R * 4 === Math.round(R * 4)) {
    if (lensR !== R) {
      lens = lensFor(R);
      lensR = R;
    }
    const t = lens.find(r, psi);
    a = -Math.cos(t);
    b = Math.sin(t);
  } else {
    const s = orbits(R).slope(1 / r, psi) * R;
    b = 1 / Math.sqrt(1 + s * s);
    a = -s * b;
  }
  sweep = psi;
  sx = ex;
  sy = ey;
  sz = ez;
  let dx = nx * a + ex * b;
  let dy = ny * a + ey * b;
  let dz = nz * a + ez * b;
  if (cam.twin && image === 0) {
    const twin = cam.twin;
    twinDir[0] = dx; twinDir[1] = dy; twinDir[2] = dz;
    if (twin.rough) rough(cam.E, twin.p, twin.m * twin.a, x * r, y * r, z * r, twinDir);
    else {
      if (!see(cam.E, twin.p, twin.m * twin.a, x * r, y * r, z * r, twinDir, cam)) {
        sweep = 0;
        return false;
      }
      leap = saw.leap;
    }
    dx = twinDir[0];
    dy = twinDir[1];
    dz = twinDir[2];
    sweep = 0;
  }
  const w = dx * cam.F[0] + dy * cam.F[1] + dz * cam.F[2];
  // Keep side/sweep updated even when the point is behind the camera.
  if (!(w >= .08)) return false;
  const k = cam.focal / w;
  out[0] = (dx * cam.S[0] + dy * cam.S[1] + dz * cam.S[2]) * k;
  out[1] = (dx * cam.U[0] + dy * cam.U[1] + dz * cam.U[2]) * k;
  return true;
}

// Keep each primitive's falloff inside the generated quad.
const VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec4 P;
layout(location = 1) in vec4 W;
layout(location = 2) in vec4 C;
layout(location = 3) in vec4 A;
uniform float Aspect;
out vec2 v;
flat out float L;
flat out vec4 fW;
flat out vec4 fC;
flat out vec4 fA;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vec2 d = P.zw - P.xy;
  L = length(d);
  d = L > 1e-6 ? d / L : vec2(1.0, 0.0);
  if (L < 1e-6) L = 1e-6;
  float w = max(W.x, W.y);
  float pad = A.w > 1.5 ? 1.1 * w + .004 : A.w > .5 ? 6.0 * w : max(w * (C.w > 0.0 ? 7.6 : 1.5), .007);
  v = vec2(c.x < 0.0 ? -pad : L + pad, c.y * pad);
  vec2 p = P.xy + d * v.x + vec2(-d.y, d.x) * v.y;
  gl_Position = vec4(p.x / Aspect, p.y, 0.0, 1.0);
  fW = W;
  fC = C;
  fA = A;
}`;

// The feather's inverse transition intentionally uses reversed thresholds.
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 v;
flat in float L;
flat in vec4 fW;
flat in vec4 fC;
flat in vec4 fA;
uniform float T;
out vec4 o;
float smoothCurve(float e0, float e1, float x) {
  float t = clamp((x - e0) / (e1 - e0), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
vec4 erf(vec4 x) {
  vec4 a = abs(x);
  vec4 q = 1.0 + a * (.278393 + a * (.230389 + a * (.000972 + a * .078108)));
  q *= q;
  q *= q;
  return sign(x) * (1.0 - 1.0 / q);
}
void main() {
  float K = fA.w;
  if (K > 1.5) {
    float x = v.x / L;
    float y = v.y / fW.x;
    float px = max(length(vec2(dFdx(v.y), dFdy(v.y))), 1e-5);
    vec3 g = fC.rgb;
    float m = .97;
    float h;
    float s;
    if (K < 2.5) {
      h = min(x / .32, (1.0 - x) / .68);
      s = y > 0.0 ? 1.25 : .5;
    } else {
      y -= fW.w * (x - .35) * (x - .35) * 2.4;
      float a = abs(y);
      h = x < .16 ? .07 : pow(max(0.0, sin(3.1416 * pow(clamp((x - .16) / .84, 0.0, 1.0), .72))), .75);
      h *= 1.0 - .3 * step(.8, fract(7.0 * x + .9 * a + fW.z));
      s = (.45 + .65 * x) * (.82 + .3 * sin((34.0 * x - 13.0 * a) * 1.6));
      g = mix(g, vec3(1.0, .93, .8) * max(g.r, max(g.g, g.b)), smoothCurve(.13 + px / fW.x, .04, a) * .85);
      m = .95;
    }
    float e = (h - abs(y)) * fW.x / px;
    float c = clamp(e + .5, 0.0, 1.0) * min(1.0, 1.4 * fW.x / px) * step(0.0, x) * step(x, 1.0);
    if (c <= 0.0) discard;
    g = g * (s + .7 * exp(-.55 * max(e, 0.0)) * step(K, 2.5)) + vec3(1.0, .95, .85) * fC.w * (.25 + .75 * smoothCurve(0.0, .8, h - abs(y)));
    o = vec4(min(g * fA.x, vec3(60.0)) * c, c * m * min(1.0, 1.5 * fA.x));
    return;
  }
  vec3 col = fC.rgb;
  float M = max(col.r, max(col.g, col.b));
  vec3 hot = mix(col, vec3(M), .28);
  if (K > .5) {
    float d = length(v) / fW.x;
    float e = max(0.0, 1.0 - d * d / 36.0);
    o.rgb = min((hot * exp(-2.2 * d * d) + col * .34 * exp(-1.25 * d) * e * e) * fA.x, vec3(60.0));
    o.a = .75 * exp(-.8 * d * d) * min(1.0, fA.x);
    return;
  }
  float px = length(vec2(dFdx(v.x), dFdy(v.x)));
  float t = clamp(v.x / L, 0.0, 1.0);
  float w = mix(fW.x, fW.y, t);
  float s = .425 * w;
  float c = max(s, .6 * px);
  float h = 2.5 * w;
  vec4 E = .5 * erf(.7071 * vec4(v.x / c, (v.x - L) / c, v.x / h, (v.x - L) / h));
  float core = (E.x - E.y) * exp(-.5 * v.y * v.y / (c * c)) * s / c;
  float halo = fC.w > 0.0 ? (E.z - E.w) * exp(-.5 * v.y * v.y / (h * h)) * fC.w * .13 : 0.0;
  float m = 1.0;
  if (fA.z > 0.0) {
    float f = fract(mix(fW.z, fW.w, v.x / L) - T * fA.z) - .5;
    m = mix(.45 + 4.2 * exp(-52.0 * f * f), 1.5, smoothCurve(.12, .35, abs(fW.w - fW.z) / L * px));
  }
  float al = mix(fA.x, fA.y, t);
  float k = max(2.1 * s, px);
  o.rgb = min((hot * core + col * halo) * m * al, vec3(60.0));
  o.a = .88 * (E.z - E.w) * exp(-.5 * v.y * v.y / (k * k)) * min(1.0, 1.2 * al);
}`;

export class Lines {
  constructor(gl) {
    this.data = new Float32Array(STRIDE * 4096);
    this.n = 0;
    this.cur = null;
    this.T = 0;
    if (gl) this.init(gl);
  }

  init(gl) {
    this.gl = gl;
    this.prog = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(this.prog, shader);
    }
    gl.linkProgram(this.prog);
    if (!gl.getProgramParameter(this.prog, gl.LINK_STATUS) && !gl.isContextLost()) {
      const logs = gl.getAttachedShaders(this.prog).map(shader => gl.getShaderInfoLog(shader)).join('\n');
      throw new Error('lines: ' + logs + gl.getProgramInfoLog(this.prog));
    }
    this.uA = gl.getUniformLocation(this.prog, 'Aspect');
    this.uT = gl.getUniformLocation(this.prog, 'T');
    this.buf = gl.createBuffer();
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.bindVertexArray(null);
  }

  begin(T = performance.now() / 1000) {
    this.n = 0;
    this.cur = null;
    this.T = T;
  }

  view(cam, aspect = cam.aspect) {
    this.close();
    this.cam = cam;
    this.aspect = aspect;
    this.cur = { first: this.n, count: 0, aspect, lines: this };
    return this.cur;
  }

  close() {
    if (this.cur) this.cur.count = this.n - this.cur.first;
  }

  push(ax, ay, bx, by, w0, w1, s0, s1, c, halo, a0, a1, dash, kind) {
    const m = kind > 1 ? 2 * w0 : kind ? 6 * w0 : 7.6 * Math.max(w0, w1);
    const X = this.aspect + m;
    const Y = 1 + m;
    // Keep segments that cross the expanded view; drop only wholly external ones.
    if ((ax > X && bx > X) || (ax < -X && bx < -X) || (ay > Y && by > Y) || (ay < -Y && by < -Y) || !(a0 + a1 > 0)) return;
    const offset = this.n * STRIDE;
    this.n++;
    if (offset + STRIDE > this.data.length) {
      const data = new Float32Array(this.data.length * 2);
      data.set(this.data);
      this.data = data;
    }
    this.data[offset] = ax;
    this.data[offset + 1] = ay;
    this.data[offset + 2] = bx;
    this.data[offset + 3] = by;
    this.data[offset + 4] = w0;
    this.data[offset + 5] = w1;
    this.data[offset + 6] = s0;
    this.data[offset + 7] = s1;
    this.data[offset + 8] = c[0];
    this.data[offset + 9] = c[1];
    this.data[offset + 10] = c[2];
    this.data[offset + 11] = halo;
    this.data[offset + 12] = a0;
    this.data[offset + 13] = a1;
    this.data[offset + 14] = dash;
    this.data[offset + 15] = kind;
  }

  path(pts, rgb, { width = 2, alpha = 1, fade = 0, dash = 0, flow = 2.2, image = 0, halo = 1, near = 0, step: fine = .035 } = {}) {
    const N = pts.length;
    if (N < 2 || !(alpha > 0)) return;
    // Boolean/array dash patterns share a fixed bead spacing.
    const gap = dash === true || (dash && dash.length) ? .7 : (+dash || 0);
    const run = gap ? flow / gap : 0;
    const w = width * PX;
    const tiny = Math.max(.004, .4 * w);
    let on = false;
    let x = 0;
    let y = 0;
    let len = 0;
    let al = 0;
    let wd = 0;
    let qx = 0;
    let qy = 0;
    let qz = 0;
    let qs = 0;
    let hx = 0;
    let hy = 0;
    let hl = 0;
    let ha = 0;
    let hw = 0;
    let held = false;
    const flush = () => {
      if (held) {
        this.push(x, y, hx, hy, wd, hw, len, hl, rgb, halo, al, ha, run, 0);
        held = false;
      }
    };
    const to = (X, Y, Z, k, l) => {
      if (!projectFast(this.cam, X, Y, Z, b, image)) {
        flush();
        on = false;
        return;
      }
      if (leapt() && on) {
        flush();
        on = false;
      }
      let f = 1;
      if (fade > 0) f = 1 - k * k * fade;
      else if (fade < 0) f = (1 + (1 - k) * fade) ** 2;
      const A = alpha * f;
      const d = Math.hypot(b[0] - x, b[1] - y);
      const W = near ? w * (1 + near * (Math.min(7, 7 / Math.max(.3, Math.hypot(X - this.cam.E[0], Y - this.cam.E[1], Z - this.cam.E[2]))) - 1)) : w;
      if (on && qs > 1.5 && sweep > 1.5 && (sx * qx + sy * qy + sz * qz < .2 || d > .5)) {
        // A discontinuous image-side hop must not be joined by a false chord.
        flush();
        on = false;
      }
      qx = sx;
      qy = sy;
      qz = sz;
      qs = sweep;
      if (on && d < tiny) {
        // Hold tiny steps so a final visible stub can still be flushed at a break.
        held = true;
        hx = b[0];
        hy = b[1];
        hl = l;
        ha = A;
        hw = W;
        return;
      }
      if (on) this.push(x, y, b[0], b[1], wd, W, len, l, rgb, halo, al, A, run, 0);
      held = false;
      on = true;
      x = b[0];
      y = b[1];
      len = l;
      al = A;
      wd = W;
    };
    let p = pts[0];
    let was = projectFast(this.cam, p[0], p[1], p[2], a, image);
    let ax = a[0];
    let ay = a[1];
    let l = 0;
    to(p[0], p[1], p[2], 0, 0);
    for (let i = 1; i < N; i++) {
      const q = pts[i];
      const ok = projectFast(this.cam, q[0], q[1], q[2], a, image);
      const step = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      // Fixed extra samples bridge visibility changes when projected spacing is unknown.
      const m = was && ok ? Math.min(12, Math.ceil(Math.hypot(a[0] - ax, a[1] - ay) / fine)) : was || ok ? 8 : 1;
      if (m > 1) {
        const o = pts[Math.max(0, i - 2)];
        const e = pts[Math.min(N - 1, i + 1)];
        // Catmull-Rom smooths the interior while retaining the input endpoints.
        for (let j = 1; j < m; j++) {
          const t = j / m;
          const t2 = t * t;
          const t3 = t2 * t;
          const c0 = (-t3 + 2 * t2 - t) / 2;
          const c1 = (3 * t3 - 5 * t2 + 2) / 2;
          const c2 = (-3 * t3 + 4 * t2 + t) / 2;
          const c3 = (t3 - t2) / 2;
          to(o[0] * c0 + p[0] * c1 + q[0] * c2 + e[0] * c3, o[1] * c0 + p[1] * c1 + q[1] * c2 + e[1] * c3, o[2] * c0 + p[2] * c1 + q[2] * c2 + e[2] * c3, (i - 1 + t) / (N - 1), (l + step * t) / (gap || 1));
        }
      }
      l += step;
      to(q[0], q[1], q[2], i / (N - 1), l / (gap || 1));
      p = q;
      was = ok;
      ax = a[0];
      ay = a[1];
    }
    flush();
  }

  dot(p, rgb, size = 5, alpha = 1, image = 0) {
    if (projectFast(this.cam, p[0], p[1], p[2], a, image)) this.push(a[0], a[1], a[0], a[1], size * PX, size * PX, 0, 0, rgb, 1, alpha, alpha, 0, 1);
  }

  streak(p, q, rgb, width = 2, alpha = 1) {
    this.dash(p[0], p[1], p[2], q[0], q[1], q[2], rgb, width, alpha, .6);
  }

  dash(px, py, pz, x, y, z, rgb, width, alpha, halo) {
    if (!projectFast(this.cam, x, y, z, a)) return;
    const hx = sx;
    const hy = sy;
    const hz = sz;
    const back = sweep > 1.5;
    if (!projectFast(this.cam, px, py, pz, b) || (back && hx * sx + hy * sy + hz * sz < .2)) {
      b[0] = a[0];
      b[1] = a[1];
    }
    const w = width * PX;
    const Dx = a[0] - b[0];
    const Dy = a[1] - b[1];
    const d = Math.hypot(Dx, Dy);
    const min = 1.4 * w;
    // A minimum screen length keeps a head-on dash visible.
    if (d < min) {
      const k = d > 1e-7 ? min / d : 0;
      b[0] = a[0] - (k !== 0 ? Dx * k : min);
      b[1] = a[1] - Dy * k;
    }
    this.push(b[0], b[1], a[0], a[1], .6 * w, w, 0, 0, rgb, halo, .08 * alpha, alpha, 0, 0);
  }

  end() {
    this.close();
    this.cur = null;
    if (this.n === 0) return;
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, this.data, gl.STREAM_DRAW, 0, this.n * STRIDE);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }

  draw(h) {
    if (!h || h.count === 0) return;
    const gl = this.gl;
    gl.useProgram(this.prog);
    gl.uniform1f(this.uA, h.aspect);
    gl.uniform1f(this.uT, this.T % 1000);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    for (let i = 0; i < 4; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 64, (h.first * STRIDE + i * 4) * 4);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    // Add premultiplied light without changing the target alpha.
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, h.count);
    gl.disable(gl.BLEND);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.bindVertexArray(null);
  }
}