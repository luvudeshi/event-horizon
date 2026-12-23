// Plans and plays the winning-shot camera ride around the hole.
import { camera, mouseFor, focalFor, add, sub, mul, dot, len, nrm, cross, clamp } from './physics.js';
import { slopeFor } from './lines.js';

const M = 240;
const J = 160;
const FLOOR = 1.7;
const SOFT = 2.72;

const ease = x => {
  // Smootherstep gives the move zero-slope endpoints.
  x = clamp(x, 0, 1);
  return x * x * x * (x * (6 * x - 15) + 10);
};

const mix = (a, b, k) => add(a, sub(b, a), k);

const spline = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

const pick = (A, x) => {
  const n = A.length - 1;
  x = clamp(x, 0, n);
  const i = Math.min(n - 1, Math.floor(x));
  const t = x - i;
  const a = A[Math.max(0, i - 1)];
  const b = A[i];
  const c = A[i + 1];
  const d = A[Math.min(n, i + 2)];
  // Smooth interpolation keeps playback continuous between planned samples.
  if (typeof b === 'number') return spline(a, b, c, d, t);
  return [0, 1, 2].map(k => spline(a[k], b[k], c[k], d[k], t));
};

// Gaussian filtering softens the sampled route and camera track.
const smooth = (A, sigma) => {
  const n = A.length - 1;
  const w = Math.ceil(3 * sigma);
  const scalar = typeof A[0] === 'number';
  const at = i => {
    if (i >= 0 && i <= n) return A[i];
    // Reflecting at each end avoids shrinking the filtered endpoints.
    const e = i < 0 ? 0 : n;
    const m = clamp(2 * e - i, 0, n);
    return scalar ? 2 * A[e] - A[m] : add(mul(A[e], 2), A[m], -1);
  };
  return A.map((_, i) => {
    let total = scalar ? 0 : [0, 0, 0];
    let weight = 0;
    for (let j = -w; j <= w; j++) {
      const g = Math.exp(-.5 * (j / sigma) ** 2);
      const v = at(i + j);
      total = scalar ? total + v * g : add(total, v, g);
      weight += g;
    }
    return scalar ? total / weight : mul(total, 1 / weight);
  });
};

const flat = (v, n) => add(v, n, -dot(v, n));
const angle = (a, b) => Math.atan2(len(cross(a, b)), dot(a, b));
const ok3 = p => p && p.length > 2 && Number.isFinite(p[0] + p[1] + p[2]);
const copy3 = p => [p[0], p[1], p[2]];

export class Cine {
  constructor({ pts = [], at, bend = 0, label = '', kind = '' } = {}, up = [0, 1, 0]) {
    this.label = label;
    this.kind = kind;
    this.bend = Number.isFinite(bend) ? bend : 0;
    this.dur = kind === 'boss' ? 2.4 : 1.7;
    this.fly = .84 * this.dur;
    this.t = 0;
    this.done = false;
    this.impact = false;
    this.landed = false;
    this.route(pts, at);
    this.pace();
    this.track(ok3(up) && len(up) > .1 ? nrm(up) : [0, 1, 0]);
    this.trail = Array.from({ length: 48 }, () => [0, 0, 0]);
  }

  route(pts, at) {
    const p = [];
    for (const point of pts) {
      if (!ok3(point)) continue;
      // Near-duplicates would create nearly zero-length route segments.
      if (!p.length || len(sub(point, p[p.length - 1])) >= .02) p.push(point);
    }
    // Keep an owned target point rather than retaining caller-owned data.
    this.at = ok3(at) ? copy3(at) : p.length ? copy3(p[p.length - 1]) : [5, 0, 0];
    // Keep the target as endpoint when the supplied route is missing or ends too far away.
    if (!p.length || len(sub(p[p.length - 1], this.at)) > 1.8) p.push(this.at);
    // A single route point needs an approach segment for interpolation.
    if (p.length < 2) p.unshift(add(this.at, nrm(len(this.at) > .1 ? this.at : [1, 0, 0]), 3));

    const fine = [];
    for (let i = 0; i < p.length - 1; i++) {
      for (let j = 0; j <= 7; j++) fine.push(pick(p, i + j / 8));
    }
    fine.push(p[p.length - 1]);
    const S = [0];
    for (let i = 1; i < fine.length; i++) S.push(S[i - 1] + len(sub(fine[i], fine[i - 1])));
    const L = S[S.length - 1];
    this.L = L;
    // Keep some of the path behind the camera for the ride-in.
    this.back = Math.min(2.7, .4 * L);

    // Resampling by distance makes the planned path independent of input point spacing.
    const sampled = [];
    let j = 0;
    for (let i = 0; i <= M; i++) {
      const s = L * i / M;
      while (j < S.length - 2 && S[j + 1] < s) j++;
      const den = S[j + 1] - S[j] || 1;
      sampled.push(mix(fine[j], fine[j + 1], clamp((s - S[j]) / den, 0, 1)));
    }
    this.P = smooth(sampled, 2);
    const off = sub(this.at, this.P[M]);
    const run = Math.min(5, .6 * L);
    // Ease the final section onto the target without shifting the whole path.
    for (let i = 0; i <= M; i++) {
      this.P[i] = add(this.P[i], off, ease(1 - (1 - i / M) * L / run));
    }
    // Tangents provide the forward direction along the finished path.
    this.D = this.P.map((_, i) => nrm(sub(this.P[Math.min(M, i + 1)], this.P[Math.max(0, i - 1)])));

    let index = 0;
    for (let i = 1; i <= M; i++) {
      if (len(this.P[i]) < len(this.P[index])) index = i;
    }
    this.c = index * L / M;
    this.deep = ease((8.5 - len(this.P[index])) / 5);
    // Accumulated angular change identifies how much of the turn remains at each point.
    this.turn = [0];
    for (let i = 1; i <= M; i++) this.turn.push(this.turn[i - 1] + angle(this.P[i - 1], this.P[i]));

    const raw = [];
    let top = 0;
    for (let i = 0; i <= M; i++) {
      top = Math.max(top, angle(this.D[0], this.D[i]) * 57.2958);
      raw.push(top);
    }
    // Scale the running peak to bend; use distance only when the path barely turns.
    this.deg = raw.map((v, i) => top > 1 ? v / top * this.bend : this.bend * i / M);
  }

  on(A, s) {
    return pick(A, s / this.L * M);
  }

  pace() {
    // Begin the progress target just after the path has completed its main turn.
    let firstIndex = 0;
    while (firstIndex < M && !(this.turn[M] - this.turn[firstIndex] < 2)) firstIndex++;
    const need = Math.min(this.L, firstIndex * this.L / M + this.back + .8);
    const by = Math.round(.56 * J);
    // Increase the push until the shot clears the turn early enough, or the route is short enough.
    for (let push = 0; push <= 11; push++) {
      // Slow around the close pass, then build speed as the shot leaves the turn.
      const speed = s => (.5 + .5 * ease(s / 4)) * (1 - .9 * this.deep * (1 - push / 12) * Math.exp(-(((s - this.c - .7) / 2) ** 2))) * (1 + 1.1 * ease((s - this.c) / Math.max(1, this.L - this.c))) * (1 + .7 * push * ease((need - s) / 4 + .5));
      const T = [0];
      for (let i = 1; i <= M; i++) T.push(T[i - 1] + 1 / speed((i - .5) * this.L / M));
      let index = 0;
      const at = x => {
        // Sample times increase monotonically, so this lookup only advances.
        while (index < M - 1 && T[index + 1] < x) index++;
        return (index + clamp((x - T[index]) / (T[index + 1] - T[index]), 0, 1)) * this.L / M;
      };
      this.where = [];
      for (let j = 0; j <= J; j++) this.where.push(at(Math.min(1, j / J * this.dur / this.fly) * T[M]));
      // Scale terminal path speed to playback time for the camera's late offset.
      this.vEnd = speed(this.L) * T[M] / this.fly * this.L / M;
      if (this.where[by] >= need || need >= .95 * this.L) break;
    }
  }

  track(up0) {
    let u = flat(up0, this.D[0]);
    // Fall back to other axes if the requested up direction is parallel to the path.
    if (len(u) < .1) u = flat([0, 1, 0], this.D[0]);
    if (len(u) < .1) u = flat([1, 0, 0], this.D[0]);
    u = nrm(u);
    const U = [];
    for (let i = 0; i <= M; i++) {
      u = nrm(flat(u, this.D[i]));
      U.push(u);
    }
    // Filtered tangent change supplies a gradual banking direction.
    const bank = smooth(this.D.map((_, i) => mul(sub(this.D[Math.min(M, i + 6)], this.D[Math.max(0, i - 6)]), M / this.L / 12)), 8);
    const high = Math.min(.62, .12 * this.L);
    const room1 = .3 * this.back;
    const sc = [];
    const E = [];
    for (let j = 0; j <= J; j++) {
      const late = Math.max(0, j / J * this.dur - this.fly);
      const close = this.back * (1 - .34 * ease((j / J - .62) / .24));
      const x = this.where[j] - close + room1 * (1 - Math.exp(-late * this.vEnd / room1));
      // This smooth positive mapping avoids a hard clamp when the camera starts behind the path.
      const s = Math.max(0, (x + Math.sqrt(x * x + .5)) / 2);
      sc.push(s);
      E.push(add(this.on(this.P, s), nrm(this.on(U, s)), high * ease(s / 2)));
    }
    const clear = (p, from, a, b) => {
      const d = sub(p, from);
      const r = len(d);
      // Ease points out of the protected radius instead of snapping them to its edge.
      if (r < b) return add(from, d, (a + (r / b) ** 3 * (b - a)) / Math.max(r, 1e-6));
      return p;
    };
    const room = this.kind === 'boss' ? 2.5 : 1.7;
    // Keep the smoothed camera path clear of both the target and the hole.
    this.E = smooth(E, 5).map(point => clear(clear(point, this.at, room, 1.5 * room), [0, 0, 0], FLOOR, SOFT));

    const F = [];
    const B = [];
    const Z = [];
    for (let j = 0; j <= J; j++) {
      const k = j / J;
      const e = this.E[j];
      const s = sc[j];
      const n = nrm(e);
      const wT = .94 * ease((k - .3) / .28);
      // Pull the sightline around the hole most strongly near the closest pass.
      const near = this.deep * Math.exp(-(((s + .5 * this.back - this.c) / 2.4) ** 2));
      let f = nrm(sub(this.on(this.P, Math.min(this.L, this.where[j] + 1.4)), e));
      if (wT > 0) f = nrm(mix(f, this.sight(e, s, this.at), wT));
      f = nrm(add(f, n, -.6 * near * (1 - .75 * wT)));
      F.push(f);
      B.push(add(nrm(this.on(U, s)), this.on(bank, s), 1.1));
      Z.push(1 - .2 * near + .22 * ease((k - .62) / .22));
    }
    this.F = smooth(F, 6);
    this.B = smooth(B, 8);
    this.Z = smooth(Z, 6);
    const V = [];
    for (let j = 0; j <= J; j++) {
      V.push(len(sub(this.E[Math.min(J, j + 1)], this.E[Math.max(0, j - 1)])) * J / this.dur / 2);
    }
    // Convert camera travel speed to a soft normalized rush amount.
    this.V = smooth(V.map(v => clamp((v - 5) / 26, 0, 1)), 3);
  }

  sight(e, s, at) {
    const R = len(e);
    const r = Math.max(1.05, len(at));
    const n = mul(e, 1 / R);
    const ph = mul(at, 1 / r);
    const left = Math.min(6, this.turn[M] - pick(this.turn, s / this.L * M));
    const look = (side, psi) => {
      const l = len(side);
      // If the viewing side collapses, aim directly at the target.
      if (l < 1e-4) return nrm(sub(at, e));
      const k = slopeFor(R, r, psi) * R;
      return nrm(add(mul(n, -k), side, 1 / l));
    };
    const w = ease((2.95 - left) / .5);
    // Blend the path-following sightline into the lens-aware target sightline as the turn ends.
    const own = w < 1 ? look(flat(this.on(this.D, s), n), left) : null;
    const real = w > 0 ? look(flat(ph, n), angle(n, ph)) : null;
    if (!own) return real;
    if (!real) return own;
    return nrm(mix(own, real, w));
  }

  step(dt) {
    this.impact = false;
    if (this.done && this.landed) return;
    if (dt > 0) this.t = Math.min(this.dur, this.t + dt);
    if (this.t >= this.dur) this.done = true;
    if (!this.landed && this.t >= this.fly) this.landed = this.impact = true;
  }

  skip() {
    // Leave landed unchanged so the next step can still emit the impact.
    this.t = this.dur;
    this.done = true;
  }

  get k() {
    return this.t / this.dur;
  }

  get rush() {
    return clamp(pick(this.V, this.k * J), 0, 1) * ease(this.t / .3);
  }

  get s() {
    return this.t >= this.fly ? this.L : pick(this.where, this.k * J);
  }

  get degrees() {
    const x = clamp(this.s / this.L * M, 0, M);
    const i = Math.min(M - 1, Math.floor(x));
    return this.deg[i] + (this.deg[i + 1] - this.deg[i]) * (x - i);
  }

  origin(aspect) {
    if (this.from && this.from.aspect === aspect) return this.from;
    const e = this.P[0];
    const R = len(e);
    const d = this.D[0];
    if (R > 9) {
      // Reconstruct the firing view for distant paths when it still faces the shot.
      const ang = Math.atan2(e[2], e[0]);
      const lift = Math.asin(clamp(e[1] / R, -1, 1));
      const [mx, my] = mouseFor(ang, lift, aspect, d);
      const c = camera(ang, lift, mx, my, aspect, R);
      if (dot(c.F, d) > .5) {
        this.from = c;
        return c;
      }
    }
    // Nearby paths or an unsuitable reconstructed view start on the path itself.
    this.from = { E: e, F: d, U: this.B[0], aspect };
    return this.from;
  }

  cam(aspect = 1.7) {
    const x = this.k * J;
    const o = this.origin(aspect);
    const w = ease(this.t / (.3 * this.dur));
    const late = this.t - this.fly;
    let E = mix(o.E, pick(this.E, x), w);
    let F = nrm(mix(o.F, pick(this.F, x), w));
    let U = mix(o.U, pick(this.B, x), w);
    let S = cross(F, U);
    if (len(S) < 1e-3) {
      // Choose a nonparallel axis when the interpolated up and forward vectors align.
      S = cross(F, Math.abs(F[1]) < .9 ? [0, 1, 0] : [1, 0, 0]);
    }
    // Rebuild an orthonormal frame even when the fallback was unnecessary.
    S = nrm(S);
    U = cross(S, F);
    if (late > 0) {
      const a = .035 * Math.exp(-11 * late);
      F = nrm(add(add(F, U, a * Math.sin(62 * late)), S, .7 * a * Math.sin(47 * late)));
      S = nrm(cross(F, U));
      U = cross(S, F);
    }
    let R = len(E);
    if (R < 1.36) {
      // Keep the camera outside the hole, with a defined direction at its exact center.
      E = mul(R > 1e-6 ? E : [1, 0, 0], 1.36 / (R > 1e-6 ? R : 1));
      R = len(E);
    }
    return { E, F, S, U, R, aspect, focal: focalFor(aspect) * (1 + (pick(this.Z, x) - 1) * w) };
  }

  bolt() {
    const s = this.s;
    const tail = Math.min(7, s) * Math.exp(-14 * Math.max(0, this.t - this.fly));
    // Emit oldest to newest so the trail order stays stable for presentation.
    const n = this.trail.length - 1;
    for (let i = 0; i <= n; i++) {
      const p = this.on(this.P, s - tail * (1 - i / n));
      // Reuse the trail vectors so updating the effect does not replace its shared buffer.
      this.trail[i][0] = p[0];
      this.trail[i][1] = p[1];
      this.trail[i][2] = p[2];
    }
    return { p: this.on(this.P, s), trail: this.trail };
  }
}