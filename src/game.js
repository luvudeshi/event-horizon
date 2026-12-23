import { camera, aimDir, stepBolt, refine, solve, solveRound, solveBehind, contact, headOn, project, mouseFor, add, sub, mul, dot, len, nrm, cross, clamp, SPEED, STEP } from './physics.js';

export const TICK = 1 / 120;

export const ACTS = [
  { name: 'Shoot what you see', sub: 'Move to aim. Click to fire. Hold to slow time.', len: 15, bend: 1, trace: 1, assist: .034 },
  { name: 'Now the light lies', sub: 'Shots bend more than light. Trust the trace, not your eyes.', len: 28, bend: 1.7, trace: .85, assist: .014 },
  { name: 'You are not alone', sub: 'Hit the eye before it fires. Hold for a heavy shot that breaks shields.', len: 45, bend: 1.7, trace: .75, assist: .012 }
];

const DUEL = { name: 'Duel', sub: 'First to five hits.', len: 75, bend: 1.7, trace: .6, assist: .018 };
export const PERKS = { split: 'Three-way shot', blast: 'Every kill explodes', echo: 'Shots repeat', lens: 'Longer trace' };

const CARD = 2.1, PICK = 6, RELOAD = .28, BODY = .95, FULL = 8, SLOW = .22, FREEZE = .05, HOLD = .18, FOCUS_TIME = 1.8;
const HEAVY_COST = .45, HEAVY_RAD = .4, FRONT = Math.cos(70 / 57.2958), REEL = 2.1, QUASAR = 7, BLAST = 2.6, CINE_GAP = 11, BOSS_HP = 8;
const KIND = {
  drifter: { rad: .68, pts: 100 }, volatile: { rad: .74, pts: 120 }, warden: { rad: .9, pts: 200 },
  comet: { rad: .76, pts: 400 }, diver: { rad: .7, pts: 220 }, perk: { rad: 1.1, pts: 0 }, boss: { rad: 1.45, pts: 500 }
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
    const A = this.mode === 'duel' ? DUEL : ACTS[clamp(this.act, 0, 2)];
    const lens = this.players[0].perks.includes('lens');
    this.rules = { ...A, trace: A.trace * (lens ? 1.4 : 1), assist: A.assist + (lens ? .014 : 0) };
  }

  angAt(i, t) {
    const p = this.players[i];
    if (this.mode !== 'duel') return p.ang + .05 * t;
    const sway = .32 * Math.sin(t * .43);
    return p.ang + (i === 0 ? sway : -sway);
  }

  cam(i, t = this.t) {
    const p = this.players[i];
    return camera(this.angAt(i, t), p.lift, p.mx, p.my, p.aspect);
  }

  posOf(i, t = this.t) {
    return camera(this.angAt(i, t), this.players[i].lift).E;
  }

  seat(t) {
    const a = this.angAt(0, t), l = this.players[0].lift;
    const n = [-Math.cos(a) * Math.cos(l), -Math.sin(l), -Math.sin(a) * Math.cos(l)];
    const s = nrm(cross(n, [0, 1, 0])), u = cross(s, n);
    return { n, s, u };
  }

  at(o, t = this.t) {
    const age = t - o.born;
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
    if (o.type === 'diver') {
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
    else q = [m.s[0] + m.dir * .85 * k, 4.8, 1.3 * Math.sin(k * 1.4)];
    if (k >= m.dur) return q;
    const w = smooth(k / m.dur), glide = m.dur * (1 - Math.exp(-Math.max(0, k) / m.dur));
    return q.map((x, i) => (m.s[i] + m.v[i] * glide) * (1 - w) + x * w);
  }

  bossAt(t = this.t) {
    if (!this.boss) return null;
    const [o, r, y] = this.bossParams(t), a = this.angAt(0, t) + Math.PI + o;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  }

  bossMove(kind, dur) {
    const s = this.bossParams(this.t), e = this.bossParams(this.t + .01), side = s[0] > 0 ? -1 : 1;
    this.boss.move = {
      kind, dur, t0: this.t, s, v: s.map((x, i) => (e[i] - x) / .01), ph: this.rand() * 6,
      dir: this.rand() < .5 ? -1 : 1, c: side * (kind !== 0 ? .95 : .8 + this.rand() * .3)
    };
  }

  nextAct() {
    if (this.mode === 'duel' && this.act >= 0) { this.finish(); return; }
    this.act++;
    this.phase = 'act';
    this.setRules();
    this.card = CARD;
    this.left = this.rules.len;
    this.wave = 0;
    this.gap = 0;
    this.clear();
    if (this.mode !== 'duel') {
      if (this.act === 2) {
        const c = this.rand() < .5 ? .6 : -.6;
        this.boss = {
          hp: BOSS_HP, max: BOSS_HP, phase: 0, charge: 0, flash: 0, shield: 0, open: 0, guard: 0,
          safe: 0, volley: 0, next: 0, cracks: 0, spin: this.rand() * 6,
          move: { kind: 0, dur: 2.6, t0: this.t, s: [c * 2, 19, 5], v: [0, 0, 0], ph: this.rand() * 6, dir: 1, c }
        };
      }
      this.spawnWave();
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
    const cam = camera(this.angAt(0, this.t), this.players[0].lift), others = this.live().map(o => this.at(o));
    const hard = 1 + .6 * (1 - clamp(this.left / this.rules.len, 0, 1)) + .2 * this.act;
    let o;
    // Bound the search so a crowded scene can never stall a spawn.
    for (let i = 0; i < 24; i++) {
      o = {
        r: near + this.rand() * (far - near), a: this.rand() * 6.283,
        w: (.09 + this.rand() * .1) * hard * (this.rand() < .5 ? -1 : 1),
        inc: (this.rand() - .5) * 1.5, node: this.rand() * 6.283
      };
      const p = orbPos(o, 0), q = project(cam, p);
      if (q !== null && Math.abs(q[0]) < 1.4 && Math.abs(q[1]) < .78 && dot(p, cam.E) > -.93 * o.r * cam.R && others.every(x => len(sub(x, p)) > room)) break;
    }
    return o;
  }

  drifters(n) {
    for (let k = 0; k < n && this.live().length < FULL; k++) {
      this.put('drifter', this.orbit(this.act === 0 ? 5 : 4.4, this.act === 0 ? 7.6 : 8));
    }
  }

  cluster(n, hearts = 1) {
    const o = this.orbit(5.2, 6.4, 3);
    this.put('volatile', o);
    if (hearts > 1) this.put('volatile', { ...o, a: o.a + 3 / o.r });
    let placed = 0;
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0]]) {
      if (placed >= n || this.live().length >= FULL) break;
      if (hearts > 1 && x === 2) continue;
      this.put('drifter', { ...o, a: o.a + x * 1.5 / o.r, r: o.r + y * 1.5 });
      placed++;
    }
  }

  warden() {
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
    const { n, s, u } = this.seat(this.t), up = this.rand() < .7 ? .95 : -.95;
    this.put('comet', {
      r: 5 + this.rand(), life: 5.2, side: this.rand() < .5 ? -1 : 1,
      m: add(mul(n, Math.cos(up)), u, Math.sin(up)), s
    });
  }

  diver() {
    const o = this.orbit(7, 8);
    this.put('diver', { ...o, w: Math.sign(o.w), life: 7, inc: o.inc * .7 });
  }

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
    } else if (this.boss && this.boss.phase === 1) {
      if (n % 2) this.cluster(2);
      else { this.drifters(2); this.diver(); }
    } else if (n % 4 === 2) {
      this.comet(); this.drifters(1);
    } else this.drifters(2);
  }

  spawnTick(dt) {
    const n = this.live().length, u = 1 - this.left / this.rules.len;
    this.gap += dt;
    const wait = this.act === 2 ? n < 1 ? 1.1 : n < 2 ? 3 : n < 5 ? 7 : 99 : n < 1 ? .3 : n < 3 ? 1.1 - .5 * u : n < 6 ? 6 - 2.2 * u : 99;
    if (this.gap >= wait) { this.gap = 0; this.spawnWave(); }
  }

  targets(i) {
    // Future-time positions keep aiming and predictions aligned.
    const t0 = this.t;
    if (this.mode === 'duel') return [{ kind: 'player', type: 'player', i: 1 - i, rad: BODY, at: u => this.posOf(1 - i, t0 + u) }];
    const targets = [];
    for (const o of this.things) if (this.hittable(o)) targets.push({ kind: o.type, type: o.type, thing: o, rad: o.rad, shield: o.shield, at: u => this.at(o, t0 + u) });
    if (this.boss && this.boss.hp > 0 && this.boss.safe <= .5) targets.push({ kind: 'boss', type: 'boss', rad: 1.45, shield: this.boss.shield, at: u => this.bossAt(t0 + u) });
    return targets;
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
    let best = null, cost = this.rules.assist * (heavy ? 1.3 : 1);
    const offer = (d, c) => { if (c < cost) { cost = c; best = d; } };
    for (const T of this.targets(i)) {
      const c = contact(from, dir, bend, T.at, (T.rad + grow) * .92);
      if (c && !this.isBlocked(T, c, heavy)) return dir;
      const s = refine(from, dir, bend, T.at, 5, T.rad * .5), a = angle(s.dir, dir);
      if (s.dist < T.rad && a < cost) {
        if (T.shield > 0 && !heavy) {
          const k = contact(from, s.dir, bend, T.at, T.rad);
          if (k && this.isBlocked(T, k, heavy)) offer(s.dir, cost * .999);
          else offer(s.dir, a);
        } else offer(s.dir, a);
      }
      if (T.shield > 0 && !heavy) {
        const n = nrm(mul(from, -1)), e = nrm(add(dir, n, -dot(dir, n)));
        for (const k of [.35, -.35, .7, -.7, 1, -1]) {
          const d = nrm(add(dir, e, k * this.rules.assist)), q = contact(from, d, bend, T.at, T.rad * .95);
          if (q && !this.isBlocked(T, q, heavy)) offer(d, Math.abs(k) * this.rules.assist * .99);
        }
      }
    }
    return best || dir;
  }

  press(i) {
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
    if (this.over || this.card > 0 || p.cool > 0 && !heavy) return false;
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
      id: ++this.ids, owner, heavy, vol, up, t: 0, rem: 0, n: 0, bent: 0, kills: 0,
      p: from.slice(), v: mul(dir, SPEED), path: [from.slice()], sim: { p: from.slice(), v: mul(dir, SPEED) }
    };
    this.bolts.push(b);
    return b;
  }

  trace(i) {
    const c = this.cam(i), p = this.players[i], b = { p: c.E.slice(), v: mul(aimDir(c, p.mx, p.my), SPEED) };
    const T = this.targets(i), heavy = p.focusing, pts = [];
    let lock = false, dead = false, hit = 0;
    const N = Math.round(this.rules.trace * 420);
    // Trace shows raw aim; only the fired volley gets assist.
    for (let n = 0; n < N; n++) {
      const r = stepBolt(b, this.rules.bend);
      if (r < 1) { pts.push(b.p.slice()); break; }
      if (r > 17 && dot(b.p, b.v) > 0) break;
      if (n % 5 === 0) {
        pts.push(b.p.slice());
        const t = (n + 1) * STEP;
        if (!lock && !dead) for (const q of T) {
          if (len(sub(q.at(t), b.p)) < q.rad + (heavy ? HEAVY_RAD : 0)) {
            if (this.isBlocked(q, { t, v: b.v }, heavy)) dead = true;
            else if (!lock) { lock = true; hit = pts.length; }
          }
        }
      }
    }
    return { pts, lock, hit };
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
    const p = this.players[0], playing = !this.over && this.card <= 0;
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
      const use = this.quasar > 0 ? 0 : h / FOCUS_TIME;
      p.focus -= use;
      p.spent += this.quasar > 0 ? 1 : use;
      if (p.focus <= 0) {
        p.focus = 0;
        this.release(0);
      }
    } else if (playing) p.focus = Math.min(1, p.focus + h * (this.quasar > 0 ? .5 : .04));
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
    if (this.over) return;
    for (const p of this.players) {
      p.cool = Math.max(0, p.cool - dt);
      p.hurt = Math.max(0, p.hurt - dt * 1.4);
    }
    for (const o of this.things) if (o.flash !== 0) {
      o.flash = Math.max(0, o.flash - dt * 2.2);
      if (o.flash === 0) o.flash = -1;
    }
    this.things = this.things.filter(o => o.flash >= 0);
    if (this.nova > 0) {
      this.nova -= dt;
      this.boss.flash = Math.max(0, this.nova / 1.5);
      if (this.nova <= 0) { this.finish(); return; }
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
      } else if (o.type === 'comet' && age >= o.life) o.flash = -1;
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

  bossTick(dt) {
    const B = this.boss, was = B.charge;
    B.flash = clamp(B.safe / REEL, 0, 1);
    B.safe = Math.max(0, B.safe - dt);
    if (B.phase === 1) {
      if (B.open > 0) B.open -= dt;
      B.shield = clamp(B.shield + (B.open > 0 ? -9 : 1.6) * dt, 0, 1);
    } else B.shield = clamp(B.shield + (B.guard > 0 ? 9 : -4) * dt, 0, 1);
    B.guard = Math.max(0, B.guard - dt);
    if (B.volley > 0) {
      B.next -= dt;
      if (B.next <= 0) {
        B.volley--;
        B.next = .26;
        this.bossFire();
      }
      return;
    }
    const D = B.phase === 0 ? 3 : B.phase === 1 ? 3.8 : 2.8;
    B.charge = Math.min(1, B.charge + dt / D);
    if (was < .5 && B.charge >= .5) this.emit('bosscharge');
    if (B.charge >= 1) {
      B.charge = 0;
      B.volley = B.phase === 2 ? 3 : 1;
      B.next = 0;
    }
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

  hitBoss(b, back) {
    const B = this.boss, at = this.bossAt();
    if (B.safe > 0 || b.vol.boss) { b.vol.saved = true; return; }
    b.vol.boss = true;
    B.hp = Math.max(0, B.hp - (b.heavy ? 2 : 1));
    B.charge = 0;
    B.volley = 0;
    B.flash = 1;
    B.safe = b.heavy ? REEL : REEL * .55;
    B.guard = b.heavy ? REEL + 2 : REEL * .55 + 1;
    if (b.heavy && B.phase === 1) {
      if (B.shield > .5) this.emit('shield', { at });
      B.open = 2.6;
    }
    this.award(b, 'boss', 500, back ? 'BACKSTAB' : '', at);
    this.emit('bosshit', { hp: B.hp, at });
    if (B.hp <= 0) {
      const bonus = Math.round(this.left) * 60;
      this.players[0].score += bonus;
      this.nova = 1.5;
      this.clear();
      this.echoes = [];
      for (const x of this.bolts) if (x.owner === 'boss') this.end(x);
      this.emit('bossdown', { at, bonus });
      this.cine(b, at, 'boss', back ? 'BACKSTAB' : this.bendLabel(b), true);
      this.hitStop(.22, true);
      return;
    }
    const phase = B.hp <= 2 ? 2 : B.hp <= 5 ? 1 : 0;
    if (phase !== B.phase) {
      B.phase = phase;
      B.safe += 2;
      B.guard += 2;
      B.shield = 0;
      B.open = 0;
      this.gap = 99;
      this.wave = 0;
      this.bossMove(phase, 1.7);
      this.emit('bossphase', { phase });
    } else if (phase < 2) this.bossMove(phase, 1.2);
    this.hitStop(b.heavy ? .11 : .07, true);
  }

  boltTick(b, dt) {
    const s = b.sim, bend = this.rules.bend;
    b.t += dt;
    b.rem += dt;
    while (b.rem >= STEP - 1e-12) {
      b.rem = Math.max(0, b.rem - STEP);
      // Snapshot before stepBolt mutates the shared velocity.
      const [x, y, z] = s.v, r = stepBolt(s, bend), c = cross([x, y, z], s.v);
      b.bent += Math.atan2(len(c), x * s.v[0] + y * s.v[1] + z * s.v[2]) * 57.2958;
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
    const k = b.rem * Math.sqrt(Math.max(.05, 1 - 1 / len(s.p)));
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
      for (const x of this.bolts) if (x.owner === 'boss' && !x.dead && near(x.p, b.heavy ? 1.3 : .7)) {
        b.hit = true;
        x.hit = true;
        this.end(x);
        this.award(b, 'bolt', 60, '', x.p.slice());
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
        const front = o.shield !== 0 && headOn(s.v, q, this.posOf(0, t)) > FRONT;
        if (front && !b.heavy) { this.blocked(b, q); return; }
        if (front) this.emit('shield', { at: q });
        this.kill(b, o, false, o.shield && !front);
        if (!b.heavy) { this.end(b); return; }
      }
      const B = this.boss;
      if (B && B.hp > 0 && this.phase === 'act' && !b.struck) {
        const q = this.bossAt(t);
        if (near(q, 1.45 + grow)) {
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
    const p = this.players[b.owner], bend = Math.round(b.bent), quasar = this.quasar > 0;
    b.hit = true;
    if (!b.vol.hit && !b.vol.free) p.hits++;
    b.vol.hit = true;
    p.combo++;
    p.best = Math.max(p.best, p.combo);
    p.bent = Math.max(p.bent, bend);
    p.mult = Math.min(5, 1 + (p.combo - 1) * .25);
    const pts = Math.round((base + bend * 3) * p.mult * (quasar ? 2 : 1));
    p.score += pts;
    this.emit('hit', { i: b.owner, pts, bend, label: label || this.bendLabel(b), at, combo: p.combo, mult: p.mult, kind, heavy: b.heavy, chain, quasar });
    if (this.mode === 'duel' || kind === 'bolt' || quasar) return;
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
    const label = indirect ? 'CHAIN' : back ? 'BACKSTAB' : o.type === 'comet' ? 'COMET' : '';
    this.award(b, o.type, KIND[o.type].pts + (back ? 250 : 0), label, at, chain);
    p.focus = o.type === 'comet' ? 1 : Math.min(1, p.focus + .04);
    if (o.type === 'volatile') this.explode(b, at, BLAST);
    else if (p.perks.includes('blast')) this.explode(b, at, 1.9);
    if (chain === 4 || !indirect && (b.bent >= 80 || back)) {
      this.cine(b, at, o.type, chain === 4 ? 'CHAIN' : label || this.bendLabel(b));
    }
    if (!indirect) this.hitStop(b.heavy || label !== '' ? .08 : .05);
  }

  explode(b, at, r) {
    this.emit('blast', { at, r });
    for (const o of this.things) if (o.flash === 0 && !o.lit && o.type !== 'perk') {
      const d = len(sub(this.at(o), at));
      if (d < r) {
        o.lit = true;
        this.fuses.push({ t: this.t + .06 + d * .05, o, b });
      }
    }
  }

  cine(b, at, kind, label, always = false) {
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
    if (g.over || g.card > 0) {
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
    const solo = g.mode === 'solo', can = solo && p.focus > .4;
    this.sent = this.sent.filter(x => g.t - x.t < 1);
    const T = g.targets(i).filter(q => !q.thing || !this.sent.some(x => x.id === q.thing.id));
    const near = q => T.filter(o => o !== q && o.kind !== 'boss' && len(sub(o.at(0), q.at(0))) < 2.6).length;
    let top = 0, best;
    for (const q of T) {
      let w = q.kind === 'volatile' ? 1.1 + .7 * near(q) : q.kind === 'comet' ? 2 : q.kind === 'diver' ? 1.8 : q.kind === 'warden' ? can ? 1.7 : .5 + .5 * this.skill : 1;
      if (q.kind === 'boss') w = g.boss.shield > .5 ? can ? 4 : .3 + .5 * this.skill : g.boss.charge > .35 ? 4 : 1.6;
      w *= .4 + this.rand();
      if (w > top) { top = w; best = q; }
    }
    if (!best) return null;
    const heavy = can && (best.shield > .5 || this.rand() < (p.focus > .8 ? .4 : .08) || g.quasar > 0 && this.rand() < .4);
    const time = .75 - .42 * this.skill, lead = time, at = u => best.at(u + lead), start = g.posOf(i, g.t + lead);
    const behind = best.shield > .5 && !heavy && (best.kind !== 'boss' || this.rand() < .4);
    let s;
    if (behind) {
      s = solveBehind(start, g.rules.bend, at, best.rad, u => g.posOf(i, g.t + lead + u), .342, .01);
      if (!s) return null;
    } else s = solve(start, g.rules.bend, at, this.rand() * 6);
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
    for (const q of g.targets(this.i)) {
      const s = refine(from, P.dir, g.rules.bend, q.at, 6, .3);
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
    P.goal = mouseFor(g.angAt(this.i, t), p.lift, p.aspect, nrm(add(P.dir, P.err)));
  }

  track(g, P) {
    const T = g.targets(this.i).find(q => q.kind === P.q.kind && (q.thing ? q.thing.id : undefined) === P.id);
    if (!T) return false;
    const lead = P.time * (P.heavy && P.held ? Math.max(g.rate, SLOW) : 1);
    const from = g.posOf(this.i, g.t + lead);
    if (!P.behind) {
      const s = refine(from, P.dir, g.rules.bend, u => T.at(u + lead), 5, .2);
      if (s.dist < 1.5) P.dir = s.dir;
    }
    this.point(g, P, g.t + lead);
    return true;
  }
}