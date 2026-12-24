// The end of a won run, directed like a film.
import { mix, mix3, s01, soft, look } from './cards.js';
import { clamp, add } from './physics.js';

export const OPEN = .85;
export const MERGE = 4.6;
const SEED = .22, ASIDE = 1.2;
const MASS = .62, POW = .3, WIDE = 8.4, TURN = 1 - 1.5 * POW;

// Place a point by its polar angle, elevation, and radius.
const polar = (ang, lift, R) => [Math.cos(ang) * Math.cos(lift) * R, Math.sin(lift) * R, Math.sin(ang) * Math.cos(lift) * R];

export class Fall {
  // Save the death point and the camera orientation for the film.
  constructor(at, cam, still = false) {
    this.still = still;
    this.at = at.slice();
    this.ang = Math.atan2(cam.E[2], cam.E[0]);
    this.lift = Math.asin(clamp(cam.E[1] / cam.R, -1, 1));
    this.R = cam.R;
    const from = Math.atan2(at[2], at[0]) - this.ang;
    this.from = Math.atan2(Math.sin(from), Math.cos(from));
    this.side = this.from < 0 ? -1 : 1;
    this.a0 = this.ang + this.side * ASIDE;
    this.y0 = .5;
    this.sep = 6.6;
  }

  // Slide the dying eye toward the second hole's birth place.
  eye(f) {
    if (this.still) return this.at.slice();
    const k = soft(.08, OPEN, f), r0 = Math.hypot(this.at[0], this.at[2]);
    const r = mix(r0, this.sep, k), a = this.ang + mix(this.from, this.side * ASIDE, k);
    return [Math.cos(a) * r, mix(this.at[1], this.y0, k), Math.sin(a) * r];
  }

  // Describe the opening second hole at film time f.
  twin(f) {
    if (f < OPEN || f >= MERGE) return null;
    if (this.still) {
      const a = this.ang + 1.75;
      return { p: [Math.cos(a) * 6.4, 0, Math.sin(a) * 6.4], m: MASS, a: 1 };
    }
    const T = MERGE - OPEN, x = f - OPEN, go = x - .5 * (1 - Math.exp(-x / .5));
    const left = Math.max(1e-4, 1 - go / (T - .5));
    const distance = mix(this.sep, WIDE, soft(0, 1.3, x)) * left ** POW;
    const ang = this.a0 + 2.1 * (T - .5) / TURN * (1 - left ** TURN);
    return {
      p: [Math.cos(ang) * distance, this.y0 * s01(2.4, OPEN, f), Math.sin(ang) * distance],
      m: MASS,
      a: SEED + (1 - SEED) * s01(OPEN, OPEN + 1.1, f)
    };
  }

  // Ease the merged hole's mass toward its final weight.
  big(t) {
    if (this.still) return 1.12;
    return 1.12 + (MASS - .12) * Math.exp(-2.6 * t) * (.72 + .28 * Math.cos(15 * t)) + .05 * Math.exp(-1.5 * t) * Math.sin(15 * t);
  }

  // Return the gravitational well that guides loose splinters.
  well(f) {
    if (f >= MERGE) return { p: [0, 0, 0], v: [0, 0, 0], m: this.big(f - MERGE) };
    if (f < OPEN) {
      if (this.still || f <= .22) return null;
      return { p: this.eye(f), v: [0, 0, 0], m: .03 + .3 * s01(.22, .7, f) };
    }
    const a = this.twin(f), b = this.twin(Math.min(f + .02, MERGE - .001));
    if (!a || !b) return null;
    return {
      p: a.p,
      m: a.m * (.53 + .47 * a.a),
      v: [
        clamp((b.p[0] - a.p[0]) / .02, -30, 30),
        clamp((b.p[1] - a.p[1]) / .02, -30, 30),
        clamp((b.p[2] - a.p[2]) / .02, -30, 30)
      ]
    };
  }

  // Direct the camera from the player's seat into the merger.
  cam(f, cam) {
    const far = mix(1, 1.65, s01(1.25, .5, cam.aspect));
    if (this.still) {
      if (f < OPEN) return cam;
      return look(polar(this.ang, .42, 17 * far), [0, -1.5, 0], cam.aspect, cam.focal);
    }
    const k = soft(-.5, 2.3, f), t = f - MERGE, back = s01(.2, 3.4, f);
    const radius = mix(this.R, 17.5 * far, back) - 2.2 * s01(3.2, 4.6, f) + 1.6 * soft(0, 2, t);
    const E = polar(this.ang + .1 * f * k - .16 * k, mix(this.lift, .46, back) - .12 * soft(.1, 2, t), radius);
    const goal = look(E, [0, mix(0, -1.9, back), 0], cam.aspect, cam.focal);
    if (k >= 1) return goal;
    return look(goal.E, add(goal.E, mix3(cam.F, goal.F, k)), cam.aspect, cam.focal);
  }

  // Fade the picture to three quiet beats when motion is reduced.
  dim(f) {
    if (!this.still) return 1;
    if (f < OPEN) return 1 - s01(OPEN - .5, OPEN, f);
    if (f < MERGE) return s01(OPEN, OPEN + .7, f) * (1 - s01(MERGE - .6, MERGE, f));
    return s01(MERGE, MERGE + .7, f);
  }

  // Shape the world fields through the three stages of the fall.
  world(f, w) {
    const near = s01(2, MERGE, f), t = f - MERGE;
    w.quiet = mix(w.quiet, .35, s01(.2, 1.2, f));
    if (t < 0) {
      w.heat = mix(w.heat, .8, near);
      w.vault = mix(w.vault, .6, s01(.1, 1.1, f));
      w.lit = mix(w.lit, .75, s01(OPEN, 2, f));
      w.twin = this.twin(f);
      if (this.still) return w;
      w.waves = [];
      if (f > 2) for (let i = 0; i < 2; i++) {
        const y = ((f - 2) / .9 + i / 2) % 1;
        w.waves.push({ r: 3 + 9 * y, k: .3 * s01(2, 4.4, f) * (1 - y) * s01(0, .12, y) });
      }
      return w;
    }
    w.lit = .75;
    w.vault = mix(.6, 1, s01(0, .8, t));
    w.big = this.big(t);
    w.twin = null;
    if (this.still) {
      w.heat = .5;
      return w;
    }
    w.heat = mix(1, .45, s01(0, 2, t));
    w.waves = [
      { r: 3.2 + 9 * t, k: Math.exp(-.75 * t) },
      { r: 3.2 + 9 * Math.max(0, t - .38), k: t > .38 ? .6 * Math.exp(-.9 * (t - .38)) : 0 }
    ];
    w.blaze = Math.max(w.blaze || 0, .75 * s01(.05, .5, t) * Math.exp(-.3 * t));
    w.wave = t;
    return w;
  }
}