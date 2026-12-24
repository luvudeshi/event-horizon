export const CAM_R = 13;
export const FOCAL = 1.55;
export const SPEED = 16;
export const STEP = 1 / 240;

const UP = [0, 1, 0];
const TAU = Math.PI * 2;

export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const nrm = a => { const l = len(a); return l ? mul(a, 1 / l) : [0, 0, 0]; };
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

export function focalFor(aspect) {
  return FOCAL * clamp(aspect / 1.25, .55, 1);
}

// The cross-product frame gives the camera a stable right/up basis around the hole.
export function camera(ang, lift, mx = 0, my = 0, aspect = 1.7, R = CAM_R) {
  const c = Math.cos(lift), E = [Math.cos(ang) * c * R, Math.sin(lift) * R, Math.sin(ang) * c * R];
  const f0 = nrm(mul(E, -1)), s0 = nrm(cross(f0, UP)), u0 = cross(s0, f0);
  const F = nrm(add(add(f0, s0, mx * .5 * Math.min(aspect, 1.8)), u0, my * .42));
  const S = nrm(cross(F, UP)), U = cross(S, F);
  return { E, F, S, U, R, aspect, focal: focalFor(aspect) };
}

export function aimDir(cam, mx, my) {
  return nrm(add(add(mul(cam.F, cam.focal), cam.S, mx * cam.aspect), cam.U, my));
}

// Repeated projection correction compensates for mx/my also tilting the camera frame.
export function mouseFor(ang, lift, aspect, d, zoom = 1) {
  let mx = 0, my = 0;
  const focal = focalFor(aspect) * zoom;
  for (let i = 0; i < 24; i++) {
    const cam = camera(ang, lift, mx, my, aspect), z = Math.max(.15, dot(d, cam.F));
    mx = clamp(mx + (dot(d, cam.S) / z * focal / aspect - mx) * .55, -1, 1);
    my = clamp(my + (dot(d, cam.U) / z * focal - my) * .55, -1, 1);
  }
  return [mx, my];
}

// Semi-implicit Euler updates velocity before position, preserving the game's fixed-step shot paths.
export function stepBolt(b, bend, h = STEP, two = null) {
  const p = b.p, v = b.v, r = Math.hypot(p[0], p[1], p[2]);
  if (two) {
    const q = two.p, m = two.m, dx = p[0] - q[0], dy = p[1] - q[1], dz = p[2] - q[2];
    const n = Math.hypot(dx, dy, dz);
    if (1 / r + m / n > 1) return 0;
    const dt = h * Math.sqrt(Math.max(.05, 1 - 1 / r - m / n));
    const lx = p[1] * v[2] - p[2] * v[1], ly = p[2] * v[0] - p[0] * v[2], lz = p[0] * v[1] - p[1] * v[0];
    const k = -1.5 * bend * (lx * lx + ly * ly + lz * lz) / r ** 5 * dt;
    const ax = dy * v[2] - dz * v[1], ay = dz * v[0] - dx * v[2], az = dx * v[1] - dy * v[0];
    const j = -1.5 * bend * m * (ax * ax + ay * ay + az * az) / n ** 5 * dt;
    v[0] += p[0] * k + dx * j; v[1] += p[1] * k + dy * j; v[2] += p[2] * k + dz * j;
    p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt;
    return r;
  }
  const dt = h * Math.sqrt(Math.max(.05, 1 - 1 / r));
  const lx = p[1] * v[2] - p[2] * v[1], ly = p[2] * v[0] - p[0] * v[2], lz = p[0] * v[1] - p[1] * v[0];
  const k = -1.5 * bend * (lx * lx + ly * ly + lz * lz) / r ** 5 * dt;
  v[0] += p[0] * k; v[1] += p[1] * k; v[2] += p[2] * k;
  p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt;
  return r;
}

const ended = (r, b) => r < 1 || r > 26 && dot(b.p, b.v) > 0;

// Both samplers use the same fixed-step trajectory so nearest points and first contacts agree.
export function closest(from, dir, bend, posAt, tmax = 2.6, two = null) {
  const b = { p: [...from], v: mul(dir, SPEED) };
  let best = { dist: Infinity, t: 0, miss: [0, 0, 0] };
  for (let t = 0; t < tmax; t += STEP) {
    const r = stepBolt(b, bend, STEP, two && two(t));
    if (ended(r, b)) break;
    const miss = sub(posAt(t), b.p), dist = len(miss);
    if (dist < best.dist) best = { dist, t, miss };
  }
  return best;
}

export function contact(from, dir, bend, posAt, rad, tmax = 2.6, two = null) {
  const b = { p: [...from], v: mul(dir, SPEED) };
  for (let n = 1; n * STEP < tmax; n++) {
    const t = n * STEP, r = stepBolt(b, bend, STEP, two && two(t - STEP));
    if (ended(r, b)) return null;
    if (len(sub(posAt(t), b.p)) < rad) return { t, p: [...b.p], v: [...b.v] };
  }
  return null;
}

export function headOn(v, at, to) {
  return -dot(nrm(v), nrm(sub(to, at)));
}

// Each correction points toward the miss perpendicular to the shot, reducing lateral error at its range.
export function refine(from, dir, bend, posAt, iters = 6, goal = .15, two = null) {
  let best = { ...closest(from, dir, bend, posAt, 2.6, two), dir: nrm(dir) }, gain = 1;
  for (let i = 0; i < iters && best.dist > goal; i++) {
    const travelled = Math.max(2, best.t * SPEED);
    const side = sub(best.miss, mul(best.dir, dot(best.miss, best.dir)));
    const candidate = nrm(add(best.dir, side, gain / travelled));
    const next = closest(from, candidate, bend, posAt, 2.6, two);
    if (next.dist < best.dist) best = { ...next, dir: candidate };
    else gain *= .45;
  }
  return best;
}

// The direct aim is tried first; the small polar fan then catches paths that must wrap around the horizon.
export function solve(from, bend, posAt, spin = 0, two = null) {
  const n = nrm(mul(from, -1)), a = nrm(cross(n, UP)), b = cross(a, n);
  let best = refine(from, nrm(sub(posAt(.8), from)), bend, posAt, 8, .15, two);
  if (best.dist > .3) {
    for (let ring = 0; ring <= 2 && best.dist > .3; ring++) for (let i = 0; i < 8 && best.dist > .3; i++) {
      const th = spin + i * Math.PI / 4, w = .26 + ring * .11;
      const dir = nrm(add(add(n, a, Math.cos(th) * w), b, Math.sin(th) * w));
      const next = refine(from, dir, bend, posAt, 8, .15, two);
      if (next.dist < best.dist) best = next;
    }
  }
  return best;
}

export function solveRound(from, bend, posAt, spin = 0) {
  const n = nrm(mul(from, -1)), a = nrm(cross(n, UP)), b = cross(a, n);
  for (let i = 0; i <= 2; i++) {
    const th = spin + i * 2.1, dir = nrm(add(add(n, a, Math.cos(th) * .34), b, Math.sin(th) * .34));
    const best = refine(from, dir, bend, posAt, 8);
    if (best.dist < .3) return best;
  }
  // The broad solver is the fallback when none of the three orbiting directions lands tightly enough.
  return solve(from, bend, posAt, spin);
}

// A one-dimensional angular scan suffices because every candidate lies in the shooter-hole-target plane.
export function solveBehind(from, bend, posAt, rad, to, limit = .342, da = .006) {
  const n = nrm(mul(from, -1)), p = posAt(.9);
  let e = sub(p, mul(n, dot(p, n)));
  if (len(e) < 1e-3) e = cross(n, UP);
  e = nrm(e);
  let widest = null;
  for (const side of [-1, 1]) {
    let run = [];
    const keepRun = () => {
      if (!run.length) return;
      const width = run.length * da;
      if (!widest || width > widest.width) widest = { ...run[Math.floor(run.length / 2)], width };
      run = [];
    };
    for (let angle = .16; angle < .62; angle += da) {
      const dir = nrm(add(mul(n, Math.cos(angle)), e, Math.sin(angle) * side));
      const c = contact(from, dir, bend, posAt, rad);
      if (c && headOn(c.v, posAt(c.t), to(c.t)) <= limit) run.push({ dir, t: c.t });
      else keepRun();
    }
    keepRun();
  }
  return widest;
}

// The table integrates rays in their orbital plane; signed polar increments let one fan cover a full image sweep.
export function buildLens(R, N = 300, K = 220) {
  const table = new Float32Array(N * (K + 1)), angles = new Float32Array(N), dpsi = TAU / K;
  for (let i = 0; i < N; i++) {
    const alpha = Math.PI * (i / (N - 1)) ** 1.7;
    angles[i] = alpha;
    const row = i * (K + 1);
    let x = R, y = 0, vx = -Math.cos(alpha), vy = Math.sin(alpha), h2 = (R * Math.sin(alpha)) ** 2;
    let r = R, psi = 0, k = 1;
    table[row] = 1 / R;
    for (let step = 0; step < 3000 && k <= K; step++) {
      const oldX = x, oldY = y, oldR = r, oldPsi = psi;
      const dt = clamp(r * .035, .01, 1.2), accel = -1.5 * h2 / r ** 5 * dt;
      vx += oldX * accel; vy += oldY * accel;
      x += vx * dt; y += vy * dt; r = Math.hypot(x, y);
      psi += Math.atan2(oldX * y - oldY * x, oldX * x + oldY * y);
      const oldU = 1 / oldR, newU = 1 / r, deltaPsi = psi - oldPsi;
      while (k <= K && k * dpsi <= psi) {
        const f = deltaPsi ? (k * dpsi - oldPsi) / deltaPsi : 1;
        table[row + k] = oldU + (newU - oldU) * f;
        k++;
      }
      if (r < 1) { table.fill(2, row + k, row + K + 1); break; }
      if (r > 90 && x * vx + y * vy > 0) { table.fill(0, row + k, row + K + 1); break; }
      if (step === 2999) table.fill(i === N - 1 ? 0 : 2, row + k, row + K + 1);
    }
  }
  // Bracketing the monotone ray fan and interpolating both axes maps a radius/sweep back to its launch angle.
  function find(r, psi) {
    const u = 1 / r, kf = clamp(psi / dpsi, 0, K - 1e-4), k = Math.floor(kf), f = kf - k;
    const at = i => table[i * (K + 1) + k] * (1 - f) + table[i * (K + 1) + k + 1] * f;
    let lo = 0, hi = N - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (at(mid) > u) lo = mid;
      else hi = mid;
    }
    const a = at(lo), b = at(hi), t = clamp((a - u) / (a === b ? 1 : a - b), 0, 1);
    return angles[lo] + (angles[hi] - angles[lo]) * t;
  }
  return { R, find };
}

const lensCache = new Map();

// Quarter-unit keys keep the ray table stable between frames without retaining an unbounded set of camera radii.
export function lensFor(R) {
  const radius = Math.round(R * 4) / 4;
  if (lensCache.has(radius)) return lensCache.get(radius);
  if (lensCache.size > 80) lensCache.clear();
  const lens = buildLens(radius);
  lensCache.set(radius, lens);
  return lens;
}

// The camera and point determine a ray plane; the cached fan supplies its launch angle and the side supplies azimuth.
export function seenDir(cam, p, image = 0) {
  const r = len(p);
  if (r < 1.01) return null;
  const n = mul(cam.E, 1 / cam.R), ph = mul(p, 1 / r), c = clamp(dot(n, ph), -1, 1);
  let psi = Math.acos(c), e = sub(ph, mul(n, c));
  if (len(e) < 1e-5) e = [...cam.S];
  e = nrm(e);
  if (image === 1) { e = mul(e, -1); psi = TAU - psi; }
  const a = lensFor(cam.R).find(r, psi);
  return add(mul(n, -Math.cos(a)), e, Math.sin(a));
}

export function project(cam, p, image = 0) {
  const d = seenDir(cam, p, image);
  if (!d) return null;
  const z = dot(d, cam.F);
  if (z < .08) return null;
  return [dot(d, cam.S) / z * cam.focal, dot(d, cam.U) / z * cam.focal];
}