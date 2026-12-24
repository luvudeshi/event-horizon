import { mul, add, nrm, cross, clamp } from './physics.js';
import { projectFast, Lines } from './lines.js';
import { measure } from './font.js';
import { LEAST } from './hud.js';
import { lozenge } from './title.js';
import { named } from './board.js';
import { mix, s01, soft, hash, look, sun, calm, seat, warmth, tell, wide, touch, PANE, TONE, $ } from './cards.js';

const num = n => Math.round(n).toLocaleString('en-US');
const R0 = 20.4, OUT = .8, CLEAN = /[^A-Z0-9]/g;
const GOLD = [1.75, 1.05, .4], RED = [2.7, .03, .03], BLUE = [.34, .62, 2.5];
const FAINT = { hit: [1, .6, .24], miss: [.16, .34, 1.1], boss: [1, .1, .09] };
const SIDES = [.7, 1.4, 2.4, 3.1, -2.4, -1.5, -.7];
const CANDLE = [1, .8, .5];

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

function nearest(pts) {
  let at = 0, best = 1e9;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], d = p[0] * p[0] + p[1] * p[1] + p[2] * p[2];
    if (d < best) { best = d; at = i; }
  }
  return at;
}

function poster(asp, az, t, k, dip) {
  const ang = az + .1 * Math.sin(.11 * t), lift = .33 + .015 * Math.sin(.17 * t);
  const E = mul([Math.cos(ang) * Math.cos(lift), Math.sin(lift), Math.sin(ang) * Math.cos(lift)], R0);
  const f0 = nrm(mul(E, -1)), u0 = cross(nrm(cross(f0, [0, 1, 0])), f0);
  return look(E, add(add(E, f0), u0, -dip * k), asp, 1.55 * clamp(asp / 1.35, .62, 1) * Math.exp(2.85 * (1 - k)));
}

export function choose(paths, cam, y0 = .47, max = 7) {
  const hole = 2.5 / cam.R * cam.focal, found = [], q = [0, 0];
  for (let i = 0; i < paths.length; i++) {
    const f = paths[i];
    if (f.owner === 'boss' || f.pts.length < 4) continue;
    let turn = 0, worst = 0, d0 = 0, ok = 0, lost = 0, long = 0, px = 0, py = 0, sx = 0, sy = 0, last = null, on = false;
    for (const p of f.fine || f.pts) {
      if (!projectFast(cam, p[0], p[1], p[2], q)) {
        if (on) worst += .5;
        on = false;
        continue;
      }
      if (!on) {
        if (ok === 0) { sx = q[0]; sy = q[1]; }
        on = true; ok++; px = q[0]; py = q[1]; last = null;
        continue;
      }
      const dx = q[0] - px, dy = q[1] - py, l = Math.hypot(dx, dy);
      if (q[1] > 1.05 || Math.abs(q[0]) > cam.aspect) lost++;
      if (Math.hypot(q[0], q[1] - y0) < hole) lost += 1.5;
      if (l > .5) worst += .7;
      if (l < .012) continue;
      px = q[0]; py = q[1]; ok++; long += l;
      const h = Math.atan2(dy, dx);
      if (last !== null) {
        const d = wrap(h - last);
        turn += d;
        if (d * d0 < 0 && Math.abs(d) > .02) worst += 2.2 * Math.abs(d);
        if (Math.abs(d) > .05) d0 = d;
        if (Math.abs(d) > .2 && Math.abs(d) > 8 * l) worst += 1.5 * Math.abs(d);
      }
      last = h;
    }
    if (ok > 4) {
      const score = Math.min(Math.abs(turn), 3.6) + .5 * Math.min(long, 2) - 2 * worst - 2.2 * lost / ok - 3 * clamp(y0 - .42 - Math.min(py, sy), 0, .5) + (f.hit ? .4 : 0);
      found.push({ i, own: f.owner, score, a: Math.atan2(py - y0, px), s: Math.atan2(sy - y0, sx) });
    }
  }
  found.sort((a, b) => b.score - a.score);
  const out = [];
  for (const gap of [.42, .2, 0]) for (const c of found) {
    if (out.length >= max) break;
    if (out.includes(c) || gap < .3 && out.length >= 4 || c.score < .3) continue;
    if (out.every(o => Math.abs(wrap(o.a - c.a)) + .5 * Math.abs(wrap(o.s - c.s)) > gap)) out.push(c);
  }
  return { hero: new Map(out.map((c, i) => [c.i, i])), best: out[0]?.i ?? -1, sum: out.reduce((n, c) => n + c.score, 0) };
}

export class End {
  constructor(S, board) {
    this.S = S;
    this.board = board;
    this.t = 0;
    this.out = -1;
    this.done = null;
    this.hot = [0, 0];
    this.duel = S.mode === 'duel';
    this.choir = S.choir ?? 0;
    const g = S.g, p = g.players[0];
    this.score = p.score;
    this.flare = 0;
    this.ini = '';
    this.saved = null;
    this.shot = false;
    this.rank = this.duel ? 0 : board.rank(p.score);
    this.wantsInitials = !this.duel && p.score > 0 && this.rank <= 10;
    this.paths = (S.art || []).map((q, i) => {
      const all = g.paths?.[i];
      return all && all.owner === q.owner && all.pts.length > q.pts.length ? { ...q, fine: all.pts } : q;
    }).filter(q => q.pts.length > 3);
    this.held = [];
    if (!this.paths.length) this.base = g.angAt?.(0, g.t) || 0;
    else {
      let x = 0, z = 0;
      for (const q of this.paths) if (q.owner === 0) { x += q.pts[0][0]; z += q.pts[0][2]; }
      this.base = x === 0 && z === 0 ? 0 : Math.atan2(z, x);
    }
    this.tops();
    this.facts();
    this.dom();
  }

  tops() {
    const top = this.board.top().map((e, i) => ({ name: e.name, score: e.score, at: i + 1, me: !!this.saved && e.id === this.saved.id }));
    if (this.wantsInitials) {
      top.splice(this.rank - 1, 0, { name: null, score: this.score, me: true });
      top.splice(10);
      top.forEach((e, i) => { e.at = i + 1; });
    }
    this.count = top.length;
    const five = top.slice(0, 5), mine = top.find(e => e.me);
    while (five.length < 5) five.push(null);
    if (!this.duel && this.score > 0 && !five.some(e => e?.me)) five.push(mine || { name: 'You', score: this.score, at: 0, me: true });
    this.row = five;
    this.tenth = top[9]?.score || 0;
  }

  facts() {
    const g = this.S.g, p = g.players[0];
    const n = (k, one, many = one + 's') => `${k} ${k === 1 ? one : many}`;
    if (this.duel) {
      this.head = g.winner < 0 ? 'A draw' : `Player ${g.winner + 1} wins`;
      this.stats = [];
      return;
    }
    const b = g.boss, hits = Math.min(p.hits, p.shots);
    this.stats = [
      ['Shots that hit', p.shots ? `${hits} of ${p.shots}` : 'none fired'],
      ['Best run', n(p.best, 'hit')],
      ['Sharpest bend', n(Math.round(p.bent), 'degree')],
      ['The seraph', !b ? 'never met' : b.hp <= 0 ? 'destroyed' : b.hp === b.max ? 'unhurt' : `${n(b.hp, 'eye')} left`]
    ];
  }

  get line() {
    if (this.duel) return 'First to five hits';
    if (this.score <= 0) return this.count ? 'The light got away. Try again.' : 'Nobody is up here yet. Try again.';
    if (this.wantsInitials && !this.shot) {
      if (this.ini.length < 3) return (`Number ${this.rank} today. ${touch() ? this.ini ? '' : 'Tap your window to sign it.' : 'Type your initials.'}`).trim();
      return touch() ? 'Press Done to keep it.' : 'Press Enter to keep it.';
    }
    if (this.rank <= 10) return `Number ${this.rank} today`;
    return `${num(Math.max(1, this.tenth - this.score + 1))} more for the ten best today`;
  }

  dom() {
    this.box = $('#ini');
    const f = $('#who');
    this.el = [$('#again'), $('#pic')];
    if (this.box) {
      this.box.value = '';
      this.box.oninput = () => this.set(this.box.value);
      this.box.disabled = !this.wantsInitials;
    }
    if (f) f.onsubmit = e => { e.preventDefault(); this.save(); };
    if (this.el[0]) this.el[0].onclick = () => this.leave();
    this.list();
    const stats = $('#stats');
    if (stats) {
      const children = [];
      for (const [a, b] of this.stats) {
        const dt = stats.ownerDocument.createElement('dt'), dd = stats.ownerDocument.createElement('dd');
        dt.textContent = a; dd.textContent = b;
        children.push(dt, dd);
      }
      stats.replaceChildren(...children);
    }
    if (this.duel) tell(this.head, this.S.g.players.map((p, i) => `Player ${i + 1}: ${p.hits}`).join('. '));
    else tell(`Your score is ${num(this.score)}`, this.line);
  }

  list() {
    const ol = $('#board ol');
    if (!ol) return;
    const children = [];
    for (const e of this.row) if (e) {
      const li = ol.ownerDocument.createElement('li');
      li.textContent = `${named(e.name, e.me) || 'You'} ${num(e.score)}`;
      children.push(li);
    }
    ol.replaceChildren(...children);
  }

  set(v) {
    if (!this.wantsInitials) return;
    const was = this.ini.length;
    this.ini = String(v).toUpperCase().replace(CLEAN, '').slice(0, 3);
    if (this.ini.length > was) this.tick = 1;
    this.blink = 0;
    if (this.box && this.box.value !== this.ini) this.box.value = this.ini;
  }

  type(key) {
    if (!this.wantsInitials || this.out >= 0) return false;
    if (key === 'Enter') { this.save(); return true; }
    if (key === 'Backspace') { this.set(this.ini.slice(0, -1)); return true; }
    if (/^[A-Z0-9]$/i.test(key)) {
      if (this.ini.length < 3) this.set(this.ini + key);
      return true;
    }
    return false;
  }

  save() {
    if (!this.wantsInitials) return this.saved;
    this.saved = this.board.add(this.ini || 'YOU', this.score);
    this.wantsInitials = false;
    this.flare = 1;
    this.tops();
    this.list();
    if (this.box) { this.box.blur(); this.box.disabled = true; }
    tell(`Saved as ${named(this.saved.name, true)}`, this.line);
    return this.saved;
  }

  leave() {
    if (this.out >= 0) return;
    this.save();
    this.out = 0;
  }

  step(dt) {
    this.t += dt;
    this.blink = (this.blink || 0) + dt;
    this.flare *= Math.exp(-2.2 * dt);
    this.tick = (this.tick || 0) * Math.exp(-9 * dt);
    for (let i = 0; i < 2; i++) this.hot[i] += ((warmth(this.el[i]) ? 1 : 0) - this.hot[i]) * (1 - Math.exp(-11 * dt));
    if (this.out >= 0 && !this.done) {
      this.out = Math.min(1, this.out + dt / (calm() ? .4 : OUT));
      if (this.out >= 1) this.done = 'again';
    }
  }

  plan(asp) {
    const tall = asp < 1.5, squat = tall && asp > 1, thin = asp < .72;
    const u = typeof window === 'undefined' ? 540 : window.innerHeight / 2;
    const low = tall ? 1 : Math.min(2.6, Math.max(1, 1.02 * LEAST / (.024 * u)));
    if (this.pl?.asp === asp && this.pl.low === low && this.pl.of === this.row) return this.pl;
    const g = Math.min(1, (low - 1) / 1.3);
    const row = thin && this.row.length > 5 ? [...this.row.slice(0, 4), this.row[5]] : this.row;
    const n = this.duel ? 2 : row.length, six = n > 5 ? .16 : 0;
    const room = tall ? 1.92 * asp : Math.min(six ? 2 : 2.1, 1.18 * asp);
    const w = Math.min(this.duel ? tall ? .13 : .2 : squat ? .132 : .172, room / ((n - 1 + six) * 2.42 + 2.84));
    const gap = w * 2.42 * (this.duel ? 1.25 : 1), h = w * 2.72;
    const foot = tall ? thin ? -.4 : squat ? -.57 : -.52 : -.905;
    const x0 = -(n - 1 + six) * gap / 2, xs = Array.from({ length: n }, (_, i) => x0 + gap * (i + (i > 4 ? six : 0))), top = foot + h;
    const big = Math.min(this.duel ? .16 : .185, (tall ? 1.55 : 1.9) * asp / wide(this.duel ? this.head : num(Math.max(this.score, 1)), 1), squat ? .125 : tall ? .15 : 1);
    const lineY = top + (tall ? .06 : .035), lineH = Math.min(.04, asp * 1.8 / wide(this.line, 1)), scoreY = lineY + (this.duel ? .19 : .155) + (tall ? .02 : 0);
    const doors = thin ? [
      { x: -.46 * asp, y: -.86, w: .062, h: .175 }, { x: .46 * asp, y: -.86, w: .054, h: .152 }
    ] : tall ? [
      { x: asp - .53, y: -.86, w: .066, h: .19 }, { x: asp - .17, y: -.86, w: .054, h: .155 }
    ] : [
      { x: asp - .54 - .17 * g, y: -.81, w: .078, h: .225 }, { x: asp - .165 - .075 * g, y: -.81, w: .062, h: .18 }
    ];
    const hide = scoreY + 1.5 * big, hole = clamp(hide + .3, .452, .7);
    const statsGap = Math.max(.058, .045 * low);
    let stats = thin ? [-.285, -.505, .053, .315] : tall ? [-asp + .05, -.7, .058, .315] : [
      -asp + .07 - .02 * g, Math.max(-.68, -.93 + 3 * statsGap), statsGap,
      Math.max(.315, wide('Sharpest bend', .024 * low) + .05)
    ];
    if (!tall && low > 1 && stats[0] + stats[3] + wide('139 degrees', .024 * low) > xs[0] - 1.3 * w - .02) stats = null;
    return this.pl = {
      asp, low, of: this.row, row, tall, nameY: thin ? 1.04 : .86, w, gap, h, xs, foot, big, lineY, lineH, scoreY, doors, hole,
      dip: hole / (1.55 * clamp(asp / 1.35, .62, 1)), hide,
      stats
    };
  }

  frame(asp) {
    const P = this.plan(asp);
    if (this.asp !== asp) {
      this.asp = asp;
      this.todo = this.rk ? [this.side] : this.az !== undefined ? [this.az] : SIDES.slice();
      this.rk = null;
      this.held = [];
      this.kept = [];
    }
    while (this.todo.length) {
      const o = this.todo.shift(), r = choose(this.paths, poster(asp, this.base + o, 0, 1, P.dip), P.hole, 6);
      if (!this.rk || r.sum > this.rk.sum) { this.rk = r; this.side = o; }
      if (this.t < .15 && !calm()) break;
    }
  }

  view(asp) {
    this.frame(asp);
    const P = this.plan(asp), k = this.k = calm() ? 1 : soft(.05, 1.7, this.t), out = Math.max(0, this.out);
    const cam = this.cam = poster(asp, this.base + this.side, this.t, k, P.dip), hole = sun(cam);
    this.hx = (hole[0] * 2 - 1) * asp;
    this.hy = hole[1] * 2 - 1;
    this.rh = 2.72 / R0 * cam.focal;
    return {
      cam, T: 200 + this.t, objs: [],
      world: { heat: .3, lit: s01(0, .5, this.t) * .5, vault: s01(.4, 1.6, this.t), quiet: .45, choir: this.choir },
      fx: { dim: s01(0, calm() ? .5 : .12, this.t) * (calm() ? 1 - out : 1), cut: calm() ? 0 : out, at: hole, rays: .14 * k }
    };
  }

  veil(x, y) {
    const h = this.pl.hide;
    return s01(h - .02, h + .3, y) * s01(.94, 1.16, Math.hypot(x - this.hx, y - this.hy) / this.rh) * (1 - s01(.8 * this.asp, .99 * this.asp, Math.abs(x))) * (1 - .97 * s01(.62, 1, y));
  }

  lines(L) {
    const hero = this.rk.hero, n = this.paths.length, grown = this.t > .9 + .4 + 1.6 + 1.2;
    this.turn = ((this.turn || 0) + 1) % 3;
    const P = this.plan(this.asp);
    const night = s01(.6, 1.8, this.t) * (1 - Math.max(0, this.out));
    for (const [y, w, alpha] of [[-1, .5, 1], [-.74, .22, .62], ...(P.tall ? [[-.45, .24, .7]] : []), [P.scoreY, .16, .6]]) {
      const x = y === P.scoreY ? .5 * Math.min(1, this.asp) : this.asp + 1;
      L.push(-x, y, x, y, w, w, 0, 0, [0, 0, 0], 0, alpha * night, alpha * night, 0, 0);
    }
    L.push = (...a) => {
      a[10] *= this.veil(a[0], a[1]);
      a[11] *= this.veil(a[2], a[3]);
      return Lines.prototype.push.apply(L, a);
    };
    try {
      for (let q = 0; q < 3; q++) {
        const old = grown && this.kept[q];
        if (old && q !== this.turn) {
          while (L.data.length < (L.n + old.n) * 16) {
            const d = new Float32Array(L.data.length * 2);
            d.set(L.data);
            L.data = d;
          }
          L.data.set(old.d.subarray(0, old.n * 16), L.n * 16);
          L.n += old.n;
          continue;
        }
        const from = L.n;
        for (let i = q; i < n; i += 3) {
          if (hero.has(i)) continue;
          if (n > 110 && Math.floor(i * 110 / n) === Math.floor((i - 1) * 110 / n)) continue;
          this.stroke(L, i, false);
        }
        if (grown) {
          const m = L.n - from;
          const keep = this.kept[q] || (this.kept[q] = { d: new Float32Array(0), n: 0 });
          if (keep.d.length < m * 16) keep.d = new Float32Array(m * 20);
          keep.d.set(L.data.subarray(from * 16, L.n * 16), 0);
          keep.n = m;
        }
      }
      for (const i of hero.keys()) this.stroke(L, i, true);
    } finally {
      delete L.push;
    }
  }

  stroke(L, i, H) {
    const f = this.paths[i], n = this.paths.length, top = i === this.rk.best && !this.duel;
    const j = H ? this.rk.hero.get(i) * .15 : .4 + i * Math.min(.022, 1.6 / n);
    const since = (this.t - .9 - j) * .9, k = clamp(since, 0, 1);
    if (k <= 0) return;
    const two = f.owner === 1, boss = f.owner === 'boss';
    const colour = top ? RED : H ? two ? BLUE : GOLD : boss ? FAINT.boss : this.duel ? two ? FAINT.miss : FAINT.hit : f.hit ? FAINT.hit : FAINT.miss;
    if (H) {
      const pts = f.fine || f.pts, e = pts.length, a = Math.max(2, Math.ceil(e * k)), from = L.n, grown = s01(.75, 1.7, since);
      L.path(a < e ? pts.slice(0, a) : pts, colour, { width: top ? 3 : 2.3, step: .06, halo: .9 });
      this.taper(L, from, grown);
      if (grown < 1) L.dot(pts[a - 1], colour.map(c => c * 2), 5, 1 - s01(.9, 1.3, since));
      return;
    }
    const o = { width: .75, alpha: .15 * Math.min(1, Math.sqrt(45 / n)), step: .14, halo: .2, fade: k < 1 ? 0 : 1 };
    let h = this.held[i];
    if (!h) {
      const pts = f.pts, e = pts.length, a = Math.max(1, Math.ceil(e * k)), m = Math.min(nearest(pts), a - 2);
      h = [m > 0 ? pts.slice(0, m + 1).reverse() : null, pts.slice(Math.max(0, m), a)];
      if (k >= 1) this.held[i] = h;
    }
    if (h[0]) L.path(h[0], colour, { ...o, fade: 1 });
    L.path(h[1], colour, o);
  }

  taper(L, from, grown) {
    const d = L.data, S = 16, H = .44, n = L.n - from;
    if (n < 1) return;
    const E = this.env = this.env?.length >= 2 * n + 2 ? this.env : new Float32Array(3 * n + 3);
    const long = q => Math.hypot(d[q + 2] - d[q], d[q + 3] - d[q + 1]);
    const seen = q => s01(.9, 1.2, Math.hypot(d[q] - this.hx, d[q + 1] - this.hy) / this.rh);
    const apart = q => Math.abs(d[q] - d[q - S + 2]) + Math.abs(d[q + 1] - d[q - S + 3]) > .004;
    const ease = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
    let all = 0;
    for (let i = 0; i < n; i++) all += long((from + i) * S);
    const F = clamp(.46 * all, .12, .95);
    let e = 0, h = 1, run = 0;
    E[0] = 0;
    E[n + 1] = 1;
    for (let i = 0; i < n; i++) {
      const q = (from + i) * S;
      if (i > 0 && apart(q)) { h = 0; E[n + 1 + i] = 0; }
      run += long(q);
      e = Math.min(run / F, mix(1, (all - run) / F, grown), 1);
      h = Math.min(h + long(q) / H, 1, seen(q + 2));
      E[i + 1] = e;
      E[n + 2 + i] = h;
    }
    h = 1;
    for (let i = n - 1; i >= 0; i--) {
      const q = (from + i) * S;
      h = Math.min(h, E[n + 2 + i]);
      const B = ease(E[i + 1]) * ease(h);
      h = Math.min(h + long(q) / H, 1, seen(q));
      const A = ease(E[i]) * ease(Math.min(h, E[n + 1 + i]));
      if (i > 0 && apart(q)) h = 0;
      d[q + 12] *= A;
      d[q + 13] *= B;
      d[q + 4] *= .35 + .65 * A;
      d[q + 5] *= .35 + .65 * B;
    }
  }

  glass(G) {
    const t = this.t, P = this.plan(this.asp), g = this.S.g, hue = [PANE.ruby, PANE.cobalt, PANE.emerald, PANE.violet];
    if (this.duel) {
      for (let i = 0; i < 2; i++) {
        const k = soft(1.6 + .2 * i, 2.7 + .2 * i, t), won = g.winner === i || g.winner < 0;
        G.window(P.xs[i], P.foot, P.w, P.h, i ? PANE.cobalt : PANE.amber, { light: k * (won ? 1.05 + .08 * Math.sin(1.2 * t) : .3), warm: won ? .8 : .1, style: 4, seed: 11 + i });
      }
    } else {
      let h = 0;
      for (let i = 0; i < P.row.length; i++) {
        const e = P.row[i], k = soft(1.5 + .12 * i, 2.5 + .12 * i, t), me = e?.me;
        const colour = me ? PANE.amber : hue[h++ % 4], ask = me && this.wantsInitials ? .12 * Math.sin(3 * t) : 0;
        G.window(P.xs[i], P.foot, P.w, P.h - i * P.w * .07, colour, {
          light: k * (!e ? .075 : me ? 1.05 + ask + 1.5 * this.flare + .06 * Math.sin(1.3 * t) : .3 + .02 * Math.sin(.7 * t + 2 * i)),
          warm: me ? .9 + 2 * this.flare : .1, style: 4, seed: 11 + i
        });
      }
    }
    if (!this.shot) for (let i = 0; i < 2; i++) {
      const d = P.doors[i], k = s01(2.1 + .15 * i, 2.8 + .15 * i, t), h = this.hot[i];
      G.window(d.x, d.y, d.w * (1 + .04 * h), d.h * (1 + .04 * h), i ? PANE.violet : CANDLE, {
        light: k * ((i ? .5 : .85) + .05 * Math.sin(1.1 * t + i) + .7 * h), warm: .2 + h, style: i ? 2 : 3, seed: 4 + i
      });
    }
  }

  words(hud) {
    const P = this.plan(this.asp), u = hud.u, off = 1 - s01(0, .45, this.out), k = s01(1, 1.6, this.t) * off, z = P.w;
    for (let i = 0; i < 2; i++) seat(this.el[i], P.doors[i].x, P.doors[i].y - .11, .135, P.doors[i].h + .13);
    const ink = (me, extra = {}) => ({ align: 'center', color: me ? '#1a0d05' : '#fbf1dd', ...(me ? { back: 0, bevel: false, shade: 0 } : { bevel: false, shade: .06 }), ...extra });
    if (this.duel) {
      const g = this.S.g;
      hud.say(this.head, 0, P.scoreY, P.big, { align: 'center', alpha: k, extra: .06, nib: .235, glow: u * .02, color: g.winner === 1 ? '#dfe7ff' : '#fff0d2' });
      for (let i = 0; i < this.S.g.players.length; i++) {
        const p = this.S.g.players[i], q = s01(2.2 + .2 * i, 2.8 + .2 * i, this.t) * off, won = i === 0 && g.winner !== 1, x = P.xs[i];
        hud.say(String(p.hits), x, P.foot + .86 * z, .45 * z, ink(won, { alpha: q, nib: .23 }));
        hud.say(p.hits === 1 ? 'hit' : 'hits', x, P.foot + .4 * z, .25 * z, ink(won, { alpha: q }));
        hud.say(`Player ${i + 1}`, x, P.foot + P.h + .035, .042, { align: 'center', alpha: q, color: i ? TONE.cobalt : TONE.gold });
      }
    } else {
      hud.say(num(this.score * soft(1, 2.4, this.t)), 0, P.scoreY, P.big, { align: 'center', alpha: k, extra: .06, nib: .235, glow: u * .02, color: '#fff0d2' });
      hud.say(this.line, 0, P.lineY, Math.min(P.lineH, this.asp * 1.8 / wide(this.line, 1)), { align: 'center', alpha: s01(1.7, 2.3, this.t) * off, color: '#ffd38a' });
      for (let i = 0; i < P.row.length; i++) {
        const e = P.row[i];
        if (!e) continue;
        const q = s01(2 + .12 * i, 2.5 + .12 * i, this.t) * off, x = P.xs[i], me = e.me, h = P.h - .07 * i * z;
        if (e.at !== 0 && .16 * z * u >= 9) hud.say(String(e.at), x, P.foot + h - .565 * z, .16 * z, ink(me, { alpha: q, nib: .22 }));
        if (me && this.wantsInitials && !this.shot) this.write(hud, x, P, q);
        else {
          const s = named(e.name || this.ini, me) || 'You';
          hud.say(s, x, P.foot + P.nameY * z, Math.min(.37 * z, 1.5 * z / wide(s, 1)), ink(me, { alpha: q, nib: .21 }));
        }
        hud.say(num(e.score), x, P.foot + .3 * z, Math.min(.27 * z, 1.55 * z / wide(num(e.score), 1)), ink(me, { alpha: q, extra: .1 }));
      }
      if (P.stats) {
        const [sx, sy, gap, dx] = P.stats;
        for (let i = 0; i < this.stats.length; i++) {
          const [a, b] = this.stats[i], q = .85 * s01(2.4 + .12 * i, 3 + .12 * i, this.t) * off, y = sy - i * gap;
          hud.say(a, sx, y, .024, { alpha: q, color: '#c9b795' });
          hud.say(b, sx + dx, y, .024, { alpha: q });
        }
      }
    }
    if (this.box) {
      const i = Math.max(0, P.row.findIndex(e => e?.me)), X = P.xs[i] || 0;
      seat(this.box, X, P.foot + .7 * z, .85 * z, .75 * z);
    }
    if (this.shot) hud.say('Event Horizon', this.asp - .07, -.9, .046, { align: 'right', color: '#ffd38a' });
    else for (let i = 0; i < 2; i++) {
      const d = P.doors[i], q = s01(2.3 + .15 * i, 2.9 + .15 * i, this.t) * off, h = this.hot[i], s = i ? 'Save picture' : 'Next player';
      const size = Math.min(i ? .029 : .034, P.tall ? .82 * this.asp / wide(s, 1) : 1), y = d.y - .105;
      hud.say(s, d.x, y, size, { align: 'center', alpha: q * (i ? .9 : 1), color: h > .5 ? '#ffffff' : i ? '#e3d2ff' : '#fff0d2' });
      if (h > .02) for (const e of [-1, 1]) lozenge(hud, d.x + e * (wide(s, size) / 2 + .022), y + .5 * size, .008, q * h, '#ffc766');
    }
  }

  write(hud, x, P, q) {
    const z = P.w, u = hud.u, h = Math.max(.37 * z, 9 / u), y = P.foot + P.nameY * z, c = hud.x, s = named(this.ini, true);
    const W = text => text ? measure(text, h * u) / u : 0, cell = .42 * z, whole = W(s), left = x - (whole + (3 - s.length) * cell) / 2, pop = 1 + .35 * this.tick;
    for (let i = 0; i < s.length; i++) {
      const w = W(s[i]), m = i === s.length - 1 ? pop : 1;
      hud.say(s[i], left + W(s.slice(0, i + 1)) - w / 2, y, h * m, { color: '#1a0d05', back: 0, bevel: false, shade: 0, alpha: q, nib: .21, align: 'center', swell: m });
    }
    for (let i = s.length; i < 3; i++) {
      const now = i === s.length, w = .17 * z * u, r = (now ? .1 : .05) * z * u;
      const X = hud.X(left + whole + (i - s.length + .5) * cell + (s ? .05 * z : 0)), Y = hud.Y(y);
      c.save();
      c.globalAlpha *= q * (now ? this.blink % 1 < .6 ? 1 : .2 : .55);
      c.fillStyle = '#1a0d05';
      c.beginPath();
      c.moveTo(X - w, Y);
      c.lineTo(X - w + r, Y - r);
      c.lineTo(X + w, Y - r);
      c.lineTo(X + w - r, Y);
      c.closePath();
      c.fill();
      c.restore();
    }
  }

  capture(gl, ov) {
    const canvas = document.createElement('canvas');
    canvas.width = gl.width;
    canvas.height = gl.height;
    const c = canvas.getContext('2d');
    c.drawImage(gl, 0, 0);
    c.drawImage(ov, 0, 0, canvas.width, canvas.height);
    return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  }
}

const nHits = n => `${n} ${n === 1 ? 'hit' : 'hits'}`;