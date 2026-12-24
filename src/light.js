// Draw curved-space light paths, shot trails, and the closing ride.
import { leapt, projectFast } from './lines.js';
import { nrm, cross, dot, mul, sub, clamp } from './physics.js';

// 1. Constants, colours, small helpers
const PX = 1 / 540;
const CAP = 6000;
const GAP = .01;
const JOIN = 3.7;
const SPEED = 16;
const RUNS = 64;
const F = 5;

const GOLD = {
  low: [1.6, .84, .16],
  mid: [2.7, 1.62, .46],
  hot: [4.3, 3.3, 1.8],
  tip: [3.6, 3, 2.1],
};
const COBALT = {
  low: [.1, .32, 1.9],
  mid: [.55, 1.15, 3.3],
  hot: [2.9, 3.5, 4.9],
  tip: [2.4, 2.9, 3.9],
};
const RUBY = {
  low: [.9, 0, .015],
  mid: [1.3, .006, .02],
  hot: [1.7, .015, .03],
  tip: [3.4, .5, .3],
};
const DARK = [0, 0, 0];
const BONE = [1.7, 1.75, 1.9];
const ink = [0, 0, 0];

function s01(a, b, x) {
  // Keep this form even when a > b; that intentionally makes the fade fall.
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function mix(a, b, k) {
  return a + (b - a) * k;
}

function of(owner) {
  return owner === 'boss' ? RUBY : owner === 1 ? COBALT : GOLD;
}

function warm(P, h) {
  const a = h < .5 ? P.low : P.mid;
  const b = h < .5 ? P.mid : P.hot;
  const k = h < .5 ? 2 * h : 2 * h - 1;
  for (let i = 0; i < 3; i++) ink[i] = mix(a[i], b[i], k);
  return ink;
}

// 2. The pipeline
const raw = new Float32Array(CAP * F);
const out = new Float32Array(CAP * F);
const runs = new Int32Array(RUNS * 2);
let n = 0;
let first = 0;
let nr = 0;
let total = 0;
const side = [0, 0, 0];
let back = false;
let pen = false;
// projectFast writes screen coordinates into these reusable indexed points.
const A = [0, 0];
const B = [0, 0];

function reset() {
  n = 0;
  first = 0;
  nr = 0;
  total = 0;
}

function cut() {
  if (n - first > 1 && nr < RUNS) {
    runs[nr * 2] = first;
    runs[nr * 2 + 1] = n;
    nr++;
  } else {
    // Drop single-sample runs and overflow runs; neither can be recorded safely.
    n = first;
  }
  first = n;
}

function put(x, y, s, w, r) {
  // Keep the fixed scratch buffers bounded even if a path is unusually long.
  if (n >= CAP) return;
  const i = n * F;
  raw[i] = x;
  raw[i + 1] = y;
  raw[i + 2] = s;
  raw[i + 3] = w;
  raw[i + 4] = r;
  n++;
}

function length3(x, y, z) {
  return Math.hypot(x, y, z);
}

function dab(cam, x, y, z, s, close) {
  if (!projectFast(cam, x, y, z, A)) {
    if (pen) cut();
    pen = false;
    return;
  }

  const r = length3(x, y, z);
  const c = (x * cam.E[0] + y * cam.E[1] + z * cam.E[2]) / cam.R;
  let ex = x - cam.E[0] * (c / cam.R);
  let ey = y - cam.E[1] * (c / cam.R);
  let ez = z - cam.E[2] * (c / cam.R);
  let l = length3(ex, ey, ez);
  if (l === 0) l = 1;
  const far = c < .07 * r;
  const leap = leapt();

  if (pen) {
    const i = (n - 1) * F;
    const d = Math.hypot(A[0] - raw[i], A[1] - raw[i + 1]);
    // Split when the path crosses the far side of the lens or jumps on screen.
    if (leap || (!cam.twin && far && back && (ex * side[0] + ey * side[1] + ez * side[2]) / l < .2) || d > .5) cut();
  }

  side[0] = ex / l;
  side[1] = ey / l;
  side[2] = ez / l;
  back = far;
  pen = true;
  const W = close !== 0 ? clamp(close / Math.max(.3, length3(x - cam.E[0], y - cam.E[1], z - cam.E[2])), 1, 9) : 1;
  put(A[0], A[1], s, W, r);
}

function lay(cam, P, tip, { from = 0, fine = .03, close = 0 } = {}) {
  const m = P.length + (tip ? 1 : 0);
  const at = i => i < 0 ? P[0] : i < P.length ? P[i] : tip || P[P.length - 1];
  let s = 0;
  pen = false;
  first = n;
  let p = at(0);
  let was = projectFast(cam, p[0], p[1], p[2], A);
  let ax = A[0];
  let ay = A[1];
  if (from <= 0) dab(cam, p[0], p[1], p[2], 0, close);

  for (let i = 1; i < m; i++) {
    const q = at(i);
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const dz = q[2] - p[2];
    const d = length3(dx, dy, dz);
    const ok = projectFast(cam, q[0], q[1], q[2], A);
    const X = A[0];
    const Y = A[1];

    if (s + d >= from && d > 1e-6) {
      // Use fewer subdivisions when either endpoint is hidden by the lens.
      const k = was && ok ? clamp(Math.ceil(Math.hypot(X - ax, Y - ay) / fine), 1, 14) : was || ok ? 8 : 1;
      const o = at(i - 2);
      const e = at(i + 1);
      for (let j = 1; j <= k; j++) {
        const t = j / k;
        if (s + d * t < from) continue;
        if (j === k) {
          // Retain the true path vertex as the exact end of each segment.
          dab(cam, q[0], q[1], q[2], s + d, close);
          break;
        }
        const t2 = t * t;
        const t3 = t2 * t;
        const c0 = (-t3 + 2 * t2 - t) / 2;
        const c1 = (3 * t3 - 5 * t2 + 2) / 2;
        const c2 = (-3 * t3 + 4 * t2 + t) / 2;
        const c3 = (t3 - t2) / 2;
        const x = o[0] * c0 + p[0] * c1 + q[0] * c2 + e[0] * c3;
        const y = o[1] * c0 + p[1] * c1 + q[1] * c2 + e[1] * c3;
        const z = o[2] * c0 + p[2] * c1 + q[2] * c2 + e[2] * c3;
        dab(cam, x, y, z, s + d * t, close);
      }
    }
    s += d;
    p = q;
    was = ok;
    ax = X;
    ay = Y;
  }
  cut();
  total = s;
  return s;
}

function copySample(src, si, dst, di) {
  const a = si * F;
  const b = di * F;
  for (let f = 0; f < F; f++) dst[b + f] = src[a + f];
}

function pour(soft = .1) {
  // Resample each run before easing corners so lens breaks stay disconnected.
  const half = Math.round(soft / GAP);
  let o = 0;
  for (let r = 0; r < nr; r++) {
    const a = runs[r * 2];
    const b = runs[r * 2 + 1];
    const start = o;
    // Keep each run's exact endpoints while spacing its interior samples.
    if (o < CAP) copySample(raw, a, out, o++);
    let left = GAP;
    for (let i = a + 1; i < b; i++) {
      const pi = (i - 1) * F;
      const qi = i * F;
      const l = Math.hypot(raw[qi] - raw[pi], raw[qi + 1] - raw[pi + 1]);
      let u = left;
      while (u <= l && o < CAP) {
        const t = u / l;
        const oi = o * F;
        for (let f = 0; f < F; f++) out[oi + f] = mix(raw[pi + f], raw[qi + f], t);
        o++;
        u += GAP;
      }
      left = u - l;
    }
    if (o < CAP) copySample(raw, b - 1, out, o++);
    runs[r * 2] = start;
    runs[r * 2 + 1] = o;
  }

  for (let r = 0; r < nr; r++) {
    const a = runs[r * 2];
    const b = runs[r * 2 + 1];
    for (let i = a; i < b; i++) {
      const h = Math.min(half, i - a, b - 1 - i);
      const ii = i * F;
      if (h < 1) {
        copySample(out, i, raw, i);
        continue;
      }
      let sx = 0;
      let sy = 0;
      let sw = 0;
      for (let j = -h; j <= h; j++) {
        const w = (1 - (j / (h + 1)) ** 2) ** 2;
        const q = (i + j) * F;
        sx += out[q] * w;
        sy += out[q + 1] * w;
        sw += w;
      }
      raw[ii] = sx / sw;
      raw[ii + 1] = sy / sw;
      raw[ii + 2] = out[ii + 2];
      raw[ii + 3] = out[ii + 3];
      raw[ii + 4] = out[ii + 4];
    }
  }
  n = o;
}

// Remove short runs while keeping the final run.
function tidy() {
  let kept = 0;
  for (let r = 0; r < nr; r++) {
    const a = runs[r * 2], b = runs[r * 2 + 1];
    if (r < nr - 1 && b - a < 14) continue;
    runs[kept * 2] = a;
    runs[kept * 2 + 1] = b;
    kept++;
  }
  nr = kept;
}

// Fade both sides of each break in a trail.
function torn(i) {
  const q = i / F;
  for (let r = 0; r < nr; r++) {
    const a = runs[r * 2], b = runs[r * 2 + 1];
    if (q < a || q >= b) continue;
    const start = r === 0 && q === a, tip = r === nr - 1 && q === b - 1;
    const far = r === 0 || tip ? 1 : s01(0, 24, q - a) * s01(14, 55, b - a);
    const near = r === nr - 1 || start ? 1 : s01(0, 24, b - q);
    return far * near;
  }
  return 1;
}

function strokes(fn, longest = 6) {
  for (let r = 0; r < nr; r++) {
    const a = runs[r * 2];
    const b = runs[r * 2 + 1];
    let i = a;
    while (i < b - 1) {
      let j = i + 1;
      // Judge every later segment against this stroke's first direction.
      const dx = raw[j * F] - raw[i * F];
      const dy = raw[j * F + 1] - raw[i * F + 1];
      const l = Math.hypot(dx, dy) || 1;
      while (j < b - 1 && j - i < longest) {
        const ex = raw[(j + 1) * F] - raw[j * F];
        const ey = raw[(j + 1) * F + 1] - raw[j * F + 1];
        if (Math.abs(dx * ey - dy * ex) / l / (Math.hypot(ex, ey) || 1) > .05) break;
        j++;
      }
      fn(i * F, j * F);
      i = j;
    }
  }
}

function seg(L, i, j, w0, w1, c, halo, a0, a1) {
  L.push(raw[i], raw[i + 1], raw[j], raw[j + 1], w0 * PX * raw[i + 3], w1 * PX * raw[j + 3], 0, 0, c, halo, a0, a1, 0, 0);
}

function spot(L, x, y, size, c, a) {
  L.push(x, y, x, y, size * PX, size * PX, 0, 0, c, 1, a, a, 0, 1);
}

// Draw the gilt links between the six beads of a rosary, bent by the hole.
export function drawChain(L, ring, g, alpha = 1) {
  const gone = ring.gone == null ? 0 : clamp((g.t - ring.gone) / 1.2, 0, 1);
  const al = alpha * s01(0, .7, g.t - ring.born) * (1 - gone) ** 2;
  if (al < .01) return;
  const P = ring.pts(g.t), full = ring.left < 1, hot = full ? 1 + 2.5 * (1 - gone) : 1;
  const alive = [false, false, false, false, false, false];
  for (const q of g.things) if (q.type === 'bead' && q.ring === ring.id && q.flash === 0) alive[q.k] = true;
  const GILT = [1.15 * hot, .66 * hot, .2 * hot], SHINE = [2.2 * hot, 1.55 * hot, .75 * hot];
  const a0 = [0, 0], b0 = [0, 0], first = [0, 0, 0], last = [0, 0, 0];
  // Scale a chord point to the bowed length of its link.
  const place = (a, b, ra, rb, t, offset, out) => {
    const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t;
    const r = Math.hypot(x, y, z), target = ra + (rb - ra) * t + .22 * Math.sin(Math.PI * t) + gone * (.6 + .5 * Math.sin(offset));
    const k = target / r;
    out[0] = x * k; out[1] = y * k; out[2] = z * k;
  };
  for (let k = 0; k < 6; k++) {
    const a = P[k], b = P[(k + 1) % 6], ra = Math.hypot(a[0], a[1], a[2]), rb = Math.hypot(b[0], b[1], b[2]);
    for (let n = 0; n < 9; n++) {
      const strength = full || alive[k] && alive[(k + 1) % 6] ? 1 : alive[k] || alive[(k + 1) % 6] ? .55 : .3;
      const A = al * strength, mid = .13 + .74 * (n + .5) / 9, half = .74 / 9 * .62;
      place(a, b, ra, rb, mid - half, 3 * n + k, first);
      place(a, b, ra, rb, mid + half, 3 * n + k, last);
      if (!projectFast(L.cam, first[0], first[1], first[2], a0) || !projectFast(L.cam, last[0], last[1], last[2], b0)) continue;
      const dx = b0[0] - a0[0], dy = b0[1] - a0[1], d = Math.hypot(dx, dy);
      if (d > .35 || d < 1e-4) continue;
      const size = L.cam.focal / Math.max(3, Math.hypot(first[0] - L.cam.E[0], first[1] - L.cam.E[1], first[2] - L.cam.E[2]));
      const wide = .095 * size, w = Math.max(.7 * PX, .021 * size), ux = dx / d, uy = dy / d;
      if (n % 2) {
        L.push(a0[0], a0[1], b0[0], b0[1], 2.6 * w, 2.6 * w, 0, 0, DARK, 0, .75 * A, .75 * A, 0, 0);
        L.push(a0[0], a0[1], b0[0], b0[1], 1.35 * w, 1.35 * w, 0, 0, GILT, .15, A, A, 0, 0);
        L.push(a0[0] + .25 * dx, a0[1] + .25 * dy, a0[0] + .6 * dx, a0[1] + .6 * dy, .55 * w, .55 * w, 0, 0, SHINE, .1, A, A, 0, 0);
      } else {
        const mx = (a0[0] + b0[0]) / 2, my = (a0[1] + b0[1]) / 2, R = d / 2 + w;
        for (let i = 0; i < 10; i++) {
          const x = i / 10 * Math.PI * 2, y = (i + 1) / 10 * Math.PI * 2;
          const x0 = mx + ux * R * Math.cos(x) - uy * wide * Math.sin(x), y0 = my + uy * R * Math.cos(x) + ux * wide * Math.sin(x);
          const x1 = mx + ux * R * Math.cos(y) - uy * wide * Math.sin(y), y1 = my + uy * R * Math.cos(y) + ux * wide * Math.sin(y);
          L.push(x0, y0, x1, y1, 2.1 * w, 2.1 * w, 0, 0, DARK, 0, .7 * A, .7 * A, 0, 0);
        }
        for (let i = 0; i < 10; i++) {
          const x = i / 10 * Math.PI * 2, y = (i + 1) / 10 * Math.PI * 2;
          const x0 = mx + ux * R * Math.cos(x) - uy * wide * Math.sin(x), y0 = my + uy * R * Math.cos(x) + ux * wide * Math.sin(x);
          const x1 = mx + ux * R * Math.cos(y) - uy * wide * Math.sin(y), y1 = my + uy * R * Math.cos(y) + ux * wide * Math.sin(y);
          L.push(x0, y0, x1, y1, w, w, 0, 0, y0 - my > .35 * wide ? SHINE : GILT, .15, A, A, 0, 0);
        }
      }
    }
  }
}

// 3. The first stretch of your own shot
function hole(cam) {
  const z = Math.max(.1, -dot(cam.E, cam.F));
  B[0] = -dot(cam.E, cam.S) / z * cam.focal;
  B[1] = -dot(cam.E, cam.U) / z * cam.focal;
  return B;
}

function foot(cam, a, s0, s1, wide) {
  if (!projectFast(cam, a[0], a[1], a[2], A)) return false;
  const mx = .3 * A[0];
  const my = -1.14;
  let D = Math.hypot(A[0] - mx, A[1] - my);
  if (D === 0) D = 1;
  const dx = (A[0] - mx) / D;
  const dy = (A[1] - my) / D;
  hole(cam);
  const tx = B[0] - A[0];
  const ty = B[1] - A[1];
  let l = Math.hypot(tx, ty);
  if (l === 0) l = 1;
  const T0 = tx / l;
  const T1 = ty / l;
  const turn = .9 * s01(.05, .4, l) * s01(-.95, -.2, dx * T0 + dy * T1);
  const cx = A[0] - mix(dx, T0, turn) * D * .36;
  const cy = A[1] - mix(dy, T1, turn) * D * .36;
  first = n;
  // A fixed quadratic joins the screen foot to the true curved-space path.
  for (let i = 0; i <= 30; i++) {
    const s = mix(s0, s1, i / 30);
    const q = clamp(s / JOIN, 0, 1);
    const p = 1 - q;
    put(p * p * mx + 2 * p * q * cx + q * q * A[0], p * p * my + 2 * p * q * cy + q * q * A[1], s, 1 + wide * p * p, 13);
  }
  return true;
}

function point(P, s, tip, v) {
  let l = 0;
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1];
    const b = P[i];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dz = b[2] - a[2];
    const d = length3(dx, dy, dz);
    if (l + d >= s) {
      const t = (s - l) / d;
      return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
    }
    l += d;
  }
  const a = P[P.length - 1];
  const dx = tip[0] - a[0];
  const dy = tip[1] - a[1];
  const dz = tip[2] - a[2];
  const d = length3(dx, dy, dz);
  // Continue beyond the last known point at the shot's fixed travel speed.
  const k = (s - l - d) / SPEED;
  return [tip[0] + v[0] * k, tip[1] + v[1] * k, tip[2] + v[2] * k];
}

function pathLength(P, tip) {
  if (!P.length) return 0;
  let len = 0;
  for (let i = 1; i < P.length; i++) {
    len += length3(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]);
  }
  const a = P[P.length - 1];
  return len + length3(tip[0] - a[0], tip[1] - a[1], tip[2] - a[2]);
}

function flight(cam, b, tip, mine) {
  reset();
  if (!mine) return lay(cam, b.path, tip, { close: b.owner === 'boss' ? 6 : 0 });
  const len = pathLength(b.path, tip);
  if (len < 1e-4) {
    total = 0;
    return 0;
  }
  const v = b.v || b.sim?.v || [0, 0, 0];
  const a = point(b.path, JOIN, tip, v);
  const end = Math.min(len, JOIN);
  if (b.t < .7) foot(cam, a, 0, end, 2.4);
  if (len > JOIN) {
    const joined = n;
    lay(cam, b.path, tip, { from: JOIN });
    // Reconnect only when the projected climb ends at the path's first run.
    if (joined && nr && runs[0] === joined) runs[0] = 0;
    else if (joined && nr === 0) {
      first = 0;
      cut();
    }
  } else {
    first = 0;
    cut();
  }
  total = len;
  return len;
}

// 4. A shot
function life(r, long) {
  return .24 + long * s01(8, 3.4, r);
}

function dread(L, cam, b, tip, len, gone, outAlpha) {
  const burn = gone * SPEED * 1.6;
  const k = i => clamp(1 - (len - raw[i + 2] + burn) / 9, 0, 1);
  const cap = i => Math.min(raw[i + 3], 4) / raw[i + 3];
  strokes((i, j) => {
    const a = k(i);
    const c = k(j);
    if (c > 0) seg(L, i, j, 15 * cap(i), 15 * cap(j), DARK, 0, .55 * a * outAlpha, .55 * c * outAlpha);
  }, 10);
  strokes((i, j) => {
    const a = k(i);
    const c = k(j);
    if (c > 0) seg(L, i, j, (2.5 + 4.5 * a) * cap(i), (2.5 + 4.5 * c) * cap(j), a > .4 ? RUBY.hot : RUBY.mid, .8, a * outAlpha, c * outAlpha);
  });
  strokes((i, j) => {
    const a = k(i);
    const c = k(j);
    if (c > .2) seg(L, i, j, (.6 + 2.4 * a) * cap(i), (.6 + 2.4 * c) * cap(j), DARK, 0, a * outAlpha, c * outAlpha);
  });
  if (gone > 0 || !projectFast(cam, tip[0], tip[1], tip[2], A)) return;
  const z = clamp(8 / Math.max(.8, length3(tip[0] - cam.E[0], tip[1] - cam.E[1], tip[2] - cam.E[2])), .95, 3.4);
  const R = 10 * z * PX;
  const x = A[0];
  const y = A[1];
  const turn = 4 * b.t;
  spot(L, x, y, 30 * z, DARK, .9 * outAlpha);
  for (let i = 0; i < 12; i++) {
    const a = turn + i * Math.PI / 6;
    const far = i % 3 ? 2.1 : 3.9;
    const a2 = a - .5;
    const w = (i % 3 ? 1.9 : 3) * z * PX;
    L.push(x + Math.cos(a) * R * .95, y + Math.sin(a) * R * .95, x + Math.cos(a2) * R * far, y + Math.sin(a2) * R * far, w, w, 0, 0, i % 3 ? RUBY.mid : RUBY.hot, 0, outAlpha, outAlpha, 0, 2);
  }
  for (let i = 0; i < 6; i++) {
    const a = .5 * turn + i * Math.PI / 3;
    const c = Math.cos(a) * R * 1.35;
    const s = Math.sin(a) * R * 1.35;
    L.push(x - .64 * c, y - .64 * s, x + c, y + s, .72 * R, .72 * R, 0, 0, DARK, 0, outAlpha, outAlpha, 0, 2);
  }
}

function shot(L, cam, b, tip, own, gone, fade = 1) {
  const mine = b.owner === own;
  const P = of(b.owner);
  const len = flight(cam, b, tip, mine);
  if (!nr) return;
  pour(b.owner === 'boss' ? .04 : .1);
  tidy();
  const v = b.v || b.sim?.v;
  const r = length3(tip[0], tip[1], tip[2]);
  const away = v && dot(tip, v) > 0;
  const outAlpha = (away ? 1 - s01(mine ? 8 : 15, mine ? 13 : 22, r) : 1) * (b.owner === 'boss' ? 1 : fade);
  if (b.owner === 'boss') {
    dread(L, cam, b, tip, len, gone, outAlpha);
    return;
  }

  const big = b.heavy ? 1 : 0;
  const bent = s01(25, 110, b.bent || 0);
  const long = .42 + .4 * big + .55 * bent;
  const w = 2 + 1.5 * big + .8 * bent;
  const burn = gone * SPEED * 1.5;
  const young = mine ? 1 - s01(.22, .5 + .2 * big, b.t + gone) : 1;
  const k = i => clamp(1 - (len - raw[i + 2] + burn) / SPEED / life(raw[i + 4], long), 0, 1);
  const al = i => Math.min(1, 1.9 * k(i)) * outAlpha * (mine && raw[i + 2] < JOIN ? young * mix(.45, 1, raw[i + 2] / JOIN) : 1) * (nr > 1 ? torn(i) : 1);

  strokes((i, j) => {
    const a = al(i);
    const c = al(j);
    if (a + c > .02) seg(L, i, j, w * 2.7, w * 2.7, DARK, 0, .5 * a, .5 * c);
  }, 10);
  strokes((i, j) => {
    const a = al(i);
    const c = al(j);
    if (a + c < .01) return;
    const h = k(i);
    const g = k(j);
    seg(L, i, j, w * (.55 + .6 * h), w * (.55 + .6 * g), warm(P, Math.min(1, h * h * (.85 + .3 * big))), .35, a, c);
    seg(L, i, j, 2.6 * w, 2.6 * w, P.low, 0, .34 * a, .34 * c);
  });
  if (big) strokes((i, j) => {
    const h = k(i);
    const g = k(j);
    if (g > .3) seg(L, i, j, .42 * w, .42 * w, P.hot, 0, al(i) * s01(.3, .7, h) * 1.3, al(j) * s01(.3, .7, g) * 1.3);
  });
  if (gone > 0) return;
  const i = (runs[nr * 2 - 1] - 1) * F;
  if (Math.abs(raw[i + 2] - len) > .02) return;
  const still = mine && !big && bent < .3 ? 1 - .55 * s01(.7, 1.2, b.t) : 1;
  const size = (big ? 6.6 : 4.4) * (raw[i + 2] < JOIN ? 1 + 1.4 * (1 - raw[i + 2] / JOIN) : 1);
  spot(L, raw[i], raw[i + 1], size * (.6 + .4 * still), P.tip, outAlpha * still);
}

// 5. Bolts
const LINGER = .8;
const boltState = new WeakMap();

/** Draw live bolts and their short-lived afterimages. */
export function drawBolts(L, bolts, own = -1, cam = L.cam, fade = 1) {
  let M = boltState.get(L);
  if (!M || L.T < M.T - 1e-6) {
    M = { T: L.T, live: [], gone: [] };
    boltState.set(L, M);
  }
  if (L.T !== M.T || bolts.length !== M.live.length) {
    for (const b of M.live) if (!bolts.includes(b)) M.gone.push({ b, t: L.T });
    M.live = bolts.slice();
    if (M.gone.length) M.gone = M.gone.filter(g => L.T - g.t < LINGER);
    M.T = L.T;
  }
  for (const g of M.gone) {
    if (fade > .01 || g.b.owner === 'boss') shot(L, cam, g.b, g.b.p, own, L.T - g.t + 1e-6, fade);
  }
  for (const b of bolts) {
    if (fade > .01 || b.owner === 'boss') shot(L, cam, b, b.p, own, 0, fade);
  }
}

/** Forget the cached live and lingering bolts for a Lines instance. */
export function clearBolts(L) {
  boltState.delete(L);
}

// 6. The aiming trace
/** Draw the aiming trace and its lock marker. */
export function drawTrace(L, tr, i = 0, { focus = 0, alpha = 1 } = {}) {
  if (alpha < .01 || !tr || tr.pts.length < 3) return;
  const P = i ? COBALT : GOLD;
  const lock = !!tr.lock;
  const T = L.T;
  const bright = 1 + .5 * focus;
  const pts = tr.pts;
  reset();
  const v = nrm(sub(pts[1], pts[0]));
  const a = point(pts, JOIN, pts[pts.length - 1], v);
  if (!foot(L.cam, a, 0, JOIN, 1.2)) return;
  const x0 = raw[(n - 1) * F];
  const y0 = raw[(n - 1) * F + 1];
  cut();
  lay(L.cam, pts, null, { from: JOIN });
  if (nr > 1 && runs[2] === runs[1]) {
    runs[1] = runs[3];
    for (let r = 1; r < nr - 1; r++) {
      runs[r * 2] = runs[(r + 1) * 2];
      runs[r * 2 + 1] = runs[(r + 1) * 2 + 1];
    }
    nr--;
  }
  pour(.04);
  const len = total;
  const hit = lock && tr.hit > 0 ? Math.max(JOIN + .3, Math.min(1, tr.hit / pts.length) * len) : 0;
  const al = q => {
    const g = Math.hypot(raw[q] - x0, raw[q + 1] - y0);
    if (raw[q + 2] < JOIN) return alpha * (lock ? .62 : .46) * s01(.1, .75, raw[q + 2] / JOIN) * s01(.05, .11, g);
    const E = hit ? raw[q + 2] > hit ? 0 : 1 : 1 - .75 * s01(.7, 1, raw[q + 2] / len);
    return alpha * s01(.008, .022, g) * E;
  };
  strokes((a, b) => {
    const p = al(a);
    const q = al(b);
    if (p + q > .02) seg(L, a, b, 8, 8, DARK, 0, .7 * p, .7 * q);
  }, 10);
  strokes((a, b) => {
    const p = al(a);
    const q = al(b);
    if (p + q > .02) seg(L, a, b, lock ? 1.5 : .9, lock ? 1.5 : .9, lock ? P.mid : P.low, lock ? 1 : .5, p * .5 * bright, q * .5 * bright);
  }, 10);

  const step = .038;
  const flow = T * (lock ? .3 : .1) % step;
  const l = .015;
  const w = lock ? 4.2 : 3.5;
  const c = lock ? P.hot : P.tip;
  let d = step - flow;
  let end = 0;
  for (let r = 0; r < nr; r++) {
    const start = runs[r * 2];
    const stop = runs[r * 2 + 1];
    for (let u = start + 1; u < stop; u++) {
      const q = u * F;
      const p = q - F;
      const dx = raw[q] - raw[p];
      const dy = raw[q + 1] - raw[p + 1];
      const h = Math.hypot(dx, dy);
      if (!hit || raw[q + 2] <= hit) end = q;
      d += h;
      if (d < step || h < 1e-6) continue;
      d -= step;
      const a = al(q);
      if (a < .02) continue;
      const m = d / h;
      const x = raw[q] - dx * m;
      const y = raw[q + 1] - dy * m;
      L.push(x - dx / h * l, y - dy / h * l, x, y, .3 * w * PX, w * PX, 0, 0, c, .9, a * .3 * bright, a * bright, 0, 0);
    }
  }
  if (!end) return;
  const q = end;
  const z = hit ? .034 + .004 * Math.sin(9 * T) : .011;
  const e = alpha * (hit ? 1 : .8);
  const ww = (hit ? 2.2 : 1.7) * PX;
  for (let round = 0; round < 2; round++) {
    const width = (round ? 1 : 3.4) * ww;
    const colour = round ? hit ? P.hot : P.tip : DARK;
    const halo = round ? .8 : 0;
    const strength = round ? 1 : .7;
    for (let k = 0; k < 4; k++) {
      const a0 = k * Math.PI / 2;
      const a1 = a0 + Math.PI / 2;
      const g = hit ? .2 : 0;
      const X = Math.cos(a0) * z;
      const Y = Math.sin(a0) * z;
      const U = Math.cos(a1) * z;
      const V = Math.sin(a1) * z;
      L.push(raw[q] + mix(X, U, g), raw[q + 1] + mix(Y, V, g), raw[q] + mix(U, X, g), raw[q + 1] + mix(V, Y, g), width, width, 0, 0, colour, halo, strength * e, strength * e, 0, 0);
    }
  }
}

// 7. Ways viewed from above
/** Draw a way as a continuous line or spaced points. */
export function drawWay(L, pts, i = 0, dotted = false, a = 1) {
  if (pts.length < 2) return;
  reset();
  lay(L.cam, pts, null);
  if (nr === 0) return;
  pour(.04);
  const P = i ? COBALT : GOLD;
  const len = total;
  const al = q => a * s01(0, .6, raw[q + 2]) * (1 - s01(.6, 1, raw[q + 2] / len));
  strokes((i, j) => {
    const x = al(i);
    const y = al(j);
    if (x + y > .02) seg(L, i, j, 12, 12, DARK, 0, .6 * x, .6 * y);
  }, 10);
  if (!dotted) {
    strokes((i, j) => {
      const x = al(i);
      const y = al(j);
      if (x + y > .02) seg(L, i, j, 2.8, 2.8, P.mid, .8, .8 * x, .8 * y);
    }, 10);
    return;
  }
  let d = .03;
  for (let r = 0; r < nr; r++) {
    const start = runs[r * 2];
    const stop = runs[r * 2 + 1];
    for (let q = start + 1; q < stop; q++) {
      const i = q * F;
      const p = i - F;
      d += Math.hypot(raw[i] - raw[p], raw[i + 1] - raw[p + 1]);
      if (d < .042) continue;
      d = 0;
      const x = al(i);
      if (x > .02) spot(L, raw[i], raw[i + 1], 3.6, BONE, x);
    }
  }
}

// 8. The bullet ride
const ridePoints = Array.from({ length: 48 }, () => [0, 0, 0]);

/** Draw a cine bolt and its spiralling strands. */
export function drawRide(L, cine, i = 0) {
  const b = typeof cine.bolt === 'function' ? cine.landed ? null : cine.bolt() : cine.bolt;
  if (!b?.p) return;
  const Q = b.trail || [];
  const m = Q.length;
  const P = i ? COBALT : GOLD;
  const s0 = cine.s ?? L.T * SPEED;
  const E = L.cam.E;
  if (m > 3) {
    const last = Q[m - 1];
    const prev = Q[m - 2];
    const step = length3(last[0] - prev[0], last[1] - prev[1], last[2] - prev[2]);
    const len = step * (m - 1);
    reset();
    lay(L.cam, Q, null, { close: 2.4, fine: .05 });
    pour(.03);
    const f = q => clamp(raw[q + 2] / Math.max(.1, len), 0, 1);
    const cap = q => Math.min(raw[q + 3], 5) / raw[q + 3];
    strokes((p, q) => {
      const a = f(p);
      const c = f(q);
      const byP = 1 - s01(1.9, 4.2, raw[p + 3]);
      const byQ = 1 - s01(1.9, 4.2, raw[q + 3]);
      seg(L, p, q, 30 * cap(p), 30 * cap(q), DARK, 0, .85 * a * byP, .85 * c * byQ);
    }, 10);
    strokes((p, q) => {
      const a = f(p) ** 1.5;
      const c = f(q) ** 1.5;
      const byP = 1 - s01(1.9, 4.2, raw[p + 3]);
      const byQ = 1 - s01(1.9, 4.2, raw[q + 3]);
      seg(L, p, q, (4 + 5 * a) * cap(p), (4 + 5 * c) * cap(q), P.low, 1.3, .45 * a * byP, .45 * c * byQ);
    }, 10);
    // Keep strand point arrays reusable; this only grows when a longer trail appears.
    while (ridePoints.length < m) ridePoints.push([0, 0, 0]);
    ridePoints.length = m;
    for (let k = 0; k < 6; k++) {
      for (let j = 0; j < m; j++) {
        const c = Q[j];
        const before = Q[Math.max(0, j - 1)];
        const after = Q[Math.min(m - 1, j + 1)];
        let tx = after[0] - before[0];
        let ty = after[1] - before[1];
        let tz = after[2] - before[2];
        const tangentLength = Math.hypot(tx, ty, tz) || 1;
        tx /= tangentLength;
        ty /= tangentLength;
        tz /= tangentLength;
        const ox = E[0] - c[0];
        const oy = E[1] - c[1];
        const oz = E[2] - c[2];
        const along = ox * tx + oy * ty + oz * tz;
        let nx = ox - tx * along;
        let ny = oy - ty * along;
        let nz = oz - tz * along;
        const normalLength = Math.hypot(nx, ny, nz) || 1;
        nx /= normalLength;
        ny /= normalLength;
        nz /= normalLength;
        const sx = ty * nz - tz * ny;
        const sy = tz * nx - tx * nz;
        const sz = tx * ny - ty * nx;
        const u = j / (m - 1);
        const s = s0 - (1 - u) * len;
        const ang = 2.0944 * k + s * (k < 3 ? 2.6 : -1.7) + (k > 2 ? 1 : 0);
        const rad = (k < 3 ? .045 : .085) * (1 - u ** 6) * (.55 + .45 * Math.sin(1.3 * s + 2 * k)) + .004;
        const co = Math.cos(ang) * rad;
        const si = Math.sin(ang) * rad;
        const point = ridePoints[j];
        point[0] = c[0] + nx * co + sx * si;
        point[1] = c[1] + ny * co + sy * si;
        point[2] = c[2] + nz * co + sz * si;
      }
      reset();
      lay(L.cam, ridePoints, null, { close: 2.4, fine: .05 });
      pour(.02);
      const thin = k > 2;
      const w = thin ? .75 : 1.7;
      strokes((p, q) => {
        const a = f(p);
        const c = f(q);
        const glimP = .55 + .45 * Math.sin((s0 - len + raw[p + 2]) * 5.3 + 1.7 * k);
        const glimQ = .55 + .45 * Math.sin((s0 - len + raw[q + 2]) * 5.3 + 1.7 * k);
        const byP = 1 - s01(1.9, 4.2, raw[p + 3]);
        const byQ = 1 - s01(1.9, 4.2, raw[q + 3]);
        const shade = warm(P, clamp(a ** 2.4 * .95 - (thin ? .2 : 0), 0, 1));
        seg(L, p, q, w * cap(p), w * cap(q), shade, thin ? .5 : 1, a * glimP * byP * (thin ? .7 : 1), c * glimQ * byQ * (thin ? .7 : 1));
      });
    }
  }
  if (!projectFast(L.cam, b.p[0], b.p[1], b.p[2], A)) return;
  const z = clamp(2.4 / Math.max(.4, length3(b.p[0] - E[0], b.p[1] - E[1], b.p[2] - E[2])), .35, 1.3);
  const x = A[0];
  const y = A[1];
  spot(L, x, y, 42 * z, DARK, .85);
  spot(L, x, y, 26 * z, P.low, .7);
  spot(L, x, y, 13 * z, P.tip, 1.3);
  for (let k = 0; k < 12; k++) {
    const a = .5236 * k + .16 * s0;
    const r0 = 15 * z * PX;
    const r1 = r0 + (k % 3 ? 11 : 30) * z * PX * (.75 + .25 * Math.sin(2.3 * s0 + 2.4 * k));
    L.push(x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * r1, y + Math.sin(a) * r1, 1.5 * z * PX, .3 * z * PX, 0, 0, P.mid, .6, .8, 0, 0, 0);
  }
}

// 9. The closing sculpture
const rankCache = new WeakMap();
const sculptureTips = new Float32Array(CAP);

function rank(paths, cam) {
  const E = mul(nrm(cam.E), 20.5);
  const F0 = nrm(mul(E, -1));
  const S = nrm(cross(F0, [0, 1, 0]));
  const eye = { E, F: F0, S, U: cross(S, F0), R: 20.5, focal: 1.55, aspect: 1.78 };
  const entries = [];
  const near = [];
  for (let i = 0; i < paths.length; i++) {
    const path = paths[i];
    const pts = path.pts;
    let nearLength = 99;
    let closest = 0;
    for (let j = 0; j < pts.length; j++) {
      const q = pts[j];
      const d = length3(q[0], q[1], q[2]);
      if (d < nearLength) {
        nearLength = d;
        closest = j;
      }
    }
    near[i] = closest;
    const N = pts.length - 1;
    const way = (a, b) => nrm(sub(pts[b], pts[a]));
    const bent = N > 3 ? Math.acos(clamp(dot(way(0, 2), way(N - 2, N)), -1, 1)) : 0;
    let turn = 0;
    let bad = 0;
    let sign = 0;
    let last = null;
    reset();
    lay(eye, pts, null, { fine: .05 });
    if (nr !== 1) bad = 2;
    else {
      pour(.04);
      for (let j = 6; j < n; j += 6) {
        const x = raw[j * F] - raw[(j - 6) * F];
        const y = raw[j * F + 1] - raw[(j - 6) * F + 1];
        const h = Math.atan2(y, x);
        if (last !== null) {
          const d = Math.atan2(Math.sin(h - last), Math.cos(h - last));
          turn += d;
          if (d * sign < 0 && Math.abs(d) > .03) bad += Math.abs(d);
          if (Math.abs(d) > .05) sign = d;
          bad += Math.max(0, Math.abs(d) - .5);
        }
        last = h;
      }
    }
    const e = n ? (n - 1) * F : 0;
    const score = Math.min(Math.abs(turn), 3.6) - 2.5 * bad + (path.hit ? .7 : 0) + (path.heavy ? .3 : 0);
    entries.push({ i, score, bent, a: Math.atan2(raw[e + 1], raw[e]) });
  }
  entries.sort((a, b) => b.score - a.score);
  const hero = new Map();
  const angles = [];
  for (const gap of [.5, .25, 0]) {
    for (const q of entries) {
      if (hero.size >= Math.min(5, paths.length)) break;
      if (hero.has(q.i)) continue;
      if (q.bent < .7) continue;
      if (q.score < .25 && hero.size > 2) continue;
      let bosses = 0;
      for (const index of hero.keys()) if (paths[index].owner === 'boss') bosses++;
      if (paths[q.i].owner === 'boss' && bosses > 1) continue;
      if (angles.every(a => Math.abs(Math.atan2(Math.sin(a - q.a), Math.cos(a - q.a))) >= gap)) {
        hero.set(q.i, hero.size);
        angles.push(q.a);
      }
    }
  }
  return { hero, near };
}

/** Draw the ranked paths as a closing sculpture. */
export function sculpture(L, paths, t, cam = L.cam, { floor } = {}) {
  if (!paths || !paths.length) return;
  let ranked = rankCache.get(paths);
  if (!ranked) {
    ranked = rank(paths, cam);
    rankCache.set(paths, ranked);
  }
  const { hero, near } = ranked;
  const h0 = hole(cam);
  const hx = h0[0];
  const hy = h0[1];
  const Rh = 2.72 / cam.R * cam.focal;
  const lim = floor === undefined ? hy > .2 ? [hy - .5, hy - .12] : null : floor || null;
  const asp = L.aspect;
  const veil = (q, own) => mix(own, 1, s01(.94, 1.16, Math.hypot(raw[q] - hx, raw[q + 1] - hy) / Rh)) * (lim ? s01(lim[0], lim[1], raw[q + 1]) : 1) * (1 - s01(.84 * asp, asp, Math.abs(raw[q]))) * (1 - .9 * s01(.5, 1, raw[q + 1]));
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < paths.length; i++) {
      const h = hero.get(i);
      const H = hero.has(i);
      if (pass === 0 ? H : !H) continue;
      const path = paths[i];
      const pts = path.pts;
      const k = clamp((t - (H ? .1 + .2 * h : .4 + i / paths.length * 2.4)) * .8, 0, 1);
      if (k <= 0 || pts.length < 2) continue;
      const best = h === 0;
      const own = best ? .4 : H ? .1 : 0;
      const P = of(path.owner);
      const N = pts.length - 1;
      reset();
      const full = lay(cam, pts, null, { fine: H ? .03 : .06 });
      const mid = full * near[i] / N;
      const end = full * (1 - (1 - k) ** 2);
      if (nr === 0) continue;
      if (H) {
        pour(.06);
        for (let r = 0; r < nr; r++) {
          const a = runs[r * 2];
          const b = runs[r * 2 + 1];
          for (let m = a; m < b; m++) sculptureTips[m] = s01(0, .34, Math.min(m - a, b - 1 - m) * GAP);
        }
      }
      const al = q => {
        const d = raw[q + 2] < mid ? (mid - raw[q + 2]) / Math.max(1, mid) : (raw[q + 2] - mid) / Math.max(1, full - mid);
        return (1 - d) ** (H ? .8 : .6) * veil(q, own) * s01(end + .01, end - .6, raw[q + 2]) * (H ? sculptureTips[q / F] : 1);
      };
      const w = best ? 2.5 : H ? 1.6 : path.heavy ? 1 : .75;
      const a0 = H ? 1 : (path.hit ? .2 : .11) * Math.min(1, Math.sqrt(30 / paths.length));
      const c = best ? P.mid : H ? warm(P, .3).slice() : path.hit ? P.low : [P.low[0] * .7, P.low[1] * .8, P.low[2] + .3];
      if (H) strokes((a, b) => {
        const x = al(a);
        const y = al(b);
        if (x + y > .02) seg(L, a, b, 2.6 * w, 2.6 * w, DARK, 0, .45 * x, .45 * y);
      }, 10);
      strokes((a, b) => {
        const x = al(a) * a0;
        const y = al(b) * a0;
        if (x + y > .004) seg(L, a, b, H ? w * (.35 + .65 * Math.min(1, 1.6 * x)) : w, H ? w * (.35 + .65 * Math.min(1, 1.6 * y)) : w, c, H ? 1 : .2, x, y);
      }, H ? 6 : 2);
      if (H && k < 1 && nr === 1) {
        const a = runs[0];
        const b = runs[1];
        for (let m = b - 1; m >= Math.max(a, 1); m--) {
          const q = m * F;
          if (raw[q + 2] <= end) {
            spot(L, raw[q], raw[q + 1], 5, P.tip, veil(q, own));
            break;
          }
        }
      }
    }
  }
}