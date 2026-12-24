import { panes, measure } from './font.js';
import { projectFast } from './lines.js';
import { nrm, sub, dot, cross, len, clamp } from './physics.js';

export const mix = (a, b, k) => a + (b - a) * k;
export const mix3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
export const s01 = (a, b, t) => {
  const u = clamp((t - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};
export const soft = (a, b, t) => {
  const u = clamp((t - a) / (b - a), 0, 1);
  return u * u * u * (u * (u * 6 - 15) + 10);
};
export const hash = n => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

export const look = (E, at, asp, focal) => {
  const F = nrm(sub(at, E));
  const S = nrm(cross(F, [0, 1, 0]));
  const U = cross(S, F);
  return { E, F, S, U, R: len(E), aspect: asp, focal };
};

export const sun = (cam, p = [0, 0, 0]) => {
  const d = nrm(sub(p, cam.E));
  const z = Math.max(.1, dot(d, cam.F));
  return [
    .5 + dot(d, cam.S) / z * cam.focal / cam.aspect / 2,
    .5 + dot(d, cam.U) / z * cam.focal / 2
  ];
};

export const PANE = {
  ruby: [1, .05, .05],
  cobalt: [.05, .2, 1],
  amber: [1, .56, .12],
  emerald: [.02, .8, .36],
  violet: [.42, .12, .95]
};

let forced = null;
const motion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') || null;
const coarse = globalThis.matchMedia?.('(hover: none) and (pointer: coarse)') || null;

export const calm = v => {
  if (v !== undefined) forced = v;
  return forced !== null && forced !== undefined ? forced : !!motion?.matches;
};

export const touch = () => !!coarse?.matches;

export const $ = q => globalThis.document?.querySelector(q) || null;

const widths = new Map();
export const wide = (s, h) => {
  let w = widths.get(s);
  if (w === undefined) {
    if (widths.size > 300) widths.clear();
    w = measure(s, 1);
    widths.set(s, w);
  }
  return w * h;
};

const folds = new Map();
export const fold = (s, h, max) => {
  const key = s + '|' + Math.round(max / h);
  const saved = folds.get(key);
  if (saved) return saved;

  const n = Math.ceil(wide(s, h) / max);
  const aim = wide(s, h) / n;
  const r = [];
  let cur = '';
  for (const word of s.split(' ')) {
    const next = cur ? cur + ' ' + word : word;
    if (cur && (wide(next, h) > max || (r.length < n - 1 && wide(next, h) > aim * 1.06))) {
      r.push(cur);
      cur = word;
    } else {
      cur = next;
    }
  }
  r.push(cur);
  if (folds.size > 200) folds.clear();
  folds.set(key, r);
  return r;
};

export const seat = (el, x, y, w, h) => {
  if (!el) return;
  const H = innerHeight / 2;
  const k = [
    innerWidth / 2 + (x - w) * H,
    H - (y + h) * H,
    w * 2 * H,
    h * H
  ].map(v => Math.round(v));
  const s = k.join(',');
  if (el._seat === s) return;
  el._seat = s;
  el.style.left = k[0] + 'px';
  el.style.top = k[1] + 'px';
  el.style.width = k[2] + 'px';
  el.style.height = k[3] + 'px';
};

export const tell = (head, sub = '') => {
  const h = $('#card h2');
  const p = $('#card p');
  if (h && h.textContent !== head) h.textContent = head;
  if (p && p.textContent !== sub) p.textContent = sub;
};

export const warmth = el => {
  try {
    return !!el && (el.matches(':hover') || el.matches(':focus-visible'));
  } catch {
    return false;
  }
};

export const TONE = {
  gold: '#ffe3ad',
  bone: '#f4e8d2',
  ruby: '#ffa898',
  cobalt: '#c4d3ff',
  violet: '#dcc0ff'
};

const GLASS = [
  [[1.15, .74, .26], [.12, .3, 1.5]],
  [[.2, 1.05, .5], [.62, .22, 1.5]],
  [[1.6, .2, .12], [1.35, .6, .16]],
  [[1.15, .74, .26], [.12, .3, 1.5]],
  [[1.25, .72, .2], [1.2, 1, .6]],
  [[.2, .42, 1.5], [.7, .85, 1.5]]
];

const HUE = {
  gold: [1.2, .62, .16, 1.3, 1.05, .62],
  bone: [1.05, .9, .7, 1.2, 1.1, .95],
  ruby: [1.3, .06, .05, 1.4, .5, .3],
  cobalt: [.16, .36, 1.5, .7, .85, 1.5],
  violet: [.6, .2, 1.5, 1, .7, 1.5]
};

const OPEN = .55;
const SHUT = .28;
const M = 32;
const X1 = new Float32Array(M + 1);
const Z1 = new Float32Array(M + 1);
const LEAD = [0, 0, 0];

const grow = (q, e) => q.map((corner, i) => {
  const next = q[(i + 1) % 4];
  const prev = q[(i + 3) % 4];
  const a = corner.map((v, j) => next[j] - v);
  const b = corner.map((v, j) => prev[j] - v);
  const al = Math.hypot(...a) || 1;
  const bl = Math.hypot(...b) || 1;
  return corner.map((v, j) => v - (a[j] / al + b[j] / bl) * e);
});

const glassCache = new Map();
const glassy = s => {
  const saved = glassCache.get(s);
  if (saved) return saved;
  const P = panes(s, { nib: .23, extra: .1, space: .8 });
  for (const p of P.panes) {
    p.mid = p.q[0].map((v, i) => (v + p.q[2][i]) / 2);
    p.lead = { ...p, q: grow(p.q, .085) };
  }
  glassCache.set(s, P);
  return P;
};

const spreads = new WeakMap();
const spread = (p, e) => {
  let bySize = spreads.get(p);
  if (!bySize) {
    bySize = new Map();
    spreads.set(p, bySize);
  }
  if (!bySize.has(e)) bySize.set(e, { ...p, q: grow(p.q, e) });
  return bySize.get(e);
};

const callSize = (asp, W, side) => Math.min(.1, Math.min(asp * 1.6, asp * 2 - side * .8) / W);
const at = [0, 0];

export class Cards {
  constructor() {
    this.leaf = null;
    this.word = null;
    this.count = 0;
    this.low = null;
    this.veil = 1;
    this.want = 1;
    this.side = .5;
    this.ground = 0;
  }

  put(o) {
    this.word = null;
    this.leaf = { t: 0, out: -1, tint: 0, ...o };
    tell(o.name, o.sub || '');
  }

  act({ name, sub = '', act, wait = 0 }) {
    const tint = act === null || act === undefined ? this.count++ % 3 : act;
    this.put({ name, sub, tint, t: -wait });
  }

  pick(name = 'Choose one', sub = 'Shoot the power you want.') {
    this.put({ name, sub, tint: 3, small: 1 });
  }

  call(text, { sub = '', tone = 'gold', life = 1.25, low, bold = false } = {}) {
    if (this.leaf && this.leaf.out < 0) this.clear();
    this.word = { text, sub, tone, life, low, bold, t: this.leaf ? -.12 : 0 };
    tell(text, sub);
  }

  hush() {
    this.clear();
    if (this.word) this.word.life = Math.min(this.word.life, Math.max(0, this.word.t) + .2);
  }

  clear() {
    if (this.leaf && this.leaf.out < 0) this.leaf.out = 0;
  }

  reset() {
    this.leaf = this.word = null;
    this.count = 0;
    this.next = undefined;
    tell('', '');
  }

  base(asp, o = null) {
    if (o && o.low !== null && o.low !== undefined) return o.low;
    if (this.low !== null && this.low !== undefined) return this.low;
    return asp > 1.2 ? -.6 : asp > .7 ? -.56 : -.36;
  }

  span(asp, o) {
    const side = this.base(asp, o) > .4 ? asp < .7 ? .34 : .1 : this.side;
    return asp * 2 - side;
  }

  size(asp) {
    const W = glassy(this.leaf.name).width;
    const width = this.base(asp) > .4 ? asp * 2 - .14 : Math.min(asp * 1.72, asp * 2 - this.side * .72);
    return Math.min(this.leaf.small ? .105 : .15, Math.min(width, 2.6) / W);
  }

  width(s) {
    return glassy(s).width;
  }

  static warm(s) {
    glassy(s);
  }

  get busy() {
    return !!(this.leaf || this.word);
  }

  bright(asp, o) {
    return Math.max(this.ground, this.base(asp, o) > 0 ? .9 : 0);
  }

  room(cam, objs) {
    const b = this.word;
    this.want = 1;
    if (!b) return;
    const asp = cam.aspect;
    const width = glassy(b.text).width;
    const W = callSize(asp, width, this.side) * width / 2;
    const y = this.base(asp, b);
    for (const o of objs || []) {
      if (o.f > 0 || projectFast(cam, o.p[0], o.p[1], o.p[2], at) === false) continue;
      const r = .8 * o.r / Math.max(2, len(sub(o.p, cam.E))) * cam.focal;
      if (Math.abs(at[0]) < W + r && at[1] > y - .16 - r && at[1] < y + .13 + r) {
        this.want = b.bold ? .92 : b.tone === 'ruby' ? .75 : .4;
      }
    }
  }

  box(asp) {
    const o = this.word || (this.leaf && this.leaf.out < 0 ? this.leaf : null);
    if (!o) return null;
    const name = o.text || o.name;
    const W = glassy(name).width;
    const h = o.text ? callSize(asp, W, this.side) : this.size(asp);
    const y = this.base(asp, o);
    const top = y + h * 1.5;
    const foot = y - (o.sub ? .17 : .04);
    return [
      0,
      (top + foot) / 2,
      Math.max(W * h, o.sub ? Math.min(this.span(asp, o), wide(o.sub, .036)) : 0) + .03,
      top - foot
    ];
  }

  step(dt) {
    this.veil += (this.want - this.veil) * (1 - Math.exp(-14 * dt));
    const a = this.leaf;
    const b = this.word;
    if (a) {
      a.t += dt;
      if (a.out >= 0) {
        a.out += dt / SHUT;
        if (a.out >= 1) {
          this.leaf = null;
          if (this.next !== undefined) {
            this.low = this.next;
            this.next = undefined;
          }
        }
      }
    }
    if (b) {
      b.t += dt;
      if (b.t > b.life) this.word = null;
    }
  }

  strike(G, b, asp) {
    const P = glassy(b.text);
    const W = P.width;
    const q = calm();
    const i = s01(0, .13, b.t);
    const vis = i * (1 - s01(b.life - .2, b.life, b.t)) * this.veil;
    const h = callSize(asp, W, this.side) * (q ? 1 : 1 + .2 * (1 - i) ** 2);
    const y0 = this.base(asp, b) - .02;
    const c = HUE[b.tone] || HUE.gold;
    const hit = q ? 0 : 1.3 * Math.exp(-b.t * 7);
    const place = (x, y) => [(x - W / 2) * h, y0 + y * h];
    const dark = vis * (.1 + .16 * this.bright(asp, b));
    for (const e of [.9, .62, .4, .22]) {
      for (const p of P.panes) G.pane(spread(p, e), place, LEAD, dark, { flat: true });
    }
    for (const p of P.panes) G.pane(p.lead, place, LEAD, vis * .85, { flat: true });
    for (const p of P.panes) {
      const v = clamp(p.mid[1] / 1.5, 0, 1);
      const l = 1.5 + hit + .06 * Math.sin(b.t * 5 + p.n);
      G.pane(p, place, [mix(c[0], c[3], v) * l, mix(c[1], c[4], v) * l, mix(c[2], c[5], v) * l], vis, { flat: true });
    }
  }

  glass(G, asp = G.aspect) {
    if (this.word && this.word.t > 0) this.strike(G, this.word, asp);
    const a = this.leaf;
    if (!a || a.t < 0) return;
    const P = glassy(a.name);
    const h = this.size(asp);
    const W = P.width;
    const quiet = calm();
    const t = a.t;
    const out = Math.max(0, a.out);
    const [c0, c1] = GLASS[a.tint] || GLASS[0];
    const vis = quiet ? s01(0, .2, t) * (1 - out) : 1 - s01(.55, 1, out);
    X1[0] = Z1[0] = 0;
    for (let i = 0; i < M; i++) {
      const u = (i + .5) / M;
      const open = quiet ? 1 : s01(u * .42, .58 + u * .42, t / OPEN);
      const shut = quiet ? 0 : s01((1 - u) * .4, .6 + (1 - u) * .4, out);
      const q = (1 - open) * 1.5 + shut * 1.65;
      X1[i + 1] = X1[i] + Math.cos(q) / M;
      Z1[i + 1] = Z1[i] + Math.sin(q) / M;
    }
    const at = u => {
      const f = clamp(u, 0, .9999) * M;
      const i = Math.floor(f);
      return [mix(X1[i], X1[i + 1], f - i), mix(Z1[i], Z1[i + 1], f - i)];
    };
    const y0 = this.base(asp);
    const place = (x, y) => {
      const [X, Z] = at(x / W);
      const k = 1 / (1 - Z * .32);
      return [(-W / 2 + X * W * k) * h + (x < 0 ? x * h : 0) + (x > W ? (x - W) * h : 0), y0 + (y - .6) * h * k + .6 * h];
    };
    const gleam = t / OPEN * 1.5 - .25;
    if (y0 > 0 || a.tint === 2) {
      for (const e of [.9, .62, .4, .22]) {
        for (const p of P.panes) G.pane(spread(p, e), place, LEAD, vis * .24, { flat: true });
      }
    }
    for (const p of P.panes) G.pane(p.lead, place, LEAD, vis * .8, { flat: true });
    for (const p of P.panes) {
      const [cx, cy] = p.mid;
      const v = clamp(cy / 1.5, 0, 1);
      const glow = Math.exp(-(((cx / W - gleam) / .12) ** 2)) * (quiet ? 0 : 1.6);
      const c = p.n % 9 === 4 ? c1 : mix3(c0, [1.2, 1.02, .72], v * .5);
      const l = 1.3 + glow + .1 * Math.sin(t * 2.2 + p.n);
      G.pane(p, place, [c[0] * l, c[1] * l, c[2] * l], vis, { flat: true });
    }
  }

  words(hud) {
    const asp = hud.a;
    const a = this.leaf;
    if (a) {
      const k = s01(.22, .5, a.t) * (1 - s01(0, .6, Math.max(0, a.out)));
      const h = a.small ? .038 : .036;
      let y = this.base(asp) - .125;
      if (a.sub) {
        const lines = fold(a.sub, h, Math.min(asp * 1.8, this.span(asp, a), 2.5));
        for (const line of lines) {
          hud.say(line, 0, y, h, { align: 'center', alpha: k, back: this.base(asp) > 0 || a.tint === 2 ? .85 : .55 });
          y -= .08;
        }
      }
    }
    const b = this.word;
    if (b && b.sub && b.t > 0) {
      const k = s01(.06, .2, b.t) * (1 - s01(b.life - .22, b.life, b.t)) * this.veil;
      const lines = fold(b.sub, .036, Math.min(asp * 1.8, this.span(asp, b)));
      for (let i = 0; i < lines.length; i++) {
        hud.say(lines[i], 0, this.base(asp, b) - .125 - i * .075, .036, { align: 'center', alpha: k, back: this.bright(asp, b) > .3 ? .85 : .55 });
      }
    }
  }
}

export const cards = new Cards();