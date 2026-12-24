import { panes } from './font.js';
import { LEAST } from './hud.js';
import { mul, add, nrm, cross, clamp } from './physics.js';
import { named } from './board.js';
import { mix, mix3, s01, soft, hash, look, sun, calm, seat, warmth, tell, wide, touch, PANE, $ } from './cards.js';

const NAME = panes('Event Horizon', { nib: .24, extra: .1, space: .8, kern: { Ev: -.12, ve: -.03, nt: -.02, Ho: .02, ri: -.05, iz: .02, or: -.02 } });
for (const p of NAME.panes) {
  p.x = (p.q[0][0] + p.q[2][0]) / 2;
  p.h1 = hash(p.n);
  p.h2 = hash(p.n + 60);
}
const RED = new Set([7, 28, 47]);
const LINE = 'The only shooter where light lies to you.';
const KEYS = [['F', 'full screen'], ['C', 'crowd screen'], ['M', 'sound']];
const OUT = .85, PXL = 1 / 540;
const LOW = [1, .3, .035], MID = [1.1, .7, .2], TOP = [1.25, 1.02, .6], BLOOD = [1.25, .06, .05];
const DUST = [1.5, .95, .45], COOL = [.7, .8, 1.5];

function plan(asp) {
  const tall = 1 - s01(.95, 1.45, asp), k = mix(1, .92, tall), dx = Math.min(.3 * k, asp * .5), y = mix(-.8, -.68, tall);
  return {
    tall,
    name: mix(-.215, -.02, tall),
    line: mix(-.352, -.155, tall),
    lineH: Math.min(.03, asp * 1.75 / wide(LINE, 1)),
    dip: mix(.463, .44, tall) / (1.55 * clamp(asp / 1.35, .62, 1)),
    doors: [
      { x: -dx, y, w: .144 * k, h: .39 * k, col: PANE.amber, style: 3, seed: 2 },
      { x: dx, y, w: .118 * k, h: .32 * k, col: PANE.cobalt, style: 2, seed: 5 }
    ]
  };
}

export class Title {
  constructor({ board = null, entry = true } = {}) {
    this.t = entry && !calm() ? 0 : 6;
    this.age = 0;
    this.rise = entry;
    this.out = -1;
    this.pick = null;
    this.done = null;
    this.hot = [0, 0];
    const b = board?.top()?.[0];
    this.choir = board?.won?.() ? .92 : b ? .5 : .34;
    this.best = b ? b.score.toLocaleString('en-US') : '';
    this.who = b ? named(b.name) : '';
    this.el = [$('#solo'), $('#duel')];
    this.el.forEach((el, i) => { if (el) el.onclick = () => this.choose(i ? 'duel' : 'solo'); });
    tell('', '');
  }

  choose(mode) {
    if (this.pick !== null) return;
    this.pick = mode;
    this.out = 0;
    this.early = this.t < 4.2;
  }

  step(dt) {
    this.age += dt;
    this.t += dt;
    for (let i = 0; i < 2; i++) {
      const on = this.pick !== null ? i === (this.pick === 'duel' ? 1 : 0) : warmth(this.el[i]);
      this.hot[i] += ((on ? 1 : 0) - this.hot[i]) * (1 - Math.exp(-11 * dt));
    }
    if (this.out >= 0 && this.done === null) {
      this.out = Math.min(1, this.out + dt / (calm() ? .4 : OUT));
      if (this.out >= 1) this.done = this.pick;
    }
  }

  view(asp) {
    const t = this.t, q = this.out < 0 || calm() ? 0 : this.out, go = soft(0, 1, q), P = this.plan = plan(asp);
    this.asp = asp;
    const d = P.doors[this.pick === 'duel' ? 1 : 0], c = [d.x, d.y + d.h * .5], s = Math.exp(3.7 * q ** 1.7), to = [mix(c[0], 0, go), mix(c[1], 0, go)];
    this.s = s;
    this.z = (x, y, k) => { const m = s ** k; return [to[0] + (x - c[0]) * m, to[1] + (y - c[1]) * m]; };

    const R = mix(22, 21.2, s01(0, 7, t)) + .4137 * Math.sin(.13 * t) - 2 * go;
    const ang = .35 + .012 * t, lift = mix(.26, .29, s01(0, 8, t)) + .018 * Math.sin(.09 * t);
    const E = mul([Math.cos(ang) * Math.cos(lift), Math.sin(lift), Math.sin(ang) * Math.cos(lift)], R + .0071);
    const f0 = nrm(mul(E, -1)), s0 = nrm(cross(f0, [0, 1, 0])), u0 = cross(s0, f0);
    const at = add(add(E, f0), u0, -P.dip - 1.35 * soft(0, .8, q));
    const cam = this.cam = look(E, at, asp, 1.55 * clamp(asp / 1.35, .62, 1) * s ** .1);
    this.R = R;
    this.f0 = f0;
    this.up = this.rise ? s01(0, .5, this.age) : 1;
    this.ready = Math.max(s01(3.9, 5, t), s01(0, .3, this.out));

    return {
      cam,
      T: 40 + t,
      objs: [],
      world: { heat: .34 + .03 * Math.sin(.31 * t) + .5 * go, lit: s01(-.3, 1.6, t), vault: s01(0, 2.5, t), choir: this.choir * s01(.6, 6.5, t), blaze: .16 * s01(3, 7, t) },
      fx: {
        flash: soft(.64, 1, q) ** 1.4,
        from: q > .45 ? [.5 + to[0] / asp / 2, .5 + to[1] / 2] : undefined,
        dim: this.up * (calm() && this.out > 0 ? 1 - this.out : 1),
        rush: go * .5,
        at: sun(cam),
        rays: s01(0, 2, t) * (.2 + .02 * Math.sin(.47 * t)) * (1 - s01(.1, .4, Math.max(0, this.out)))
      }
    };
  }

  lines(L) {
    const t = this.t, k0 = this.ready * (1 - s01(0, .5, this.out)), a = this.asp;
    if (k0 <= 0) return;
    const night = k0 * (.35 + .65 * s01(.3, .9, this.choir));
    for (const [y, w, k] of [[this.plan.name + .11, .13, .5], [this.plan.line, .1, .55], [-.95, .3, .85]]) {
      L.push(-a - 1, y, a + 1, y, w, w, 0, 0, [0, 0, 0], 0, k * night, k * night, 0, 0);
    }
    for (let i = 0; i < 54; i++) {
      const life = 9 + 8 * hash(i), ph = t / life + hash(i + 200), n = Math.floor(ph), f = ph - n, h = 7 * i + 131 * n;
      const x = (2 * hash(h) - 1) * a + .06 * Math.sin(.3 * t + i) + .05 * f;
      const y = mix(-.95, .1, hash(h + 1)) + .13 * f;
      const near = Math.exp(-(((Math.abs(x) - .3) / .5) ** 2));
      const al = Math.sin(Math.PI * f) * (.1 + .5 * near) * (.55 + .45 * Math.sin(1.7 * t + 5 * i)) * k0;
      const w = PXL * (.7 + 1.1 * hash(i + 9));
      L.push(x, y, x, y, w, w, 0, 0, x < .06 ? DUST : COOL, 1, al, al, 0, 1);
    }
  }

  glass(G) {
    const t = this.t, cam = this.cam, f0 = this.f0, R = this.R, z = this.z, asp = this.asp, P = this.plan;
    const q = this.out < 0 ? 0 : this.out, born = s01(0, .7, t), k = soft(.5, 4.1, t), low = soft(.9, 3.4, t);
    const size = Math.min(2.26, asp * 1.7), dep = mix(R + 15, 8.4, k), sc = mix(2.4, size / NAME.width * 8.4 / cam.focal, k);
    const c = add(cam.E, cam.F, dep), first = add(mul(f0, dep - R), [0, .001, 0]), second = add(c, cam.U, P.name * 8.4 / cam.focal);
    const mid = mix3(first, second, low), W = NAME.width / 2, lifted = mix(.75, 0, low), fs = dep / cam.focal;
    const place = (x, y) => {
      if (this.out > 0 && !this.early && !calm()) {
        const p = z((x - W) * size / NAME.width, P.name + y * size / NAME.width, .5);
        return add(add(c, cam.S, p[0] * fs), cam.U, p[1] * fs);
      }
      return add(add(mid, cam.S, (x - W) * sc), cam.U, (y - lifted) * sc);
    };
    const ghost = 1 - s01(1.6, 2.6, t), gone = this.early ? 1 - s01(0, .4, q) : 1 - s01(.45, .8, q);
    const warm = mix3([1.5, .95, .42], [1, .66, .2], k), shadow = warm.map(v => v * 1.5), held = s01(4.5, 6, t);
    const pass = (((t - 5.2) / 13) % 1) * 13 / 2.6 * (NAME.width + 3) - 1.5;

    for (const p of NAME.panes) {
      const w = s01(0, .5, born * 1.6 - p.h1 * .5), red = RED.has(p.n) ? k : 0;
      const tw = calm() ? 0 : Math.max(0, Math.sin(t * (.21 + .17 * p.h2) + 40 * p.h1) - .965) * 28;
      const lamp = mix(1.6, 1.12, k) * (1 + held * (.9 * Math.exp(-(((p.x - pass) / .55) ** 2)) + .55 * tw + .04 * Math.sin(.8 * t + 9 * p.h1))) * (1 + 1.2 * q);
      const glow = k < .001 ? warm.map(v => v * lamp) : (x, y) => {
        const v = clamp(y / 1.5, 0, 1), a = v < .55 ? s01(0, .55, v) : 1, b = v > .5 ? s01(.5, 1, v) : 0;
        return LOW.map((lo, i) => {
          const base = mix(mix(lo, MID[i], a), TOP[i], b), color = mix(mix(warm[i], base, k), BLOOD[i], red);
          return color * lamp;
        });
      };
      if (ghost > .01) G.pane(p, place, shadow, w * ghost, { image: 1, cut: 5 });
      G.pane(p, place, glow, w * gone, { cut: mix(5, 1.2, k) });
    }

    if (this.ready > .01) {
      for (let n = 0; n < 2; n++) {
        const i = this.pick === 'duel' ? n : 1 - n, d = P.doors[i], mine = this.out > 0 && i === (this.pick === 'duel' ? 1 : 0);
        const m = calm() ? 1 : this.s, p = calm() ? [d.x, d.y] : z(d.x, d.y, 1);
        const breath = i === 1 ? .66 + .06 * Math.sin(.9 * t + 1) : 1 + .13 * Math.sin(1.15 * t) + .05 * Math.sin(2.7 * t), h = this.hot[i];
        G.window(p[0], p[1], d.w * m * (1 + .03 * h), d.h * m * (1 + .03 * h), d.col, {
          light: this.ready * (breath + h * (i === 1 ? .75 : .5) + (mine ? .35 * q : -.5 * Math.max(0, q))) * (mine ? 1 : 1 - .7 * q),
          warm: (i === 1 ? .2 : 1.1) + .8 * h + (mine ? 1.2 * q ** 1.5 : 0),
          style: d.style,
          seed: d.seed
        });
      }
    }
  }

  words(hud) {
    const k = this.ready * this.up * (1 - s01(0, .18, this.out)), P = this.plan, asp = this.asp, t = this.t;
    for (let i = 0; i < 2; i++) {
      const d = P.doors[i];
      seat(this.el[i], d.x, d.y - .24, Math.max(d.w * 1.5, .2), d.h + .27);
      const h = this.hot[i], s = i === 1 ? 'Two players' : 'Play';
      const size = Math.min(i === 1 ? .046 : .056, 2 * Math.min(asp - Math.abs(d.x) - .03, Math.abs(d.x) + (i === 1 ? .06 : 0)) / wide(s, 1));
      const w = wide(s, size) / 2 + .045, y = d.y - (i === 1 ? .148 : .155);
      if (k <= 0) continue;
      hud.say(s, d.x, y, size, { align: 'center', alpha: k * (i === 1 ? .88 + .12 * h : 1), color: i === 1 ? '#d3ddfb' : '#ffe3ad' });
      if (h > .02) for (const e of [-1, 1]) lozenge(hud, d.x + e * (w + .012 * (1 - h)), y + size * .5, .013, k * h, i === 1 ? '#a9bfff' : '#ffc766');
    }
    if (k <= 0) return;
    hud.say(LINE, 0, P.line, P.lineH, { align: 'center', alpha: s01(4.3, 5.4, t) * k });
    const f = .75 * s01(5, 6.2, t + (calm() ? 1 : 0)) * k, x = asp - .06, h = .0235, gold = '#ffd38a';
    if (P.tall < .5) {
      const real = Math.max(1, LEAST / (h * hud.u));
      if (!touch()) for (let i = 0; i < KEYS.length; i++) {
        const [letter, meaning] = KEYS[i], y = -.94 + (2 - i) * .058 * real;
        hud.say(letter, -x, y, h, { alpha: f, color: gold });
        hud.say(meaning, -x + .052 * real, y, h, { alpha: f });
      }
      if (this.best !== '') {
        hud.say('Best today', x, -.94 + .058 * real, h, { align: 'right', alpha: f });
        hud.say(this.who + '  ' + this.best, x, -.94, h, { align: 'right', alpha: f, color: gold });
      }
    } else {
      const keys = 'F full screen     C crowd screen     M sound';
      if (!touch()) hud.say(keys, 0, -.95, Math.min(h * .95, asp * 1.8 / wide(keys, 1)), { align: 'center', alpha: f });
      if (this.best !== '') hud.say('Best today  ' + this.who + '  ' + this.best, 0, .93, h, { align: 'center', alpha: f, color: gold });
    }
  }
}

export function lozenge(hud, x, y, r, a, color) {
  const c = hud.x, X = hud.X(x), Y = hud.Y(y), u = hud.u * r;
  c.save();
  c.globalAlpha *= a;
  c.beginPath();
  c.moveTo(X, Y - 1.4 * u);
  c.lineTo(X + .8 * u, Y);
  c.lineTo(X, Y + 1.4 * u);
  c.lineTo(X - .8 * u, Y);
  c.closePath();
  c.lineWidth = .7 * u;
  c.strokeStyle = 'rgba(3,2,8,.7)';
  c.stroke();
  c.fillStyle = color;
  c.fill();
  c.restore();
}