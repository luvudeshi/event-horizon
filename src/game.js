import { camera, aimDir, stepBolt, refine, solve, solveRound, solveBehind, contact, headOn, project, seenDir, mouseFor, add, sub, mul, dot, len, nrm, cross, clamp, SPEED, STEP } from './physics.js';
import { HOUR, orbit as secondOrbit } from './twin.js';

export const TICK = 1 / 120;

export const ACTS = [
  { name: 'Shoot what you see', sub: 'Move to aim. Click to fire. Hold to slow time.', len: 15, bend: 1, trace: 1, assist: .034 },
  { name: 'Now the light lies', sub: 'Shots bend more than light. Trust the trace, not your eyes.', len: 28, bend: 1.7, trace: .85, assist: .014 },
  { name: 'You are not alone', sub: 'Hit the eye before it fires. Hold for a heavy shot that breaks shields.', len: 45, bend: 1.7, trace: .75, assist: .012 }
];

const DUEL = { name: 'Duel', sub: 'First to five hits.', len: 75, bend: 1.7, trace: .6, assist: .018 };
const DANCE = { name: 'Two holes', sub: 'Shoot between them.', len: 14, bend: 1.7, trace: 1.05, assist: .034 };
export const PERKS = { split: 'Three-way shot', blast: 'Every kill explodes', echo: 'Shots repeat', lens: 'Longer trace' };

const CARD = 2.1, PICK = 6, RELOAD = .28, BODY = .95, FULL = 8, MOST = 12, SLOW = .22, FREEZE = .05, HOLD = .18, FOCUS_TIME = 1.8;
const HEAVY_COST = .45, HEAVY_RAD = .4, FRONT = Math.cos(70 / 57.2958), REEL = 2.1, QUASAR = 7, BLAST = 2.6, CINE_GAP = 11, BOSS_HP = 8;
const SEATS = [.17, .52, .10], BOSS_RAD = [1.9, 1.7], FORM_HP = 5, FORM_SAFE = 2.1, FORM_REEL = .5, FORM_LEFT = 16;
const FEATHER = { charge: 2.4, gap: .22, life: 1.9, rad: .9, heavy: 1.4, near: 3, pts: 120, back: .35 }, RINGS = [3.6, 4.6, 6.4];
const DIVE = { first: 7, again: 12, fold: 1.1, wait: 3.8, lunge: 1.25, r: 4.6, pts: 1500, near: .21, far: .48, way: [.37, .395, .42] };
const TALL = { wide: .17, mid: .1, roll: 1.2 };
const LIT = [[.4, .1], [.86, .03], [1.06, .035]];
const KIND = {
  drifter: { rad: .68, pts: 100 }, volatile: { rad: .74, pts: 120 }, warden: { rad: .9, pts: 200 },
  comet: { rad: .76, pts: 400 }, diver: { rad: .7, pts: 220 }, perk: { rad: 1.1, pts: 0 }, boss: { rad: BOSS_RAD[0], pts: 500 },
  bead: { rad: .62, pts: 130 }, bell: { rad: 1.25, pts: 900 }, plume: { rad: .72, pts: 150 }
};

export function rng(seed) {
  // Keep the rules replayable from a single seed.
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function orbPos(o, t) {
  const a = o.a + o.w * t, x = Math.cos(a) * o.r, z = Math.sin(a) * o.r;
  const y = z * Math.sin(o.inc), w = z * Math.cos(o.inc);
  return [x * Math.cos(o.node) - w * Math.sin(o.node), y, x * Math.sin(o.node) + w * Math.cos(o.node)];
}

const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const angle = (a, b) => Math.acos(clamp(dot(a, b), -1, 1));

export class Game {
  constructor({ seed = 1, mode = 'solo' } = {}) {
    this.mode = mode;
    this.rand = rng(seed);
    this.t = 0;
    this.ids = 0;
    this.rate = 1;
    this.stop = 0;
    this.stopped = -9;
    this.act = -1;
    this.phase = 'act';
    this.card = 0;
    this.left = 0;
    this.events = [];
    this.bolts = [];
    this.things = [];
    this.paths = [];
    this.echoes = [];
    this.fuses = [];
    this.boss = null;
    this.nova = 0;
    this.over = false;
    this.winner = -1;
    this.heat = 0;
    this.quasar = 0;
    this.lastCine = -99;
    this.wave = 0;
    this.gap = 0;
    this.rise = { from: .17, to: .17, t0: 0, dur: 1 };
    this.rings = [];
    this.shown = 0;
    this.lit = 0;
    this.fall = null;
    this.roll = null;
    this.first = null;
    this.hold = 0;
    this.still = false;
    this.gentle = false;
    this.a2 = 0;
    this.danced = 0;
    this.passed = false;
    this.danceStarted = false;
    this.merged = false;
    this.mergeAt = null;
    const player = (ang, lift) => ({
      ang, lift, mx: 0, my: 0, aspect: 1.7, cool: 0, score: 0, combo: 0, mult: 1, best: 0,
      hp: mode === 'duel' ? 5 : 3, shots: 0, hits: 0, bent: 0, hurt: 0,
      focus: mode === 'duel' ? 0 : 1, charge: 0, focusing: false, perks: [], kills: 0,
      down: false, held: 0, last: null
    });
    this.players = mode === 'duel' ? [player(0, .15), player(Math.PI, -.15)] : [player(.4, .17)];
    this.nextAct();
  }

  emit(type, data = {}) {
    this.events.push({ type, ...data });
    if (this.events.length > 600) this.events.splice(0, 200);
  }

  drain() { const events = this.events; this.events = []; return events; }

  setRules() {
    const A = this.fall !== null ? DANCE : this.mode === 'duel' ? DUEL : ACTS[clamp(this.act, 0, 2)];
    const lens = this.players[0].perks.includes('lens');
    this.rules = { ...A, trace: A.trace * (lens ? 1.4 : 1), assist: A.assist + (lens ? .014 : 0) };
  }

  angAt(i, t) {
    const p = this.players[i];
    if (this.mode !== 'duel') return p.ang + .05 * t;
    const sway = .32 * Math.sin(t * .43);
    return p.ang + (i === 0 ? sway : -sway);
  }

  liftAt(i, t = this.t) {
    if (this.mode === 'duel') return this.players[i].lift;
    const r = this.rise;
    return r.from + (r.to - r.from) * smooth((t - r.t0) / r.dur);
  }

  zoom(t = this.t) {
    const aspect = this.players[0].aspect;
    if (this.fall === null || aspect >= 1.6) return 1;
    const f = this.fall + t - this.t;
    return 1 - (aspect < .7 ? TALL.wide : TALL.mid) * smooth((f - .3) / 1.7) * (1 - smooth((f - HOUR.merge) / 1.5));
  }

  cam(i, t = this.t) {
    const p = this.players[i];
    const cam = camera(this.angAt(i, t), this.liftAt(i, t), p.mx, p.my, p.aspect);
    cam.focal *= this.zoom(t);
    return cam;
  }

  posOf(i, t = this.t) {
    return camera(this.angAt(i, t), this.liftAt(i, t)).E;
  }

  second(t = this.t) {
    if (this.fall === null) return null;
    const f = this.fall + t - this.t;
    if (f < HOUR.open || f >= HOUR.merge) return null;
    return secondOrbit(f, this.a2, this.gentle, undefined, this.roll);
  }

  pullers(t0 = this.t) {
    if (this.fall === null) return null;
    const cache = [], fall = this.fall, now = this.t;
    return u => {
      const step = Math.round(u / STEP);
      if (cache[step] !== undefined) return cache[step];
      const f = fall + t0 - now + step * STEP, q = f >= HOUR.open && f < HOUR.merge ? secondOrbit(f, this.a2, this.gentle, undefined, this.roll) : null;
      const value = q ? { p: q.p, m: q.m * q.a } : null;
      cache[step] = value;
      return cache[step];
    };
  }

  get dance() { return this.fall !== null && HOUR.go <= this.fall && this.fall < HOUR.merge && !this.over; }

  seat(t) {
    const a = this.angAt(0, t), l = this.liftAt(0, t);
    const n = [-Math.cos(a) * Math.cos(l), -Math.sin(l), -Math.sin(a) * Math.cos(l)];
    const s = nrm(cross(n, [0, 1, 0])), u = cross(s, n);
    return { n, s, u };
  }

  at(o, t = this.t) {
    const age = t - o.born;
    if (o.type === 'drifter' && o.first) {
      const { n, s, u } = this.seat(t);
      return add(add(mul(n, -6), s, .32 * Math.sin(age * .8)), u, .22 * Math.sin(age * 1.1));
    }
    if (o.type === 'drifter' && o.near) {
      const { n, s, u } = this.seat(t), wide = this.players[0].aspect < .7 ? 1.9 : 2.7;
      return add(add(mul(n, -6.8), s, o.near * wide + .3 * Math.sin(age * .8)), u, o.up + .3 * Math.sin(age * 1.1));
    }
    if (o.type === 'bell') {
      const { n, s, u } = this.seat(t);
      return add(add(mul(s, o.side * 4.7 + .45 * Math.sin(age * .9)), u, 1.9 + 4 * (1 - smooth(age / .8))), n, -.5);
    }
    if (o.type === 'drifter' && o.bell) {
      const { s, u } = this.seat(t), q = this.at(o.bell, t), f = o.a + o.w * age;
      return add(add(q, s, Math.cos(f) * 2.1), u, Math.sin(f) * 1.9);
    }
    if (o.type === 'warden') {
      const { n, s, u } = this.seat(t), off = o.off + o.sway * Math.sin(age * o.w), f = o.a + o.spin * age, k = Math.sin(off) * o.r;
      return add(add(mul(n, Math.cos(off) * o.r), s, Math.cos(f) * k), u, Math.sin(f) * k);
    }
    if (o.type === 'perk') {
      const { n, s, u } = this.seat(t);
      return add(add(mul(s, o.side * 5.2), n, -1.5), u, .3 * Math.sin(age * 2 + o.side));
    }
    if (o.type === 'comet') {
      const k = clamp(age / o.life, 0, 1) * 2 - 1, r = o.r + (14.5 - o.r) * k * k, a = 1.95 * k * o.side;
      return add(mul(o.m, Math.cos(a) * r), o.s, Math.sin(a) * r);
    }
    if (o.moon) {
      const q = this.second(t) || this.mergeAt || secondOrbit(HOUR.merge - 1e-6, this.a2, this.gentle, undefined, this.roll);
      return add(q.p, orbPos(o, age));
    }
    if (o.type === 'diver' || o.type === 'plume') {
      const k = clamp(age / o.life, 0, 1), r = 1 + (o.r - 1) * (1 - k ** 1.7), a = o.a + o.w * (1.6 * k + 5 * k ** 3);
      return orbPos({ ...o, r, a, w: 0 }, 0);
    }
    return orbPos(o, age);
  }

  bossParams(t) {
    const m = this.boss.move, k = t - m.t0;
    let q;
    if (m.kind === 0) q = [m.c + .28 * Math.sin(t * .8 + m.ph), 9, 1.5 * Math.sin(t * .8 + m.ph)];
    else if (m.kind === 1) q = [m.c + .14 * Math.sin(t * .5 + m.ph), 3.9, .8 * Math.sin(t * .6 + m.ph)];
    else if (m.kind === 2) q = [m.c + .36 * Math.sin(k * .9), 5 + .4 * Math.sin(k * .6), 1.1 + .75 * Math.sin(k * 1.3 + 1)];
    else if (m.kind === 3) q = [m.s[0] + m.dir * .85 * k, 4.8, 1.3 * Math.sin(k * 1.4)];
    else if (m.kind === 4) q = [.07 * Math.sin(k * 1.3), DIVE.r, -DIVE.r * Math.tan(this.liftAt(0, t)) + .22 * Math.sin(k * 1.7)];
    else q = [m.dir * (Math.PI - .4), 7.6, 1.1];
    if (k >= m.dur) return q;
    const w = smooth(k / m.dur), glide = m.dur * (1 - Math.exp(-Math.max(0, k) / m.dur));
    return q.map((x, i) => (m.s[i] + m.v[i] * glide) * (1 - w) + x * w);
  }

  bossAt(t = this.t) {
    if (!this.boss) return null;
    if (this.boss.fell) return this.boss.fell.slice();
    const [o, r, y] = this.bossParams(t), a = this.angAt(0, t) + Math.PI + o;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  }

  bossMove(kind, dur, dir) {
    const s = this.bossParams(this.t), e = this.bossParams(this.t + .01), side = s[0] > 0 ? -1 : 1;
    const fixed = dir !== undefined;
    this.boss.move = {
      kind, dur, t0: this.t, s, v: s.map((x, i) => (e[i] - x) / .01), ph: fixed ? 0 : this.rand() * 6,
      dir: fixed ? dir : this.rand() < .5 ? -1 : 1,
      c: fixed ? 0 : kind === 2 ? (s[0] > 0 ? Math.PI : -Math.PI) : side * (kind !== 0 ? .95 : .8 + this.rand() * .3)
    };
  }

  nextAct() {
    if (this.mode === 'duel' && this.act >= 0) { this.finish(); return; }
    this.act++;
    this.phase = 'act';
    this.setRules();
    for (const p of this.players) this.unfocus(p);
    this.card = CARD;
    this.left = this.rules.len;
    this.wave = 0;
    this.gap = 0;
    this.shown = 0;
    this.first = null;
    this.hold = 0;
    if (this.mode !== 'duel') this.rise = { from: this.liftAt(0, this.t), to: SEATS[clamp(this.act, 0, 2)], t0: this.t, dur: CARD };
    this.clear();
    if (this.mode !== 'duel') {
      if (this.act === 2) {
        const c = this.rand() < .5 ? .6 : -.6;
        this.boss = {
          hp: BOSS_HP, max: BOSS_HP, phase: 0, form: 0, charge: 0, flash: 0, shield: 0, open: 0, guard: 0,
          safe: 0, volley: 0, next: 0, cracks: 0, spin: this.rand() * 6,
          move: { kind: 0, dur: 2.6, t0: this.t, s: [c * 2, 19, 5], v: [0, 0, 0], ph: this.rand() * 6, dir: 1, c },
          dive: null, dives: 0, calm: 0
        };
      }
      if (this.act === 0) {
        this.first = this.put('drifter', { first: true, rad: 1.15 });
        this.hold = 3.5;
      } else this.spawnWave();
    }
    this.emit('act', { act: this.act, name: this.rules.name, sub: this.rules.sub });
  }

  endAct() {
    this.emit('timeup');
    if (this.mode === 'duel' || this.act >= 2) { this.finish(); return; }
    const pool = Object.keys(PERKS).filter(k => !this.players[0].perks.includes(k)), options = [];
    for (let i = 0; i < 2; i++) options.push(pool.splice(Math.floor(this.rand() * pool.length), 1)[0]);
    this.phase = 'pick';
    this.left = PICK;
    this.clear();
    for (let i = 0; i < options.length; i++) this.put('perk', { perk: options[i], label: options[i], side: i === 0 ? -1 : 1 });
    this.emit('pick', { options });
  }

  takePerk(perk, i = 0) {
    this.players[i].perks.push(perk);
    this.emit('perk', { i, perk });
    this.nextAct();
  }

  clear() {
    for (const o of this.things) if (o.flash === 0) o.flash = .5;
    this.fuses = [];
    for (const ring of this.rings) if (ring.gone === null) ring.gone = this.t;
  }

  finish() {
    if (this.over) return;
    this.over = true;
    this.phase = 'over';
    this.left = 0;
    this.card = 0;
    for (const b of this.bolts) this.keep(b);
    this.bolts = [];
    this.things = [];
    this.echoes = [];
    this.fuses = [];
    this.rings = [];
    for (const p of this.players) this.unfocus(p);
    if (this.quasar !== 0) {
      this.quasar = 0;
      this.heat = .35;
      this.emit('heat', { quasar: false });
    }
    this.winner = this.mode === 'duel' ? (this.players[0].hp === this.players[1].hp ? -1 : this.players[0].hp > this.players[1].hp ? 0 : 1) : this.boss && this.boss.hp <= 0 ? 0 : -1;
    this.emit('over', { winner: this.winner });
  }

  live() { return this.things.filter(o => !o.flash); }

  put(type, o = {}) {
    const thing = { id: ++this.ids, type, rad: KIND[type].rad, flash: 0, born: this.t, shield: type === 'warden' ? 1 : 0, ...o };
    this.things.push(thing);
    return thing;
  }

  orbit(near, far, room = 1.9) {
    const t1 = this.t + this.card, others = this.live().map(o => this.at(o, t1));
    const hard = 1 + .6 * (1 - clamp(this.left / this.rules.len, 0, 1)) + .2 * this.act;
    const views = [];
    for (const age of [0, 1.2, 2.4, 3.6, 4.8]) {
      const t = t1 + age, ang = this.angAt(0, t), lift = this.liftAt(0, t), cam = this.fall !== null ? camera(ang, lift, 0, 0, this.players[0].aspect) : camera(ang, lift);
      if (this.fall !== null) cam.focal *= this.zoom(t);
      const eye = this.boss && this.boss.form === 1 ? project(cam, this.bossAt(t)) : null;
      views.push({ cam, eye });
    }
    let best, low = Infinity;
    // Bound the search so a crowded scene can never stall a spawn.
    for (let i = 0; i < (this.fall !== null ? 40 : 24); i++) {
      const o = {
        r: near + this.rand() * (far - near), a: this.rand() * 6.283,
        w: (.09 + this.rand() * .1) * hard * (this.rand() < .5 ? -1 : 1),
        inc: (this.rand() - .5) * 1.5, node: this.rand() * 6.283
      };
      let bad = others.some(x => len(sub(x, orbPos(o, this.card))) < room) ? 3 : 0;
      for (let j = 0; j < views.length; j++) {
        const { cam, eye } = views[j], t = t1 + j * 1.2, p = orbPos(o, this.card + j * 1.2);
        if (this.fault(cam, p, eye, t)) bad += j === 0 ? 3 : 1;
      }
      if (bad < low) { best = o; low = bad; }
      if (bad === 0) return o;
    }
    return best;
  }

  fault(cam, p, eye = null, t = this.t) {
    const q = project(cam, p);
    const two = this.second(t), E = cam.E;
    const across = this.fall === null ? 1.4 : Math.min(1.4, cam.aspect * .94 - .05);
    const hidden = two && (len(sub(p, two.p)) < 2.8 || (() => {
      const line = sub(two.p, E), d = sub(p, E), w = dot(d, line) / dot(line, line);
      return w > 1 && len(sub(d, mul(line, w))) < 2.9 * two.m;
    })());
    return q === null || Math.abs(q[0]) > across || q[1] > .8 || q[1] < -.78 || q[1] > .56 && Math.abs(q[0]) < .42 || hidden ||
      dot(p, cam.E) < -.95 * len(p) * cam.R || len(sub(p, cam.E)) < 5 || eye !== null && Math.hypot(q[0] - eye[0], q[1] - eye[1]) < .46;
  }

  drifters(n) {
    for (let k = 0; k < n && this.room(); k++) {
      this.put('drifter', this.orbit(this.act === 0 ? 5 : 4.4, this.act === 0 ? 7.6 : 8));
    }
  }

  cluster(n, hearts = 1) {
    if (this.free() < 1) return;
    const o = this.orbit(5.2, 6.4, 3);
    this.put('volatile', o);
    if (hearts > 1 && this.free() > 0) this.put('volatile', { ...o, a: o.a + 3 / o.r });
    let placed = 0;
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0]]) {
      if (placed >= n || !this.room()) break;
      if (hearts > 1 && x === 2) continue;
      this.put('drifter', { ...o, a: o.a + x * 1.5 / o.r, r: o.r + y * 1.5 });
      placed++;
    }
  }

  warden() {
    if (this.free() < 1) return;
    const others = this.live().filter(o => o.type === 'warden');
    if (others.length > 1) return;
    const other = others[0];
    this.put('warden', {
      r: 3 + this.rand() * .8, off: .42 + this.rand() * .18, sway: .14, w: .5 + this.rand() * .4,
      spin: other ? other.spin : this.rand() < .5 ? -.12 : .12,
      a: other ? other.a + other.spin * (this.t - other.born) + Math.PI : this.rand() * 6.283
    });
  }

  comet() {
    if (this.free() < 1) return;
    const { n, s, u } = this.seat(this.t), up = this.rand() < .7 ? .7 : -.8;
    this.put('comet', {
      r: 5 + this.rand(), life: 5.2, side: this.rand() < .5 ? -1 : 1,
      m: add(mul(n, Math.cos(up)), u, Math.sin(up)), s
    });
  }

  diver() {
    if (this.free() < 1) return;
    const o = this.orbit(7, 8);
    this.put('diver', { ...o, w: Math.sign(o.w), life: 7, inc: o.inc * .7 });
  }

  small() { return this.live().filter(o => o.type !== 'bead' && o.type !== 'bell'); }

  room() {
    const live = this.live(), beads = live.filter(o => o.type === 'bead').length;
    return this.free() > 0 && this.small().length < FULL - Math.ceil(beads / 2) - (live.some(o => o.type === 'bell') ? 1 : 0);
  }

  bell() {
    const side = this.rand() < .5 ? -1 : 1, o = this.put('bell', { hits: 3, rung: 9, side });
    for (let k = 0; k < 3; k++) this.put('drifter', { bell: o, a: k * 2 * Math.PI / 3, w: .8 * side });
  }

  rosary() {
    const orbit = { r: 5.6, a: this.rand() * 6.283, w: .13 * (this.rand() < .5 ? -1 : 1), inc: (this.rand() - .5) * .3, node: this.rand() * 6.283 };
    const ring = {
      id: ++this.ids, left: 6, born: this.t, gone: null, orbit,
      pts: t => Array.from({ length: 6 }, (_, k) => orbPos({ ...orbit, a: orbit.a + k * Math.PI / 3 }, t - ring.born))
    };
    this.rings.push(ring);
    for (let k = 0; k < 6; k++) this.put('bead', { ...orbit, a: orbit.a + k * Math.PI / 3, ring: ring.id, k });
  }

  pieces() {
    if (this.act === 0 && this.shown === 0 && this.left <= 9 && this.free() >= 4) {
      this.shown = 1;
      this.bell();
    } else if (this.act === 1 && this.shown === 0 && this.left <= 23 && this.free() >= 6) {
      this.shown = 1;
      this.rosary();
    } else if (this.act === 1 && this.shown === 1 && this.left <= 12 && this.left > 5 && this.free() >= 4 && !this.live().some(o => o.type === 'bead')) {
      this.shown = 2;
      this.bell();
    }
  }

  free() { return MOST - this.things.length - (this.boss && this.boss.hp > 0 ? 1 : 0); }

  spawnWave() {
    const n = this.wave++;
    if (this.act === 0) {
      switch (n % 5) {
        case 0: this.drifters(3); break;
        case 1: this.cluster(3); break;
        case 2: this.comet(); this.drifters(2); break;
        case 3: this.cluster(4); break;
        case 4: this.drifters(4); break;
      }
    } else if (this.act === 1) {
      switch (n % 8) {
        case 0: this.warden(); this.drifters(3); break;
        case 1: this.cluster(4); break;
        case 2: this.diver(); this.drifters(2); break;
        case 3: this.warden(); this.cluster(2); break;
        case 4: this.comet(); this.drifters(3); break;
        case 5: this.cluster(4, 2); break;
        case 6: this.diver(); this.warden(); this.drifters(1); break;
        case 7: this.warden(); this.warden(); this.cluster(3); break;
      }
    } else if (this.boss && this.boss.form === 1) {
      if (n % 3 === 1) this.comet();
      else this.drifters(1);
    } else if (this.boss && this.boss.phase === 1) {
      if (n % 2) this.cluster(2);
      else { this.drifters(2); this.diver(); }
    } else if (n % 4 === 2 && !this.diveSoon()) {
      this.comet(); this.drifters(1);
    } else this.drifters(2);
  }

  diveSoon() {
    const B = this.boss;
    return !!B && B.form === 0 && B.dives < 2 && B.calm > (B.dives ? DIVE.again : DIVE.first) - 5.2;
  }

  spawnTick(dt) {
    if (this.boss?.dive) return;
    if (this.first && this.first.flash === 0 && this.hold > 0) { this.hold -= dt; return; }
    const n = this.small().length, u = 1 - this.left / this.rules.len;
    this.gap += dt;
    const wait = this.act === 2 ? this.boss && this.boss.form === 1 ? n < 1 ? 1.6 : n < 2 ? 5 : 99 : n < 1 ? 1.1 : n < 2 ? 3 : n < 5 ? 7 : 99 : n < 1 ? .3 : n < 3 ? 1.1 - .5 * u : n < 6 ? 6 - 2.2 * u : 99;
    if (this.gap >= wait) { this.gap = 0; this.spawnWave(); }
    this.pieces();
  }

  danceRoom() { return this.things.length < 8 && this.live().length < 7; }

  dancePut(type, o) {
    return this.danceRoom() ? this.put(type, o) : null;
  }

  danceDrifters(n) {
    for (let k = 0; k < n && this.danceRoom(); k++) this.dancePut('drifter', this.orbit(4.6, 7.8));
  }

  danceCluster(n) {
    if (!this.danceRoom()) return;
    const o = this.orbit(5.2, 6.4, 3);
    this.dancePut('volatile', o);
    let placed = 0;
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0]]) {
      if (placed >= n || !this.danceRoom()) break;
      this.dancePut('drifter', { ...o, a: o.a + x * 1.5 / o.r, r: o.r + y * 1.5 });
      placed++;
    }
  }

  danceMoon() {
    this.dancePut('drifter', {
      moon: true, r: 2.6, a: this.rand() * 6.283, w: this.rand() < .5 ? -1.3 : 1.3,
      inc: (this.rand() - .5), node: this.rand() * 6.283
    });
  }

  danceNear(side) {
    // Keep at most one near rose on each side so both remain readable.
    if (this.live().some(o => o.near === side)) return;
    this.dancePut('drifter', { near: side, up: (this.rand() - .5) * 1.6 });
  }

  dancePlume() {
    if (!this.danceRoom()) return;
    const o = this.orbit(7, 8);
    this.dancePut('plume', { ...o, w: Math.sign(o.w), life: 6.5, inc: o.inc * .7 });
  }

  danceComet() {
    if (!this.danceRoom()) return;
    const { n, s, u } = this.seat(this.t), up = this.rand() < .7 ? .7 : -.8, tall = this.players[0].aspect < .7;
    this.dancePut('comet', {
      r: 5 + this.rand(), life: 5.2, side: this.rand() < .5 ? -1 : 1,
      m: add(mul(n, Math.cos(up)), tall ? s : u, tall ? .3 * Math.sin(up) : Math.sin(up)), s: tall ? u : s
    });
  }

  danceWave() {
    const side = this.rand() < .5 ? -1 : 1, n = this.wave++ % 6;
    if (n === 0) { this.danceNear(1); this.danceNear(-1); this.danceMoon(); this.danceDrifters(1); }
    else if (n === 1) { this.danceCluster(3); this.danceNear(side); }
    else if (n === 2) { this.danceComet(); this.dancePlume(); this.dancePlume(); this.danceNear(side); }
    else if (n === 3) { this.danceMoon(); this.danceNear(side); this.danceDrifters(1); }
    else if (n === 4) { this.dancePlume(); this.dancePlume(); this.danceNear(side); }
    else { this.danceNear(side); this.danceDrifters(1); this.danceComet(); }
  }

  danceTick(dt) {
    this.left = Math.max(0, HOUR.merge - this.fall);
    for (const o of this.live()) if (this.eaten(o, this.t)) {
      const at = this.at(o);
      o.flash = -1;
      this.emit('swallow', { owner: -1, at });
    }
    if (this.left <= 1.6) return;
    if (!this.danceStarted) {
      this.danceStarted = true;
      this.gap = 0;
      this.danceWave();
      return;
    }
    this.gap += dt;
    const n = this.live().length, wait = n < 1 ? .2 : n < 3 ? .7 : n < 5 ? 1.6 : Infinity;
    if (this.gap >= wait && this.danceRoom()) {
      this.gap = 0;
      this.danceWave();
    }
  }

  eaten(o, t) {
    const at = this.at(o, t), two = this.second(t);
    return o.type !== 'plume' && len(at) < 1.2 || !!two && !o.moon && len(sub(at, two.p)) < 1.1 * two.m;
  }

  lasts(o, u) {
    if (this.fall === null || this.fall + u > HOUR.merge - .05 || o.life !== undefined && this.t + u - o.born >= o.life) return false;
    for (let t = 0; t < u; t += .1) if (this.eaten(o, this.t + t)) return false;
    return !this.eaten(o, this.t + u);
  }

  targets(i) {
    // Future-time positions keep aiming and predictions aligned.
    const t0 = this.t;
    if (this.mode === 'duel') return [{ kind: 'player', type: 'player', i: 1 - i, rad: BODY, at: u => this.posOf(1 - i, t0 + u) }];
    const targets = [];
    for (const o of this.things) if (this.hittable(o)) targets.push({ kind: o.type, type: o.type, thing: o, rad: o.rad, shield: o.shield, at: u => this.at(o, t0 + u) });
    if (this.bossOpen() && this.boss.safe <= .5) {
      const dive = this.boss.dive;
      const target = { kind: 'boss', type: 'boss', rad: this.bossRad(), shield: this.boss.shield, from: this.boss.safe, at: u => this.bossAt(t0 + u) };
      if (this.bossHides()) {
        target.round = true;
        target.aim = u => {
          const at = this.bossAt(t0 + u);
          return add(at, nrm(cross(at, [0, 1, 0])), 1.6);
        };
      }
      targets.push(target);
    }
    for (const b of this.bolts) if (b.feather && !b.dead && b.fly.life - (this.t - b.fly.t0) > .1) {
      targets.push({ kind: 'feather', type: 'bolt', thing: b, rad: FEATHER.rad, at: u => this.featherAt(b, t0 + u) });
    }
    return targets;
  }

  bossRad() { return this.boss ? BOSS_RAD[this.boss.form] : 0; }

  bossOpen() { return !!this.boss && this.boss.hp > 0 && this.card <= 0 && this.fall === null; }

  bossHides() {
    const d = this.boss?.dive;
    return !!d && this.boss.form === 0 && d.t > DIVE.fold * .7 && d.t < DIVE.fold + DIVE.wait;
  }

  hittable(o) { return o.flash === 0 && (o.type !== 'perk' || this.t > o.born + .4); }

  aim(i, mx, my) {
    if (!Number.isFinite(mx) || !Number.isFinite(my)) return;
    this.players[i].mx = clamp(mx, -1, 1);
    this.players[i].my = clamp(my, -1, 1);
  }

  isBlocked(T, c, heavy) {
    return T.shield > 0 && !heavy && headOn(c.v, T.at(c.t), this.posOf(0, this.t + c.t)) > FRONT;
  }

  assist(i, from, dir, heavy) {
    const bend = this.rules.bend, grow = heavy ? HEAVY_RAD : 0;
    const two = this.fall === null ? null : this.pullers(this.t);
    const most = this.rules.assist * (heavy ? 1.3 : 1);
    let best = null, cost = most;
    const offer = (d, c) => { if (c < cost) { cost = c; best = d; } };
    for (const T of this.targets(i)) {
      const late = c => c && (!(T.from > 0) || c.t > T.from);
      const valid = c => late(c) && (this.fall === null || !T.thing || this.lasts(T.thing, c.t));
      const c = contact(from, dir, bend, T.at, (T.rad + grow) * .92, 2.6, two);
      if (valid(c) && !this.isBlocked(T, c, heavy)) return dir;
      if (T.round) {
        const d = c ? null : this.round(from, dir, bend, T, grow);
        if (d) offer(d, most * .5);
        continue;
      }
      const s = refine(from, dir, bend, T.at, 5, T.rad * .5, two), a = angle(s.dir, dir);
      if (s.dist < T.rad && a < cost) {
        if (this.fall !== null || T.from > 0) {
          const meeting = contact(from, s.dir, bend, T.at, T.rad + grow, 2.6, two);
          if (!valid(meeting)) continue;
        }
        if (T.shield > 0 && !heavy) {
          const k = contact(from, s.dir, bend, T.at, T.rad, 2.6, two);
          if (valid(k) && this.isBlocked(T, k, heavy)) offer(s.dir, cost * .999);
          else offer(s.dir, a);
        } else offer(s.dir, a);
      }
      if (T.shield > 0 && !heavy) {
        const n = nrm(mul(from, -1)), e = nrm(add(dir, n, -dot(dir, n)));
        for (const k of [.35, -.35, .7, -.7, 1, -1]) {
          const d = nrm(add(dir, e, k * this.rules.assist)), q = contact(from, d, bend, T.at, T.rad * .95, 2.6, two);
          if (valid(q) && !this.isBlocked(T, q, heavy)) offer(d, Math.abs(k) * this.rules.assist * .99);
        }
      }
    }
    return best || dir;
  }

  // While the seraph hides, turn a shot at its flames out to the way round the hole that meets it.
  round(from, dir, bend, T, grow) {
    const n = nrm(mul(from, -1)), x = angle(dir, n);
    if (x < DIVE.near || x > DIVE.far) return null;
    const e = nrm(add(dir, n, -dot(dir, n)));
    for (const w of x < DIVE.way[1] ? DIVE.way : DIVE.way.slice().reverse()) {
      const d = add(mul(n, Math.cos(w)), e, Math.sin(w));
      if (contact(from, d, bend, T.at, (T.rad + grow) * .95)) return d;
    }
    return null;
  }

  press(i) {
    if (this.fall !== null && !this.dance) return false;
    if (this.mode === 'solo' && this.act === 0 && this.card > 0 && this.card < CARD - .5) {
      this.card = 0;
      this.emit('go', { early: true });
    }
    const ok = this.fire(i), p = this.players[i];
    if (!p.down) {
      p.down = true;
      p.held = 0;
      if (!ok) p.last = null;
    }
    return ok;
  }

  release(i) {
    const p = this.players[i];
    p.down = false;
    p.held = 0;
    if (!p.focusing) return false;
    p.focus = Math.max(0, p.focus - Math.max(0, HEAVY_COST - p.spent));
    this.unfocus(p);
    return this.fire(i, true);
  }

  unfocus(p) {
    if (p.focusing) {
      p.focusing = false;
      p.charge = 0;
      this.emit('focus', { on: false });
    }
  }

  fire(i, heavy = false) {
    const p = this.players[i];
    if (this.over || this.fall !== null && !this.dance || this.card > 0 || p.cool > 0 && !heavy) return false;
    p.cool = RELOAD;
    const pick = this.phase === 'pick', vol = { live: 0, hit: false, free: pick, boss: false };
    p.last = vol;
    if (!pick) p.shots++;
    this.volley(i, heavy, vol);
    if (p.perks.includes('echo')) {
      vol.live++;
      this.echoes.push({ t: this.t + .18, i, vol });
    }
    return true;
  }

  volley(i, heavy, vol, echo = false) {
    const c = this.cam(i), p = this.players[i], dir = this.assist(i, c.E, aimDir(c, p.mx, p.my), heavy);
    this.shoot(c.E, dir, i, heavy, vol, c.U);
    if (p.perks.includes('split')) for (const k of [-.06, .06]) this.shoot(c.E, nrm(add(dir, c.S, k)), i, false, vol, c.U);
    this.emit('fire', { owner: i, heavy, echo, at: c.E });
  }

  shoot(from, dir, owner, heavy = false, vol = null, up = [0, 1, 0]) {
    if (vol) vol.live++;
    const b = {
      id: ++this.ids, owner, heavy, vol, up, t: 0, t0: this.t, rem: 0, n: 0, bent: 0, kills: 0,
      p: from.slice(), v: mul(dir, SPEED), path: [from.slice()], sim: { p: from.slice(), v: mul(dir, SPEED) }
    };
    if (owner === 0 && this.bossHides()) b.due = !!contact(from, dir, this.rules.bend, u => this.bossAt(this.t + u), this.bossRad() + (heavy ? HEAVY_RAD : 0));
    this.bolts.push(b);
    return b;
  }

  trace(i) {
    const c = this.cam(i), p = this.players[i], raw = aimDir(c, p.mx, p.my);
    const T = this.targets(i), heavy = p.focusing, hiding = this.bossHides(), pts = [], two = this.fall === null ? null : this.pullers(this.t);
    const b = { p: c.E.slice(), v: mul(hiding ? this.assist(i, c.E, raw, heavy) : raw, SPEED) };
    let lock = false, dead = false, hit = 0, between = false;
    const N = Math.round(this.rules.trace * 420 * (hiding ? 1.35 : 1));
    // During the hide the trace follows the round-shot assist; otherwise it stays on raw aim.
    for (let n = 0; n < N; n++) {
      const r = stepBolt(b, this.rules.bend, STEP, two && two(n * STEP));
      if (r < 1) { pts.push(b.p.slice()); break; }
      if (r > 17 && dot(b.p, b.v) > 0) break;
      if (!between && two) {
        const q = two((n + 1) * STEP), a = q && q.p;
        if (a) {
          const w = dot(b.p, a) / dot(a, a), l = len(sub(b.p, mul(a, w)));
          if (w > .1 && w < .9 && l < 1.1 && !T.some(x => len(sub(x.at((n + 1) * STEP), b.p)) < x.rad + (heavy ? HEAVY_RAD : 0))) between = true;
        }
      }
      const sample = n % 5 === 0;
      if (sample) pts.push(b.p.slice());
      if (sample || hiding) {
        const t = (n + 1) * STEP;
        if (!lock && !dead) for (const q of T) {
          if (!sample && q.kind !== 'boss') continue;
          if (len(sub(q.at(t), b.p)) < q.rad + (heavy ? HEAVY_RAD : 0)) {
            if (q.kind === 'boss' && t <= q.from) { dead = true; break; }
            if (this.fall !== null && q.thing && !this.lasts(q.thing, t)) continue;
            if (this.isBlocked(q, { t, v: b.v }, heavy)) dead = true;
            else if (!lock) { lock = true; hit = pts.length + (sample ? 0 : 1); }
          }
        }
      }
    }
    return { pts, lock, hit, between };
  }

  step(real) {
    if (!(real > 0)) return;
    real = Math.min(real, .25);
    const n = Math.ceil(real / TICK - 1e-6), h = real / n;
    for (let i = 0; i < n; i++) {
      if (this.mode !== 'duel') this.pace(h);
      this.tick(h * this.rate);
    }
  }

  pace(h) {
    // Track hold and focus in real time before scaling world ticks.
    const p = this.players[0], playing = !this.over && this.card <= 0 && (this.fall === null || this.dance);
    const free = this.quasar > 0 && this.phase !== 'pick';
    if (p.down && playing && !p.focusing) {
      p.held += h;
      if (p.held > HOLD && p.focus > .1) {
        p.focusing = true;
        p.spent = 0;
        p.charge = 0;
        this.emit('focus', { on: true });
        if (p.last && !p.last.free) {
          p.last.free = true;
          if (!p.last.hit) p.shots--;
        }
      }
    }
    if (p.focusing) {
      p.charge = Math.min(1, p.charge + h / .5);
      const use = free ? 0 : h / FOCUS_TIME;
      p.focus -= use;
      p.spent += free ? 1 : use;
      if (p.focus <= 0) {
        p.focus = 0;
        this.release(0);
      }
    } else if (playing) p.focus = Math.min(1, p.focus + h * (free ? .5 : .04));
    this.stop = Math.max(0, this.stop - h);
    const want = this.stop > 0 ? FREEZE : p.focusing ? SLOW : 1;
    this.rate = clamp(this.rate + (want - this.rate) * (1 - Math.exp(-h * (this.stop > 0 ? 90 : p.focusing ? 16 : 12))), FREEZE, 1);
    if (want === 1 && this.rate > .999) this.rate = 1;
  }

  hitStop(s, big = false) {
    if (this.mode === 'duel' || !big && this.t - this.stopped < .35) return;
    this.stopped = this.t;
    this.stop = Math.max(this.stop, s);
  }

  tick(dt) {
    this.t += dt;
    if (this.mode !== 'duel') this.players[0].lift = this.liftAt(0);
    if (this.over) return;
    for (const p of this.players) {
      p.cool = Math.max(0, p.cool - dt);
      p.hurt = Math.max(0, p.hurt - dt * 1.4);
    }
    if (this.mode !== 'duel') {
      for (const o of this.things) if (o.type === 'bell') o.rung += dt;
      this.rings = this.rings.filter(r => r.gone === null || this.t - r.gone < 1.2);
    }
    for (const o of this.things) if (o.flash !== 0) {
      o.flash = Math.max(0, o.flash - dt * 2.2);
      if (o.flash === 0) o.flash = -1;
    }
    this.things = this.things.filter(o => o.flash >= 0);
    if (this.fall !== null) {
      this.fall += dt;
      this.left = Math.max(0, HOUR.merge - this.fall);
      this.nova = Math.max(0, HOUR.end - this.fall);
      this.boss.flash = Math.max(0, 1 - this.fall / 1.5);
      if (this.fall >= HOUR.merge && !this.merged) this.mergeDance();
      else if (this.merged) this.mergeRing();
      if (this.dance) this.danceTick(dt);
      if (this.fall >= HOUR.end) { this.fall = HOUR.end; this.nova = 0; this.finish(); return; }
    } else if (this.card > 0) {
      this.card -= dt;
      if (this.card <= 0) { this.card = 0; this.emit('go'); }
    } else {
      this.left = Math.max(0, this.left - dt);
      if (this.left <= 0) {
        if (this.phase === 'pick') {
          const perks = this.things.filter(o => o.type === 'perk');
          this.takePerk(perks[Math.floor(this.rand() * perks.length)].perk);
        } else this.endAct();
        return;
      }
      if (this.phase === 'act' && this.mode !== 'duel') this.playTick(dt);
    }
    for (const o of this.things) if (o.flash === 0) {
      const age = this.t - o.born;
      if (o.type === 'diver' && age >= o.life) {
        o.flash = -1;
        this.players[0].combo = 0;
        this.players[0].mult = 1;
        this.emit('lost', { at: this.at(o) });
      } else if ((o.type === 'comet' || o.type === 'plume') && age >= o.life) o.flash = -1;
    }
    this.things = this.things.filter(o => o.flash >= 0);
    this.echoes = this.echoes.filter(e => {
      if (e.t > this.t) return true;
      e.vol.live--;
      if (this.card <= 0) this.volley(e.i, false, e.vol, true);
      return false;
    });
    this.fuses = this.fuses.filter(f => {
      if (f.t > this.t) return true;
      if (f.o.flash === 0) this.kill(f.b, f.o, true);
      return false;
    });
    const bolts = this.bolts.slice();
    this.flip = !this.flip;
    if (this.flip) bolts.reverse();
    for (const b of bolts) if (!b.dead && !this.over) this.boltTick(b, dt);
    this.bolts = this.bolts.filter(b => !b.dead);
    if (this.mode === 'duel' && this.players.some(p => p.hp <= 0)) this.finish();
  }

  playTick(dt) {
    if (this.quasar > 0) {
      this.quasar = Math.max(0, this.quasar - dt / Math.max(.05, this.rate));
      if (this.quasar === 0) {
        this.heat = .35;
        this.emit('heat', { quasar: false });
      }
    } else this.heat = Math.max(0, this.heat - dt * .009);
    this.spawnTick(dt);
    if (this.boss) this.bossTick(dt);
  }

  mergeDance() {
    this.merged = true;
    this.mergeAt = secondOrbit(HOUR.merge - 1e-6, this.a2, this.gentle, undefined, this.roll);
    this.emit('merge', {});
    this.echoes = [];
    for (const b of this.bolts) {
      if (b.vol) b.vol.saved = true;
      this.end(b);
    }
    if (this.gentle) for (const o of this.live()) o.flash = -1;
    else this.mergeRing();
  }

  mergeRing() {
    const radius = 3.2 + 9 * (this.fall - HOUR.merge);
    for (const o of this.live()) if (len(this.at(o)) <= radius) {
      const at = this.at(o);
      o.flash = 1;
      this.emit('gone', { at, kind: o.type });
    }
  }

  bossTick(dt) {
    const B = this.boss, was = B.charge;
    B.flash = clamp(B.safe / (B.form === 1 ? FORM_REEL : REEL), 0, 1);
    B.safe = Math.max(0, B.safe - dt);
    if (B.form === 0 && B.dive) {
      B.calm = 0;
      this.diveTick(dt);
      return;
    }
    if (B.form === 0) {
      B.calm += dt;
      if (B.dives < 2 && B.volley === 0 && B.safe === 0 && B.charge < .45 && this.left > 9 && B.calm >= (B.dives ? DIVE.again : DIVE.first)) {
        // Let the boss's own bolt clear before starting a dive.
        if (this.bolts.some(b => b.owner === 'boss' && !b.dead)) return;
        this.startDive();
        return;
      }
    }
    if (B.form === 1) B.shield = 0;
    else if (B.phase === 1) {
      if (B.open > 0) B.open -= dt;
      B.shield = clamp(B.shield + (B.open > 0 ? -9 : 1.6) * dt, 0, 1);
    } else B.shield = clamp(B.shield + (B.guard > 0 ? 9 : -4) * dt, 0, 1);
    B.guard = Math.max(0, B.guard - dt);
    if (B.volley > 0) {
      B.next -= dt;
      if (B.next <= 0) {
        B.volley--;
        B.next = B.form === 1 ? FEATHER.gap : .26;
        if (B.form === 1) {
          this.feather();
          if (B.volley === 0) B.spin += 1.7;
        } else this.bossFire();
      }
      return;
    }
    const D = B.form === 1 ? FEATHER.charge : B.phase === 0 ? 3 : B.phase === 1 ? 3.8 : 2.8;
    B.charge = Math.min(1, B.charge + dt / D);
    if (was < .5 && B.charge >= .5) this.emit('bosscharge');
    if (B.charge >= 1) {
      B.charge = 0;
      if (B.form === 1) {
        B.volley = 3 + Math.min(1, B.thrown);
        B.count = B.volley;
        B.thrown++;
      } else B.volley = B.phase === 2 ? 3 : 1;
      B.next = 0;
    }
  }

  startDive() {
    const B = this.boss;
    B.dives++;
    const dir = Math.sign(this.bossParams(this.t)[0]) || 1;
    B.dive = { t: 0, dir, struck: false };
    B.calm = 0;
    B.charge = 0;
    B.guard = 0;
    this.bossMove(4, DIVE.fold, dir);
    this.emit('dive', { at: this.bossAt(), n: B.dives });
    for (const o of this.live()) if (this.inWay(o)) {
      o.flash = 1;
      this.emit('gone', { at: this.at(o), kind: o.type });
    }
    for (const b of this.bolts) if (b.vol) b.vol.saved = true;
  }

  inWay(o) {
    for (let u = 0; u <= 4.5; u += .5) {
      const E = this.posOf(0, this.t + u), d = seenDir({ E, R: len(E), S: [1, 0, 0] }, this.at(o, this.t + u));
      if (d && angle(d, nrm(mul(E, -1))) < .45) return true;
    }
    return false;
  }

  diveTick(dt) {
    const B = this.boss, d = B.dive, before = d.t;
    // Hold the lunge until every shot aimed to meet the hidden boss has landed.
    if (before + dt >= DIVE.fold + DIVE.wait && this.bossHides() && this.bolts.some(b => b.due && !b.dead)) return;
    d.t += dt;
    B.shield = clamp(B.shield - 5 * dt, 0, 1);
    const hit = DIVE.fold + DIVE.wait;
    if (d.t < hit) B.charge = clamp((d.t - DIVE.fold) / DIVE.wait, 0, 1);
    else if (before < hit) {
      B.charge = 1;
      this.bossMove(5, DIVE.lunge, d.dir);
      this.emit('bosscharge');
      this.emit('lunge', { at: this.bossAt() });
    }
    if (d.t >= hit + DIVE.lunge) {
      if (!d.struck) { d.struck = true; this.hurt(0); }
      this.surface();
    }
  }

  surface() {
    const B = this.boss;
    B.dive = null;
    B.charge = 0;
    B.calm = 0;
    this.bossMove(B.phase, 1.7);
  }

  bossFire() {
    const B = this.boss, from = this.bossAt(), t0 = this.t;
    const s = solveRound(from, this.rules.bend, u => this.posOf(0, t0 + u), B.spin);
    B.spin += 2.1;
    if (s.dist < 1.5) {
      this.shoot(from, s.dir, 'boss');
      this.emit('fire', { owner: 'boss', heavy: false, at: from });
    }
  }

  feather() {
    const B = this.boss, j = B.count - B.volley, { s, u } = this.seat(this.t), q = this.bossAt();
    const f = B.spin + j * 2.4, d = add(mul(s, Math.cos(f)), u, Math.sin(f) * .62);
    const start = add(q, d, 1.5), end = this.posOf(0, this.t + FEATHER.life);
    const c = add(add(start, d, 2.7), sub(end, start), .3), v = mul(d, SPEED);
    const b = {
      id: ++this.ids, owner: 'boss', heavy: false, vol: null, up: [0, 1, 0], t: 0, rem: 0, n: 0, bent: 0, kills: 0,
      p: start.slice(), v, path: [start.slice()], sim: { p: start.slice(), v: mul(d, SPEED) }, feather: true,
      fly: { a: start, c, e: end, t0: this.t, life: FEATHER.life }
    };
    this.bolts.push(b);
    this.emit('fire', { owner: 'boss', heavy: false, at: start, feather: true });
  }

  featherAt(b, t = this.t) {
    const f = b.fly, k = Math.max(0, (t - f.t0) / f.life);
    if (k <= 1) return add(add(mul(f.a, (1 - k) ** 2), f.c, 2 * k * (1 - k)), f.e, k ** 2);
    return add(f.e, sub(f.e, f.c), 2 * (k - 1));
  }

  // Chain nearby feathers and drain the seraph's charge.
  douse(b, x) {
    for (const q of this.bolts) if (q !== x && q.owner === 'boss' && q.feather && !q.dead && len(sub(q.p, x.p)) < FEATHER.near) {
      const at = q.p.slice();
      q.hit = true;
      this.end(q);
      this.award(b, 'bolt', FEATHER.pts, 'CHAIN', at, 2);
    }
    if (this.boss) this.boss.charge = Math.max(0, this.boss.charge - FEATHER.back);
  }

  hitBoss(b, back) {
    const B = this.boss, at = this.bossAt(), diving = !!B.dive, caught = this.bossHides();
    const foldHit = diving && !caught && B.dive.t <= DIVE.fold * .7;
    if (B.safe > 0 || b.vol.boss) {
      b.vol.saved = true;
      if (B.safe > 0 && !b.vol.boss) this.emit('block', { at: add(at, nrm(sub(this.posOf(0), at)), .8), early: true });
      return;
    }
    b.vol.boss = true;
    B.hp = Math.max(0, B.hp - (caught || b.heavy ? 2 : 1));
    B.flash = 1;
    this.glow(caught ? 3 : 1);
    if (caught) {
      B.dive.struck = true;
      B.dive = null;
      B.calm = 0;
      B.charge = 0;
      B.volley = 0;
    } else if (B.form === 1) {
      B.safe = FORM_REEL * (b.heavy ? 2 : 1);
      B.guard = 0;
    } else {
      B.charge = 0;
      B.volley = 0;
      B.safe = b.heavy ? REEL : REEL * .55;
      B.guard = b.heavy ? REEL + 2 : REEL * .55 + 1;
      if (b.heavy && B.phase === 1) {
        if (B.shield > .5) this.emit('shield', { at });
        B.open = 2.6;
      }
    }
    this.award(b, 'boss', caught ? DIVE.pts : 500, caught ? 'ROUND' : back ? 'BACKSTAB' : '', at);
    this.emit('bosshit', { hp: B.hp, at });
    if (B.hp <= 0) {
      const bonus = Math.round(this.left) * 60;
      this.players[0].score += bonus;
      B.fell = at.slice();
      for (const p of this.players) { this.unfocus(p); p.down = false; }
      if (this.quasar > 0) {
        this.quasar = 0;
        this.heat = .35;
        this.emit('heat', { quasar: false });
      }
      this.clear();
      this.things = this.things.slice(-8);
      this.echoes = [];
      for (const x of this.bolts) if (x.owner === 'boss') this.end(x);
      this.glow(3);
      this.emit('bossdown', { at, bonus });
      this.cine(b, at, 'boss', back ? 'BACKSTAB' : this.bendLabel(b), true);
      this.fall = 0;
      this.gentle = this.still;
      const base = this.angAt(0, this.t), diff = Math.atan2(Math.sin(Math.atan2(at[2], at[0]) - base), Math.cos(Math.atan2(at[2], at[0]) - base));
      const side = diff < 0 ? -1 : 1;
      this.a2 = base + 1.2 * side;
      if (this.players[0].aspect < .7) {
        const a = base + .05 * 9;
        this.roll = { n: [-Math.cos(a) * Math.cos(.45), -Math.sin(.45), -Math.sin(a) * Math.cos(.45)], k: TALL.roll };
      }
      this.rise = { from: this.liftAt(0), to: .45, t0: this.t + (this.gentle ? HOUR.open - .01 : .5), dur: this.gentle ? .01 : 1.5 };
      this.nova = HOUR.end;
      this.danced = 0;
      this.passed = false;
      this.danceStarted = false;
      this.merged = false;
      this.mergeAt = null;
      this.wave = 0;
      this.gap = 0;
      this.setRules();
      this.hitStop(.22, true);
      return;
    }
    const phase = B.form === 1 ? 2 : B.hp <= 2 ? 2 : B.hp <= 5 ? 1 : 0;
    if (phase !== B.phase) {
      B.phase = phase;
      B.safe += 2;
      B.guard += 2;
      B.shield = 0;
      B.open = 0;
      this.gap = 99;
      this.wave = 0;
      if (phase === 2 && diving) B.dive = null;
      if (phase === 2) {
        B.form = 1;
        B.hp = B.max = FORM_HP;
        B.safe = FORM_SAFE;
        B.guard = 0;
        B.thrown = 0;
        this.left = Math.max(this.left, FORM_LEFT);
        this.bossMove(2, 1.9);
        this.clear();
        this.gap = 0;
        this.emit('bossphase', { phase });
        this.emit('bossform', { at });
      } else {
        if (!diving) this.bossMove(phase, 1.7);
        this.emit('bossphase', { phase });
      }
    } else if (phase < 2 && !diving) this.bossMove(phase, 1.2);
    if (caught) {
      const p = this.players[b.owner];
      p.focus = 1;
      if (B.form === 0) {
        B.safe = .6;
        B.guard = 0;
        B.open = 3.6;
        B.shield = 0;
      }
      if (B.hp > 0 && (B.form === 0 || phase === 2)) this.cine(b, at, 'boss', 'ROUND', true);
      if (B.form === 0) this.bossMove(phase, 1.7);
    } else if (diving && !foldHit && phase < 2) this.surface();
    if (foldHit && B.form === 0 && B.dive) {
      B.safe = Math.min(B.safe, .3);
      B.guard = 0;
    }
    this.hitStop(b.heavy ? .11 : .07, true);
  }

  boltTick(b, dt) {
    if (b.feather) {
      const f = b.fly, old = b.p;
      b.t += dt;
      b.n++;
      b.p = this.featherAt(b);
      if (dt > 0) b.v = mul(sub(b.p, old), 1 / dt);
      b.sim.p = b.p.slice();
      b.sim.v = b.v;
      if (b.n % 4 === 0) b.path.push(b.p.slice());
      if (b.t > f.life + .6) this.end(b);
      else this.collide(b, b.sim, this.t);
      return;
    }
    const s = b.sim, bend = this.rules.bend, pullers = this.fall === null ? null : this.pullers(b.t0);
    b.t += dt;
    b.rem += dt;
    while (b.rem >= STEP - 1e-12) {
      b.rem = Math.max(0, b.rem - STEP);
      // Snapshot before stepBolt mutates the shared velocity.
      const [x, y, z] = s.v, two = pullers && pullers(b.n * STEP), r = stepBolt(s, bend, STEP, two), c = cross([x, y, z], s.v);
      b.bent += Math.atan2(len(c), x * s.v[0] + y * s.v[1] + z * s.v[2]) * 57.2958;
      if (two && b.owner !== 'boss') {
        const w = dot(s.p, two.p) / dot(two.p, two.p), l = len(sub(s.p, mul(two.p, w)));
        if (w > .1 && w < .9 && l < 1.1) b.between = true;
      }
      b.n++;
      if (b.n % 6 === 0) b.path.push(s.p.slice());
      if (r < 1) {
        this.emit('swallow', { owner: b.owner, at: s.p.slice() });
        b.p = s.p.slice();
        this.end(b);
        return;
      }
      if (b.t > 3.4 || r > 26 && dot(s.p, s.v) > 0) { this.end(b); return; }
      this.collide(b, s, this.t - b.rem);
      if (b.dead) return;
      if (this.over) return;
    }
    const two = pullers && pullers(b.n * STEP), r = len(s.p);
    const near = two ? len(sub(s.p, two.p)) : 1;
    const k = b.rem * Math.sqrt(Math.max(.05, 1 - 1 / r - (two ? two.m / near : 0)));
    b.p = add(s.p, s.v, k);
    b.v = s.v;
  }

  collide(b, s, t) {
    const near = (q, r) => { const d = sub(s.p, q); return dot(d, d) < r * r; };
    if (b.owner === 'boss') {
      if (near(this.posOf(0, t), BODY)) {
        b.hit = true;
        this.end(b);
        this.hurt(0);
        if (b.feather && this.boss?.hp > 0) this.boss.hp = Math.min(this.boss.max, this.boss.hp + 1);
      }
      return;
    }
    const grow = b.heavy ? HEAVY_RAD : 0;
    if (this.mode === 'duel') {
      const i = 1 - b.owner;
      if (near(this.posOf(i, t), BODY)) {
        b.hit = true;
        this.award(b, 'player', 300, '', s.p.slice());
        this.hurt(i);
        if (this.players[i].hp <= 0) this.cine(b, s.p.slice(), 'player', '', true);
        this.end(b);
        return;
      }
    } else {
      // Iterate live lists so a shot-down bolt or killed thing takes effect immediately.
      for (const x of this.bolts) if (x.owner === 'boss' && !x.dead && near(x.p, x.feather ? b.heavy ? FEATHER.heavy : FEATHER.rad : b.heavy ? 1.3 : .7)) {
        b.hit = true;
        x.hit = true;
        this.end(x);
        this.award(b, 'bolt', x.feather ? FEATHER.pts : 60, '', x.p.slice());
        if (x.feather) this.douse(b, x);
        if (!b.heavy) { this.end(b); return; }
      }
      for (const o of this.things) if (this.hittable(o)) {
        const q = this.at(o, t);
        if (!near(q, o.rad + grow)) continue;
        if (o.type === 'perk') {
          b.hit = true;
          this.end(b);
          this.takePerk(o.perk, b.owner);
          return;
        }
        if (o.type === 'bell') {
          if (b.bell === o.id) continue;
          if (o.rung < .12) {
            b.vol.saved = true;
            this.end(b);
            return;
          }
          b.hit = true;
          b.bell = o.id;
          this.ring(b, o);
          if (!b.heavy) { this.end(b); return; }
          continue;
        }
        const front = o.shield !== 0 && headOn(s.v, q, this.posOf(0, t)) > FRONT;
        if (front && !b.heavy) { this.blocked(b, q); return; }
        if (front) this.emit('shield', { at: q });
        this.kill(b, o, false, o.shield && !front);
        if (!b.heavy) { this.end(b); return; }
      }
      const B = this.boss;
      if (this.bossOpen() && this.phase === 'act' && !b.struck) {
        const q = this.bossAt(t);
        if (near(q, this.bossRad() + grow)) {
          const front = headOn(s.v, q, this.posOf(0, t)) > FRONT;
          if (B.shield > .5 && front && !b.heavy) {
            if (B.phase === 1) {
              B.cracks++;
              if (B.cracks === 3) {
                B.cracks = 0;
                B.open = 3.6;
                this.emit('shield', { at: q });
              }
            }
            this.blocked(b, q);
            return;
          }
          b.struck = true;
          b.hit = true;
          this.hitBoss(b, B.phase === 1 && !front);
          if (!b.heavy) { this.end(b); return; }
        }
      }
    }
    if (b.t > .6 && near(this.posOf(b.owner, t), 1.2)) {
      b.hit = true;
      this.award(b, 'self', 500, 'FULL CIRCLE', s.p.slice());
      this.end(b);
    }
  }

  blocked(b, q) {
    b.vol.saved = true;
    this.emit('block', { at: add(q, nrm(sub(this.posOf(0), q)), .8) });
    this.end(b);
  }

  end(b) {
    if (b.dead) return;
    b.dead = true;
    this.keep(b);
    const v = b.vol;
    if (!v) return;
    v.live--;
    if (v.live <= 0 && !v.hit && !v.free && !v.saved) {
      this.players[b.owner].combo = 0;
      this.players[b.owner].mult = 1;
    }
  }

  keep(b) {
    if (b.path.length > 3) this.paths.push({ pts: [...b.path, b.sim.p.slice()], hit: !!b.hit, owner: b.owner, heavy: b.heavy });
    if (this.paths.length > 160) this.paths.shift();
  }

  hurt(i) {
    const p = this.players[i];
    if (this.fall !== null) return;
    if (this.mode !== 'duel' && p.hurt > .15) return;
    p.hurt = 1;
    p.combo = 0;
    p.mult = 1;
    if (this.mode === 'duel') p.hp--;
    else {
      p.score = Math.max(0, p.score - 250);
      if (!this.quasar) this.heat *= .5;
    }
    this.emit('hurt', { i });
  }

  bendLabel(b) {
    return b.bent >= 90 ? 'SLINGSHOT' : b.bent >= 45 ? 'CURVED' : '';
  }

  award(b, kind, base, label, at, chain = 1) {
    const p = this.players[b.owner], bend = Math.round(b.bent), quasar = this.quasar > 0, double = quasar || this.dance;
    b.hit = true;
    if (!b.vol.hit && !b.vol.free) p.hits++;
    b.vol.hit = true;
    p.combo++;
    p.best = Math.max(p.best, p.combo);
    p.bent = Math.max(p.bent, bend);
    p.mult = Math.min(5, 1 + (p.combo - 1) * .25);
    const pts = Math.round((base + bend * 3) * p.mult * (double ? 2 : 1));
    p.score += pts;
    if (this.dance) this.danced += pts;
    this.emit('hit', { i: b.owner, pts, bend, label: label || this.bendLabel(b), at, combo: p.combo, mult: p.mult, kind, heavy: b.heavy, chain, quasar, double });
    if (this.fall !== null || this.mode === 'duel' || kind === 'bolt' || quasar) return;
    this.heat = Math.min(1, this.heat + (label !== '' && label !== 'CHAIN' ? .052 : .032));
    if (this.heat >= 1 && this.nova === 0) {
      this.quasar = QUASAR;
      p.focus = 1;
      this.emit('heat', { quasar: true });
    }
  }

  kill(b, o, indirect, back = false) {
    const at = this.at(o), p = this.players[b.owner];
    b.kills++;
    const chain = b.kills;
    o.flash = 1;
    p.kills++;
    const paid = b.between && !b.paid;
    const label = paid ? 'BETWEEN' : indirect ? 'CHAIN' : back ? 'BACKSTAB' : o.type === 'comet' ? 'COMET' : '';
    if (paid) b.paid = true;
    this.award(b, o.type, KIND[o.type].pts + (back ? 250 : 0) + (paid ? 600 : 0), label, at, chain);
    this.glow();
    if (o.type === 'bead') {
      const ring = this.rings.find(r => r.id === o.ring);
      ring.left--;
      if (ring.left === 0) {
        ring.gone = this.t;
        const pts = Math.round(1500 * p.mult * (this.quasar > 0 ? 2 : 1));
        p.score += pts;
        p.focus = 1;
        this.emit('rosary', { at, pts, i: b.owner });
        this.glow(4);
      }
    }
    p.focus = o.type === 'comet' ? 1 : Math.min(1, p.focus + .04);
    if (o.type === 'volatile') this.explode(b, at, BLAST);
    else if (p.perks.includes('blast')) this.explode(b, at, 1.9);
    if (chain === 4 || !indirect && (b.bent >= 80 || back)) {
      this.cine(b, at, o.type, chain === 4 ? 'CHAIN' : label || this.bendLabel(b));
    }
    if (!indirect) this.hitStop(b.heavy || label !== '' ? .08 : .05);
    if (o.first) {
      this.first = null;
      this.gap = -.6;
      this.glow(5);
      this.emit('first', { at });
    }
  }

  explode(b, at, r) {
    this.emit('blast', { at, r });
    this.shatter(b, at, r, true);
  }

  shatter(b, at, r, big) {
    for (const o of this.things) if (o.flash === 0 && !o.lit && o.type !== 'perk' && o.type !== 'bell' && (big || o.type !== 'warden')) {
      const d = len(sub(this.at(o), at));
      if (d < r) {
        o.lit = true;
        this.fuses.push({ t: this.t + .06 + d * .05, o, b });
      }
    }
  }

  ring(b, o) {
    const q = this.at(o), hits = Math.max(0, o.hits - (b.heavy ? 2 : 1));
    o.hits = hits;
    o.rung = 0;
    const r = RINGS[2 - hits];
    if (hits === 0) {
      this.kill(b, o, false);
      this.glow(4);
    } else {
      this.award(b, 'bell', 150, '', q);
      this.hitStop(.05);
      this.glow(1);
    }
    this.emit('bell', { at: q, left: hits, r });
    this.shatter(b, q, r, false);
  }

  glow(k = 1) {
    if (this.mode === 'duel') return;
    const [top, share] = LIT[clamp(this.act, 0, 2)];
    for (let i = 0; i < k; i++) this.lit = Math.max(this.lit, Math.min(1, this.lit + (top - this.lit) * share));
  }

  skipFall() {
    if (this.fall !== null && !this.over && this.fall >= 1 && this.fall < HOUR.merge) {
      this.fall = HOUR.merge;
      return true;
    }
    return false;
  }

  cine(b, at, kind, label, always = false) {
    if (this.fall !== null) return;
    if (!always && this.t - this.lastCine < CINE_GAP) return;
    this.lastCine = this.t;
    this.emit('cine', { pts: [...b.path.map(p => p.slice()), b.sim.p.slice()], at: at.slice(), bend: Math.round(b.bent), label, kind, i: b.owner });
  }
}

export class Bot {
  constructor(i = 0, seed = 7, skill = .8) {
    this.i = i;
    // Keep bot choices independent of the run's random stream.
    this.rand = rng(seed);
    this.skill = skill;
    this.wait = .5;
    this.plan = null;
    this.sent = [];
  }

  step(g, dt) {
    const p = g.players[this.i];
    if (g.over || g.card > 0 || g.fall !== null && !g.dance) {
      if (p.down) g.release(this.i);
      this.plan = null;
      return;
    }
    this.wait -= dt;
    if (!this.plan) {
      if (this.wait > 0) return;
      this.plan = this.choose(g);
      if (!this.plan) { this.wait = .12; return; }
    }
    const P = this.plan;
    P.time -= dt;
    P.look -= dt;
    if (P.look <= 0 && P.time > .05) {
      P.look = .09;
      if (!this.track(g, P) && !this.swap(g, P)) {
        g.release(this.i);
        this.plan = null;
        this.wait = .1;
        return;
      }
    }
    const k = 1 - Math.exp(-dt * (8 + 6 * this.skill));
    g.aim(this.i, p.mx + (P.goal[0] - p.mx) * k, p.my + (P.goal[1] - p.my) * k);
    if (P.time > 0) return;
    this.sent.push({ id: P.id, t: g.t });
    if (P.heavy && !P.held) {
      P.held = true;
      P.time = P.hold;
      P.look = 0;
      g.press(this.i);
      return;
    }
    if (!P.heavy) g.press(this.i);
    g.release(this.i);
    this.plan = null;
    this.wait = (.12 + this.rand() * (1.1 - .85 * this.skill)) * (g.mode === 'duel' ? 2 : 1);
  }

  choose(g) {
    const i = this.i, p = g.players[i], from = g.posOf(i);
    const solo = g.mode === 'solo', can = solo && p.focus > .4, hiding = g.bossHides();
    this.sent = this.sent.filter(x => g.t - x.t < 1);
    const T = g.targets(i).filter(q => !q.thing || !this.sent.some(x => x.id === q.thing.id));
    const near = q => T.filter(o => o !== q && !['boss', 'bead', 'bell', 'feather'].includes(o.kind) && len(sub(o.at(0), q.at(0))) < 2.6).length;
    let top = 0, best;
    for (const q of T) {
      let w = q.kind === 'feather' ? 2.6 : q.kind === 'bell' ? 1.7 : q.kind === 'bead' ? 1.1 + .3 * (6 - g.rings.find(r => r.id === q.thing.ring).left) : q.kind === 'volatile' ? 1.1 + .7 * near(q) : q.kind === 'comet' ? 2 : q.kind === 'diver' ? 1.8 : q.kind === 'warden' ? can ? 1.7 : .5 + .5 * this.skill : 1;
      if (q.kind === 'boss') w = hiding ? g.boss.dive.t < DIVE.fold * .7 + (1 - this.skill) * 1.2 ? .2 : 5 : g.boss.form === 1 ? 4 : g.boss.shield > .5 ? can ? 4 : .3 + .5 * this.skill : g.boss.charge > .35 ? 4 : 1.6;
      w *= .4 + this.rand();
      if (w > top) { top = w; best = q; }
    }
    if (!best) return null;
    const heavy = !(hiding && best.kind === 'boss') && can && best.kind !== 'feather' && (best.shield > .5 || this.rand() < (p.focus > .8 ? .4 : .08) || g.quasar > 0 && this.rand() < .4);
    const time = .75 - .42 * this.skill, lead = time, at = u => (best.aim || best.at)(u + lead), start = g.posOf(i, g.t + lead);
    const behind = !g.dance && best.shield > .5 && !heavy && (best.kind !== 'boss' || this.rand() < .4);
    const two = g.fall === null ? null : g.pullers(g.t + lead);
    let s;
    if (behind) {
      s = solveBehind(start, g.rules.bend, at, best.rad, u => g.posOf(i, g.t + lead + u), .342, .01);
      if (!s) return null;
    } else s = hiding && best.kind === 'boss' ? solveRound(start, g.rules.bend, at, this.rand() * 6) : solve(start, g.rules.bend, at, this.rand() * 6, two);
    if (s.dist > 1.2) return null;
    const err = (1 - this.skill) * .17 * (heavy ? .75 : 1);
    const P = {
      q: best, id: best.thing ? best.thing.id : undefined, dir: s.dir, behind, heavy, time,
      hold: .32 + this.rand() * .3, look: .09,
      err: [(this.rand() - .5) * err, (this.rand() - .5) * err, (this.rand() - .5) * err]
    };
    this.point(g, P, g.t + lead);
    return P;
  }

  swap(g, P) {
    if (!P.held || P.swapped) return false;
    const from = g.posOf(this.i);
    const two = g.fall === null ? null : g.pullers(g.t);
    for (const q of g.targets(this.i)) {
      const s = refine(from, P.dir, g.rules.bend, q.aim || q.at, 6, .3, two);
      if (s.dist < 1) {
        P.q = q;
        P.id = q.thing ? q.thing.id : undefined;
        P.dir = s.dir;
        P.swapped = true;
        P.time += .25;
        this.point(g, P, g.t);
        return true;
      }
    }
    return false;
  }

  point(g, P, t) {
    const p = g.players[this.i];
    P.goal = mouseFor(g.angAt(this.i, t), g.liftAt(this.i, t), p.aspect, nrm(add(P.dir, P.err)), g.zoom(t));
  }

  track(g, P) {
    const T = g.targets(this.i).find(q => q.kind === P.q.kind && (q.thing ? q.thing.id : undefined) === P.id);
    if (!T) return false;
    const lead = P.time * (P.heavy && P.held ? Math.max(g.rate, SLOW) : 1);
    const from = g.posOf(this.i, g.t + lead);
    const two = g.fall === null ? null : g.pullers(g.t + lead);
    if (!P.behind) {
      const at = T.aim || T.at;
      const s = refine(from, P.dir, g.rules.bend, u => at(u + lead), 5, .2, two);
      if (s.dist < 1.5) P.dir = s.dir;
    }
    this.point(g, P, g.t + lead);
    return true;
  }
}