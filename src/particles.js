// Small, flat-array particle effects pulled into orbit by the hole.
import { projectFast } from './lines.js';

const TAU = Math.PI * 2;
const F = 8;
const G = 11;
const EMBER = 0;
const SHARD = 1;
const FEATHER = 2;
const WHITE = [1, .93, .78];
const at = [0, 0];
const to = [0, 0];
let seed = 1;

function rnd() {
  // One shared stream keeps the look deterministic across Sparks instances and clear().
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}

function fadeIn(d) {
  const t = Math.max(0, Math.min(1, (d - 2.5) / 3.5));
  return t * t * (3 - 2 * t);
}

export class Sparks {
  constructor(max = 1600) {
    this.max = max;
    this.q = new Float32Array(max * F);
    this.c = new Float32Array(max * G);
    this.head = 0;
    this.count = 0;
    this.rgb = [0, 0, 0];
  }

  clear() {
    this.q.fill(0);
    this.head = 0;
    this.count = 0;
  }

  add(x, y, z, vx, vy, vz, life, color, size, swirl, kind = EMBER, spin = 0, fade = 0) {
    const slot = this.head;
    const q = slot * F;
    const c = slot * G;
    // Advancing the ring overwrites the oldest spark once storage is full.
    this.head = (slot + 1) % this.max;
    this.count = Math.min(this.max, this.count + 1);

    this.q[q] = x;
    this.q[q + 1] = y;
    this.q[q + 2] = z;
    this.q[q + 3] = vx;
    this.q[q + 4] = vy;
    this.q[q + 5] = vz;
    this.q[q + 6] = 0;
    this.q[q + 7] = life;
    this.c[c] = color[0];
    this.c[c + 1] = color[1];
    this.c[c + 2] = color[2];
    this.c[c + 3] = size;
    this.c[c + 4] = swirl;
    this.c[c + 5] = kind;
    this.c[c + 6] = rnd() * TAU;
    this.c[c + 7] = spin;
    this.c[c + 8] = rnd() * TAU;
    this.c[c + 9] = rnd() * TAU;
    this.c[c + 10] = fade;
  }

  burst(at, color, n = 60, speed = 6, { swirl = 1 } = {}) {
    const great = n > 300;
    for (let k = 0; k < n; k++) {
      // Keep random draws in spec order; their sequence defines the seeded look.
      const u = 2 * rnd() - 1;
      const a = rnd() * TAU;
      const f = rnd();
      const big = rnd();
      const s = Math.sqrt(1 - u * u);
      const glass = k % 5 < 3;
      const dx = Math.cos(a) * s;
      const dz = Math.sin(a) * s;
      const v = speed * (.12 + 1.5 * f * f * f + .5 * f) * (glass ? .72 : 1);
      const life = great ? 1.6 + rnd() * rnd() * 3.6 : .9 + rnd() * rnd() * 1.8;
      const size = glass ? .1 + .3 * big * big * big : 1 + 1.7 * rnd() * rnd();
      const pieceSwirl = swirl * (.7 + .6 * rnd());
      const spin = (rnd() < .5 ? -1 : 1) * (3 + 9 * rnd());
      this.add(
        at[0] + .3 * dx, at[1] + .3 * u, at[2] + .3 * dz,
        dx * v, u * v, dz * v, life,
        glass && k % 9 === 0 ? WHITE : color,
        size, pieceSwirl, glass ? SHARD : EMBER, spin, great ? 0 : .55
      );
    }
  }

  shell(at, color, n = 60) {
    // One shared turn rotates the shell, so draw it before per-spark randomness.
    const turn = rnd() * TAU;
    for (let k = 0; k < n; k++) {
      const u = 1 - 2 * (k + .5) / n;
      const a = turn + k * 2.39996;
      const s = Math.sqrt(1 - u * u);
      const dx = Math.cos(a) * s;
      const dz = Math.sin(a) * s;
      this.add(
        at[0] + .5 * dx, at[1] + .5 * u, at[2] + .5 * dz,
        13 * dx, 13 * u, 13 * dz, .55 + .3 * rnd(), color, 1.25, .35
      );
    }
  }

  feathers(at, color, n = 16) {
    for (let k = 0; k < n; k++) {
      // Preserve draw order because each value consumes the shared random stream.
      const u = 1.6 * rnd() - .7;
      const a = (k + rnd()) / n * TAU;
      const s = Math.sqrt(Math.max(0, 1 - u * u));
      const v = 2.4 + 3.4 * rnd();
      const dx = Math.cos(a) * s;
      const dz = Math.sin(a) * s;
      const life = 2.6 + 1.8 * rnd();
      const size = .55 + .4 * rnd();
      const swirl = .22 + .14 * rnd();
      const spin = (rnd() < .5 ? -1 : 1) * (1.1 + 1.2 * rnd());
      this.add(
        at[0] + .7 * dx, at[1] + .7 * u, at[2] + .7 * dz,
        dx * v, u * v + .8, dz * v, life, color, size, swirl, FEATHER, spin
      );
    }
  }

  step(dt) {
    if (!(dt > 0)) return;
    dt = Math.min(dt, .1);
    while (dt > 0) {
      this.tick(Math.min(dt, .02));
      // Subtract a full fixed step so even a tiny positive remainder gets a tick.
      dt -= .02;
    }
  }

  tick(h) {
    for (let n = 0; n < this.count; n++) {
      // Simulation walks storage slots directly; head only selects add()'s write slot.
      const q = n * F;
      const c = n * G;
      const life = this.q[q + 7];
      if (life <= 0) continue;
      const age = this.q[q + 6] + h;
      this.q[q + 6] = age;
      if (age >= life) {
        this.q[q + 7] = 0;
        continue;
      }

      const x = this.q[q];
      const y = this.q[q + 1];
      const z = this.q[q + 2];
      const r = Math.sqrt(x * x + y * y + z * z);
      if (r < 1.06) {
        this.q[q + 7] = 0;
        continue;
      }

      const w = this.c[c + 4];
      const d = Math.sqrt(x * x + z * z) + .05;
      const v = 10.5 / Math.sqrt(r);
      const fall = -(.45 + 2.6 / r);
      const slow = Math.sqrt(1 - 1 / r);
      const grip = Math.min(1, w * h * 5.5 * Math.min(1, 1.4 * age));
      const air = 1 - h * (this.c[c + 5] === FEATHER ? 2.6 : 1.1);
      const g = -5 * w / (r * r * r) * h;
      const fx = -z / d * v + x / r * fall;
      const fy = y / r * fall - .9 * y;
      const fz = x / d * v + z / r * fall;
      let vx = this.q[q + 3] * air + x * g;
      let vy = this.q[q + 4] * air + y * g;
      let vz = this.q[q + 5] * air + z * g;
      vx += (fx - vx) * grip;
      vy += (fy - vy) * grip;
      vz += (fz - vz) * grip;
      this.q[q + 3] = vx;
      this.q[q + 4] = vy;
      this.q[q + 5] = vz;
      const move = h * slow;
      // Keep the double-precision sums through this tick; the arrays round on assignment.
      this.q[q] = x + vx * move;
      this.q[q + 1] = y + vy * move;
      this.q[q + 2] = z + vz * move;
    }
  }

  draw(L, near = 0) {
    const cam = L.cam;
    const E = cam.E;
    const foc = cam.focal;
    const o = this.rgb;
    for (let n = 0; n < this.count; n++) {
      // n is both the flat storage slot and the particle's draw-formula index.
      const q = n * F;
      const c = n * G;
      const life = this.q[q + 7];
      if (life <= 0) continue;
      const x = this.q[q];
      const y = this.q[q + 1];
      const z = this.q[q + 2];
      const age = this.q[q + 6];
      const t = age / life;
      const r = Math.sqrt(x * x + y * y + z * z);
      if (r < 1.03) continue;
      const hot = Math.max(0, 1 - 7 * age);
      const cool = t * t * t;
      const g = Math.sqrt(1 - 1 / r);
      const g3 = g * g * g;
      const cr = this.c[c];
      const cg = this.c[c + 1];
      const cb = this.c[c + 2];
      const peak = Math.max(cr, cg, cb);
      const w = .6 * hot;
      const end = Math.min(1, 2.2 * (1 - t));
      const kind = this.c[c + 5];
      const ember = kind === EMBER;
      const feather = kind === FEATHER;
      const lit = ember
        ? 2.7 * (1 + 1.2 * hot) * end * (.75 + .25 * Math.sin(7.3 * n + 23 * age))
        : 1.05 + 1.6 * hot;
      const burn = cool * peak;
      const dim = 1 - this.c[c + 10] * Math.min(1, 3.5 * Math.max(0, age - .3));
      const mixedR = (cr + (peak - cr) * w) * (1 - cool);
      const mixedG = (cg + (peak - cg) * w) * (1 - cool);
      const mixedB = (cb + (peak - cb) * w) * (1 - cool);
      o[0] = (mixedR + burn) * lit * (g * dim);
      o[1] = (mixedG + .26 * burn) * lit * (g3 * dim);
      o[2] = (mixedB + .05 * burn) * lit * (g3 * dim) * g * g;

      const size = this.c[c + 3];
      if (ember) {
        const tail = .075 * g;
        L.dash(x - this.q[q + 3] * tail, y - this.q[q + 4] * tail, z - this.q[q + 5] * tail,
          x, y, z, o, size * (1 - .4 * t), 1, .7);
        continue;
      }

      const dx = x - E[0];
      const dy = y - E[1];
      const dz = z - E[2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < 1.2) continue;
      const turn = this.c[c + 6] + this.c[c + 7] * age;
      const rock = feather ? .7 * Math.sin(turn) : turn;
      const a = this.c[c + 8];
      const b = this.c[c + 9] + rock;
      const sizePrime = Math.min(size * (feather ? 1 : 1 - .35 * t), (feather ? .1 : .24) * d / foc);
      const hx = Math.cos(b) * Math.cos(a) * sizePrime;
      const hy = Math.sin(b) * sizePrime;
      const hz = Math.cos(b) * Math.sin(a) * sizePrime;
      // Hidden points have no usable screen position.
      if (!projectFast(cam, x, y, z, at)) continue;
      if (r < 4.5) {
        if (!projectFast(cam, x + hx, y + hy, z + hz, to)) continue;
        if (Math.abs(to[0] - at[0]) + Math.abs(to[1] - at[1]) > .3) continue;
      } else {
        // Far away, the camera-plane projection avoids tracing the lens again.
        to[0] = at[0] + (hx * cam.S[0] + hy * cam.S[1] + hz * cam.S[2]) * (foc / d);
        to[1] = at[1] + (hx * cam.U[0] + hy * cam.U[1] + hz * cam.U[2]) * (foc / d);
      }
      const face = Math.cos(1.31 * turn + n);
      const fa = Math.abs(face);
      const px = sizePrime * foc / d;
      const wide = px * (feather ? .15 : .06 + .2 * fa);
      const al = end * (1 - near * (1 - fadeIn(d))) * (feather ? .95 : .9 + .5 * fa);
      const shine = fa > .96 ? 25 * (fa - .96) : 0;
      const ex = to[0] - at[0];
      const ey = to[1] - at[1];
      const len = Math.sqrt(ex * ex + ey * ey);
      const short = .3 * px;
      // Give near-zero projected axes a visible minimum length.
      if (len < short) {
        const m = len > 1e-5 ? short / len : 0;
        to[0] = at[0] + (m !== 0 ? ex * m : short);
        to[1] = at[1] + ey * m;
      }
      const S1 = feather ? Math.sin(this.c[c + 9]) + .5 * Math.sin(.7 * turn) : 0;
      const S2 = feather ? .3 * shine : shine * (1.4 + 2 * peak);
      L.push(at[0], at[1], to[0], to[1], wide, wide, this.c[c + 8], S1, o, S2, al, al, 0, feather ? 3 : 2);
    }
  }
}