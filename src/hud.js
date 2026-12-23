import { dot, sub, clamp } from './physics.js';
import { projectFast } from './lines.js';
import { write, measure } from './font.js';

export const INK = {
  you: '255,196,104',
  two: '146,178,255',
  boss: '255,92,62',
  gold: '255,211,138',
  white: '244,232,210'
};
export const BONE = '#f4e8d2';
export const GILT = '#e9bd74';
export const LEAD = 'rgba(4,2,8,.72)';
export const LEAST = 9;

const TAU = Math.PI * 2;
const tmp = [0, 0, 0];
const mix = (a, b, k) => a + (b - a) * k;
const Path = globalThis.Path2D || class {
  moveTo() {}
  lineTo() {}
  quadraticCurveTo() {}
  bezierCurveTo() {}
  arc() {}
  closePath() {}
  addPath() {}
  rect() {}
  ellipse() {}
};

const PETAL = new Path();
PETAL.moveTo(0, -1.3);
PETAL.quadraticCurveTo(.32, -1.6, 0, -1.94);
PETAL.quadraticCurveTo(-.32, -1.6, 0, -1.3);
PETAL.closePath();

const QUATRE = new Path();
const quatreD = .74;
for (let i = 0; i < 4; i++) {
  const a = i * TAU / 4;
  QUATRE.arc(Math.cos(a) * quatreD, Math.sin(a) * quatreD, quatreD, a - TAU / 4, a + TAU / 4);
}
QUATRE.closePath();

const TICKS = new Path();
for (let i = 0; i < 4; i++) {
  const a = i * TAU / 4;
  const q = (x, y) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  let p = q(.98, -.11);
  TICKS.moveTo(p[0], p[1]);
  p = q(.98, .11);
  TICKS.lineTo(p[0], p[1]);
  p = q(.5, 0);
  TICKS.lineTo(p[0], p[1]);
  TICKS.closePath();
}

const SPEARS = new Path();
for (let i = 0; i < 4; i++) {
  const a = (i + .5) * TAU / 4;
  const q = (x, y) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  let p = q(2.38, 0);
  SPEARS.moveTo(p[0], p[1]);
  p = q(2.62, -.2);
  SPEARS.lineTo(p[0], p[1]);
  p = q(3.3, 0);
  SPEARS.lineTo(p[0], p[1]);
  p = q(2.62, .2);
  SPEARS.lineTo(p[0], p[1]);
  SPEARS.closePath();
}

const GEM = new Path();
GEM.moveTo(0, -1);
GEM.lineTo(.62, 0);
GEM.lineTo(0, 1);
GEM.lineTo(-.62, 0);
GEM.closePath();

const LOZENGE = new Path();
LOZENGE.moveTo(0, -1);
LOZENGE.lineTo(1, 0);
LOZENGE.lineTo(0, 1);
LOZENGE.lineTo(-1, 0);
LOZENGE.closePath();

const CORNER = new Path();
CORNER.moveTo(1, 0);
CORNER.quadraticCurveTo(.3, 0, -.16, -.16);
CORNER.quadraticCurveTo(0, .3, 0, 1);

const CUSPS = new Path();
for (const [x, y] of [[1.16, 0], [0, 1.16]]) {
  CUSPS.moveTo(x - .15, y);
  CUSPS.lineTo(x, y - .15);
  CUSPS.lineTo(x + .15, y);
  CUSPS.lineTo(x, y + .15);
  CUSPS.closePath();
}

const ARCH = new Path();
ARCH.moveTo(-1, 1);
ARCH.lineTo(-1, -.2);
ARCH.quadraticCurveTo(-1, -.95, 0, -1.55);
ARCH.quadraticCurveTo(1, -.95, 1, -.2);
ARCH.lineTo(1, 1);

const SILL = new Path();
SILL.moveTo(-1.18, 1);
SILL.lineTo(-.55, 1);
SILL.moveTo(1.18, 1);
SILL.lineTo(.55, 1);

const HEAD = new Path();
HEAD.moveTo(1.25, 0);
HEAD.quadraticCurveTo(.1, -.3, -.62, -.95);
HEAD.quadraticCurveTo(-.3, 0, -.62, .95);
HEAD.quadraticCurveTo(.1, .3, 1.25, 0);
HEAD.closePath();

const LID = new Path();
LID.moveTo(-1.15, -.05);
LID.quadraticCurveTo(0, .75, 1.15, -.05);

const LASHES = new Path();
LASHES.moveTo(-.62, .22);
LASHES.lineTo(-.85, .62);
LASHES.moveTo(0, .35);
LASHES.lineTo(0, .85);
LASHES.moveTo(.62, .22);
LASHES.lineTo(.85, .62);

const FLAME = new Path();
FLAME.moveTo(0, -.5);
FLAME.bezierCurveTo(.06, -.3, .13, -.2, .115, -.09);
FLAME.bezierCurveTo(.1, .03, -.1, .03, -.115, -.09);
FLAME.bezierCurveTo(-.13, -.2, -.02, -.26, 0, -.5);
FLAME.closePath();

function bell(p, k) {
  p.moveTo(-.95 * k, .72 * k);
  p.bezierCurveTo(-.55 * k, .4 * k, -.75 * k, -.75 * k, 0, -.95 * k);
  p.bezierCurveTo(.75 * k, -.75 * k, .55 * k, .4 * k, .95 * k, .72 * k);
  p.closePath();
}

const SIGNS = {};

SIGNS.split = new Path();
SIGNS.split.moveTo(0, .95);
SIGNS.split.quadraticCurveTo(-.78, 0, 0, -1.3);
SIGNS.split.quadraticCurveTo(.78, 0, 0, .95);
SIGNS.split.closePath();
for (const k of [-1, 1]) {
  SIGNS.split.moveTo(.2 * k, .98);
  SIGNS.split.quadraticCurveTo(.62 * k, .2, 1.4 * k, -.3);
  SIGNS.split.quadraticCurveTo(1.3 * k, 1.12, .2 * k, .98);
  SIGNS.split.closePath();
}

SIGNS.blast = new Path();
for (let i = 0; i < 16; i++) {
  const a = i * TAU / 16 - TAU / 4;
  const r = i % 2 ? .42 : i % 4 ? .78 : 1.08;
  const x = Math.cos(a) * r;
  const y = Math.sin(a) * r;
  if (i === 0) SIGNS.blast.moveTo(x, y);
  else SIGNS.blast.lineTo(x, y);
}
SIGNS.blast.closePath();

SIGNS.echo = new Path();
bell(SIGNS.echo, 1.05);
const echoInner = new Path();
bell(echoInner, .74);
bell(echoInner, .42);
SIGNS.echo.addPath(echoInner, { e: 0, f: .06 });
SIGNS.echo.moveTo(.2, .9);
SIGNS.echo.arc(0, .9, .2, 0, TAU);

SIGNS.lens = new Path();
SIGNS.lens.moveTo(-1.1, 0);
SIGNS.lens.quadraticCurveTo(0, -1.25, 1.1, 0);
SIGNS.lens.quadraticCurveTo(0, 1.25, -1.1, 0);
SIGNS.lens.closePath();
SIGNS.lens.moveTo(.36, 0);
SIGNS.lens.arc(0, 0, .36, 0, TAU);

export class Hud {
  constructor(canvas) {
    this.cv = canvas;
    this.x = canvas.getContext('2d');
    this.fixed = null;
    this.made = new Map();
  }

  begin() {
    const d = this.fixed ? 1 : Math.min(devicePixelRatio || 1, 2);
    const [W, H] = this.fixed || [innerWidth, innerHeight];
    const w = Math.round(W * d);
    const h = Math.round(H * d);
    if (this.cv.width !== w || this.cv.height !== h) {
      this.cv.width = w;
      this.cv.height = h;
      this.made.clear();
    }
    this.W = W;
    this.H = H;
    this.d = d;
    this.x.setTransform(d, 0, 0, d, 0, 0);
    this.x.globalAlpha = 1;
    this.x.clearRect(0, 0, W, H);
    this.s = clamp(Math.min(W / 1400, H / 800), .55, 1.6);
    this.v = { cam: null, x: 0, y: 0, w: W, h: H };
  }

  view(v, fn) {
    const old = this.v;
    const c = this.x;
    c.save();
    this.v = { cam: v.cam, x: v.x * this.W, y: v.y * this.H, w: v.w * this.W, h: v.h * this.H };
    c.beginPath();
    c.rect(this.v.x, this.v.y, this.v.w, this.v.h);
    c.clip();
    try {
      fn();
    } finally {
      c.restore();
      this.v = old;
    }
  }

  get u() {
    return this.v.h / 2;
  }

  get a() {
    return this.v.w / this.v.h;
  }

  X(x) {
    return this.v.x + this.v.w / 2 + x * this.v.h / 2;
  }

  Y(y) {
    return this.v.y + this.v.h / 2 - y * this.v.h / 2;
  }

  px(q) {
    return [this.X(q[0]), this.Y(q[1])];
  }

  say(text, x, y, h, o = {}) {
    const u = this.u;
    let k = h * u;
    if (o.fit) k = Math.min(k, k * o.fit * u / measure(text, k, o.extra, o.even));
    return write(this.x, text, this.X(x), this.Y(y), Math.max(LEAST, k), o) / u;
  }

  at(p) {
    return projectFast(this.v.cam, p[0], p[1], p[2], tmp) ? this.px(tmp) : null;
  }

  dir(d) {
    const cam = this.v.cam;
    const z = Math.max(.05, dot(d, cam.F));
    return this.px([dot(d, cam.S) / z * cam.focal, dot(d, cam.U) / z * cam.focal]);
  }

  toward(p) {
    const cam = this.v.cam;
    const d = sub(p, cam.E);
    const x = dot(d, cam.S);
    const y = dot(d, cam.U);
    const l = Math.hypot(x, y) || 1;
    return this.px([x / l * (this.a + 2), y / l * 3]);
  }

  keep(name, k, box, draw) {
    const px = Math.max(1, Math.round(k * this.d));
    const key = name + '|' + px;
    if (this.made.has(key)) return this.made.get(key);
    if (this.made.size > 90) this.made.clear();
    const m = document.createElement('canvas');
    m.width = Math.ceil((box[2] - box[0]) * px) + 2;
    m.height = Math.ceil((box[3] - box[1]) * px) + 2;
    const c = m.getContext('2d');
    c.translate(1 - box[0] * px, 1 - box[1] * px);
    c.scale(px, px);
    draw(c, px);
    this.made.set(key, m);
    return m;
  }

  stamp(name, x, y, k, box, draw, alpha = 1) {
    const m = this.keep(name, k, box, draw);
    const px = Math.max(1, Math.round(k * this.d));
    const z = k / px;
    const a = this.x.globalAlpha;
    this.x.globalAlpha = a * alpha;
    this.x.drawImage(m, x + (box[0] * px - 1) * z, y + (box[1] * px - 1) * z, m.width * z, m.height * z);
    this.x.globalAlpha = a;
  }

  line(p, w, color, dark = 2.4) {
    this.x.strokeStyle = LEAD;
    this.x.lineWidth = w * dark;
    this.x.stroke(p);
    this.x.strokeStyle = color;
    this.x.lineWidth = w;
    this.x.stroke(p);
  }

  cross(pos, options) {
    const {
      lock = 0, cool = 0, rgb = INK.white, focus = 0, focusing = 0,
      charge = 0, showFocus = false, seat = -1, alpha = 1
    } = options;
    const [x, y] = pos;
    const R = Math.max(17, this.u * .05 * clamp(.55 + this.a * .5, .8, 1));
    const w = .075;
    const k = clamp(+lock, 0, 1);
    const f = clamp(+focusing, 0, 1);
    const rest = 1 - .65 * k * (1 - Math.max(f, clamp(charge * 8, 0, 1)));
    const col = seat < 0 ? '#fff3dc' : `rgb(${rgb})`;
    const c = this.x;
    c.save();
    c.translate(x, y);
    c.scale(R, R);
    c.globalAlpha *= alpha;
    c.lineCap = 'butt';
    c.lineJoin = 'round';
    if (showFocus) {
      for (let i = 0; i < 12; i++) {
        const on = clamp(focus * 12 - i, 0, 1);
        const z = 1 + .19 * k + .05 * f * on;
        c.save();
        c.globalAlpha *= rest;
        c.rotate((i + .5) * TAU / 12);
        c.scale(z, z);
        c.strokeStyle = LEAD;
        c.lineWidth = .2;
        c.stroke(PETAL);
        c.fillStyle = 'rgba(10,7,16,.72)';
        c.fill(PETAL);
        if (on > 0) {
          c.globalAlpha *= on;
          c.fillStyle = f > .5 ? '#fff0c4' : '#ffc85e';
          c.fill(PETAL);
          c.globalAlpha /= on;
        }
        c.strokeStyle = on > 0 ? 'rgba(255,226,160,.9)' : 'rgba(233,189,116,.55)';
        c.lineWidth = .045;
        c.stroke(PETAL);
        c.restore();
      }
    }
    if (seat === 0) {
      for (let i = 0; i < 8; i++) {
        c.save();
        c.rotate(i * TAU / 8);
        c.translate(0, -1.5 - .4 * k);
        c.scale(.13, i % 2 ? .17 : .28);
        c.fillStyle = LEAD;
        c.save();
        c.scale(1.7, 1.4);
        c.fill(GEM);
        c.restore();
        c.fillStyle = col;
        c.fill(GEM);
        c.restore();
      }
    }
    if (seat === 1) {
      c.save();
      const z = 1.62 + .62 * k;
      c.scale(z, z);
      this.line(LOZENGE, w / z, col);
      c.restore();
    }
    if (charge > 0) {
      const full = charge >= 1;
      const r = 2.52;
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.strokeStyle = 'rgba(4,2,8,.6)';
      c.lineWidth = .24;
      c.stroke();
      c.beginPath();
      c.arc(0, 0, r, -TAU / 4, -TAU / 4 + TAU * charge);
      c.strokeStyle = full ? '#fff3cf' : '#ffb84a';
      c.lineWidth = full ? .15 : .12;
      c.stroke();
      if (full) {
        c.strokeStyle = LEAD;
        c.lineWidth = .2;
        c.stroke(SPEARS);
        c.fillStyle = '#fff0c4';
        c.fill(SPEARS);
      }
    }
    const z = 1 + .3 * cool;
    if (k < 1) {
      c.globalAlpha *= 1 - k;
      c.beginPath();
      c.arc(0, 0, z, 0, TAU);
      c.strokeStyle = LEAD;
      c.lineWidth = w * 2.6;
      c.stroke();
      if (cool > 0) {
        c.strokeStyle = 'rgba(244,232,210,.28)';
        c.lineWidth = w;
        c.stroke();
      }
      c.beginPath();
      c.arc(0, 0, z, -TAU / 4, -TAU / 4 + TAU * (1 - cool));
      c.strokeStyle = col;
      c.lineWidth = w;
      c.stroke();
      c.save();
      c.scale(z, z);
      c.strokeStyle = LEAD;
      c.lineWidth = .09;
      c.stroke(TICKS);
      c.fillStyle = col;
      c.fill(TICKS);
      c.restore();
      c.globalAlpha /= 1 - k;
    }
    if (k > 0) {
      const q = mix(.7, 1, k) * (1 + .12 * cool);
      c.save();
      c.globalAlpha *= k * (1 - .45 * cool);
      c.scale(q, q);
      c.strokeStyle = 'rgba(255,150,40,.3)';
      c.lineWidth = .42;
      c.stroke(QUATRE);
      c.strokeStyle = LEAD;
      c.lineWidth = .26;
      c.stroke(QUATRE);
      c.strokeStyle = '#ffe2a0';
      c.lineWidth = .13;
      c.stroke(QUATRE);
      c.restore();
    }
    const g = mix(.1, .3, k);
    c.scale(g, g);
    c.strokeStyle = LEAD;
    c.lineWidth = .5 * .3 / g;
    c.stroke(GEM);
    c.fillStyle = k > .5 ? '#fffbe9' : '#fff3dc';
    c.fill(GEM);
    c.restore();
  }

  mark(q, r, rgb, name, sub, { frame = false, sign = null, room = null } = {}) {
    if (!q) return;
    const c = this.x;
    const v = this.v;
    const u = this.u;
    const col = `rgb(${rgb})`;
    const w = Math.max(1.7, u * .0052);
    const h = Math.max(LEAST + .5, u * .031);
    const h2 = Math.max(LEAST, u * .028);
    r = r * u / 400;
    c.lineCap = 'butt';
    c.lineJoin = 'miter';
    const [ml, mt, mr, mb] = room || [.07, .1, .07, .07];
    const x0 = v.x + ml * u;
    const x1 = v.x + v.w - mr * u;
    const y0 = v.y + mt * u;
    const y1 = v.y + v.h - mb * u;
    const ex = clamp(q[0], x0, x1);
    const ey = clamp(q[1], y0, y1);
    const over = Math.max(v.x - q[0], q[0] - v.x - v.w, v.y - q[1], q[1] - v.y - v.h) > -r * .25;
    if (over) {
      const a = Math.atan2(q[1] - ey, q[0] - ex) || 0;
      const k = Math.max(11, u * .03);
      c.save();
      c.translate(ex, ey);
      c.rotate(a);
      c.scale(k, k);
      c.strokeStyle = LEAD;
      c.lineWidth = .34;
      c.stroke(HEAD);
      c.fillStyle = col;
      c.fill(HEAD);
      c.restore();
      if (name) {
        const W = measure(name, h) / 2;
        const below = ey < v.y + v.h * .8;
        write(c, name, clamp(ex, v.x + W + u * .03, v.x + v.w - W - u * .03), below ? ey + k * 1.35 + h * 1.6 : ey - k * 1.6, h, { color: col, align: 'center' });
      }
      return;
    }
    c.save();
    c.translate(q[0], q[1]);
    if (frame) {
      c.scale(r, r);
      this.line(ARCH, w / r, col);
      this.line(SILL, w * 1.5 / r, col);
    } else {
      const L = Math.min(r * .5, u * .045);
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        c.save();
        c.translate(a * r, b * r);
        c.scale(-a * L, -b * L);
        this.line(CORNER, w / L, col);
        c.fillStyle = col;
        c.fill(CUSPS);
        c.restore();
      }
    }
    c.restore();
    if (!name && !sub) return;
    const wide = v.w * .92;
    const fit = (t, k) => !t ? k : Math.max(LEAST - .5, Math.min(k, k * wide / measure(t, k)));
    const a1 = fit(name, h);
    const a2 = fit(sub, h2);
    const W = Math.max(name ? measure(name, a1) : 0, sub ? measure(sub, a2) : 0) / 2;
    const tx = clamp(q[0], v.x + W + u * .03, v.x + v.w - W - u * .03);
    const tall = h * 1.9 + (sub ? h2 * 2.2 : 0);
    const low = q[1] + r + tall > v.y + v.h - u * .03;
    const ty = low ? q[1] - r * (frame ? 1.6 : 1.1) - tall + h * 1.5 : q[1] + r + h * (frame ? 2.3 : 1.9);
    if (name) write(c, name, tx, ty, a1, { color: rgb === INK.boss ? BONE : col, align: 'center' });
    if (sub) write(c, sub, tx, ty + h2 * 2.15, a2, { align: 'center' });
  }

  eye(x, y, s, k, alpha = 1) {
    if (alpha <= 0) return;
    const c = this.x;
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.globalAlpha *= alpha;
    c.lineCap = 'round';
    if (k < .12) {
      this.line(LID, .15, '#a98352', 2.6);
      this.line(LASHES, .1, '#a98352', 2.2);
      c.restore();
      return;
    }
    const h = 1.28 * k;
    c.beginPath();
    c.moveTo(-1.2, 0);
    c.quadraticCurveTo(0, -h, 1.2, 0);
    c.quadraticCurveTo(0, h, -1.2, 0);
    c.closePath();
    c.strokeStyle = 'rgba(255,60,20,.2)';
    c.lineWidth = .62;
    c.stroke();
    c.strokeStyle = LEAD;
    c.lineWidth = .36;
    c.stroke();
    c.fillStyle = '#ff4326';
    c.fill();
    c.strokeStyle = '#f0c27a';
    c.lineWidth = .16;
    c.stroke();
    c.clip();
    c.fillStyle = '#ffb04a';
    c.beginPath();
    c.arc(0, 0, .52, 0, TAU);
    c.fill();
    c.fillStyle = '#120205';
    c.beginPath();
    c.arc(0, 0, .34, 0, TAU);
    c.fill();
    c.restore();
  }

  sign(kind, x, y, r) {
    if (!SIGNS[kind]) return;
    const path = SIGNS[kind];
    const color = { split: '#ffa23c', blast: '#ff8a3c', echo: '#7f9dff', lens: '#ffe3a4' }[kind];
    this.stamp('sign ' + kind, x, y, r, [-1.15, -1.15, 1.15, 1.15], c => {
      c.beginPath();
      c.arc(0, 0, 1, 0, TAU);
      c.fillStyle = 'rgba(8,5,14,.86)';
      c.fill();
      c.strokeStyle = GILT;
      c.lineWidth = .1;
      c.stroke();
      c.scale(.62, .62);
      c.fillStyle = color;
      c.fill(path, kind === 'split' ? 'nonzero' : 'evenodd');
    });
  }

  candle(x, y, tall, lit, rgb, t = 0, seed = 0, since = 9) {
    this.stamp(`candle ${rgb} ${lit}`, x, y, tall, [-.25, -.72, .25, .06], c => {
      const g = c.createLinearGradient(-.12, 0, .12, 0);
      const [r, G, b] = rgb.split(',').map(Number);
      const K = lit ? 1 : .3;
      const q = m => `rgba(${r * m * K | 0},${G * m * K | 0},${b * m * K | 0},1)`;
      g.addColorStop(0, q(.42));
      g.addColorStop(.35, q(1));
      g.addColorStop(1, q(.3));
      const body = new Path();
      body.moveTo(-.11, -.02);
      body.lineTo(-.11, -.6);
      body.quadraticCurveTo(-.05, -.565, 0, -.59);
      body.quadraticCurveTo(.07, -.62, .11, -.58);
      body.lineTo(.11, -.36);
      body.quadraticCurveTo(.125, -.3, .11, -.26);
      body.lineTo(.11, -.02);
      body.closePath();
      c.strokeStyle = LEAD;
      c.lineWidth = .08;
      c.lineJoin = 'round';
      c.stroke(body);
      c.fillStyle = g;
      c.fill(body);
      if (!lit) {
        c.strokeStyle = `rgba(${rgb},.55)`;
        c.lineWidth = .022;
        c.stroke(body);
      } else {
        const h = c.createLinearGradient(0, -.62, 0, -.3);
        h.addColorStop(0, 'rgba(255,240,200,.75)');
        h.addColorStop(1, 'rgba(255,200,120,0)');
        c.fillStyle = h;
        c.fill(body);
      }
      c.fillStyle = LEAD;
      c.fillRect(-.21, -.055, .42, .1);
      c.fillStyle = lit ? GILT : '#7d6238';
      c.fillRect(-.185, -.035, .37, .05);
      c.strokeStyle = lit ? '#2a1408' : '#8a7d6c';
      c.lineWidth = .028;
      c.beginPath();
      c.moveTo(0, -.58);
      c.lineTo(lit ? .005 : .03, -.68);
      c.stroke();
    });
    if (lit) {
      const j = Math.sin(t * 9 + seed * 2.4) * .5 + Math.sin(t * 14.7 + seed * 5) * .3;
      this.stamp('halo', x, y - tall * .78, tall, [-.5, -.5, .5, .5], c => {
        const g = c.createRadialGradient(0, 0, 0, 0, 0, .5);
        g.addColorStop(0, 'rgba(255,190,90,.55)');
        g.addColorStop(.4, 'rgba(255,140,40,.16)');
        g.addColorStop(1, 'rgba(255,120,30,0)');
        c.fillStyle = g;
        c.fillRect(-.5, -.5, 1, 1);
      }, .8 + .2 * j);
      const c = this.x;
      c.save();
      c.translate(x, y - tall * .645);
      c.scale(tall * .95, tall * (.8 + .06 * j));
      c.transform(1, 0, .05 * j, 1, 0, 0);
      c.fillStyle = '#ffb648';
      c.fill(FLAME);
      c.translate(0, -.03);
      c.scale(.55, .62);
      c.fillStyle = '#fff8e0';
      c.fill(FLAME);
      c.restore();
    }
    if (!lit && since < 1.4) {
      const k = since / 1.4;
      const c = this.x;
      c.save();
      c.globalAlpha *= (1 - k) * .6;
      c.strokeStyle = '#d8cfc4';
      c.lineWidth = tall * (.03 + .05 * k);
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(x, y - tall * .7);
      c.bezierCurveTo(x + tall * .18 * Math.sin(since * 5), y - tall * (.8 + .2 * k), x - tall * .16, y - tall * (.85 + .4 * k), x + tall * .1 * Math.sin(since * 4 + 1), y - tall * (.9 + .7 * k));
      c.stroke();
      c.restore();
    }
  }

  letterbox(k) {
    const h = this.H * .11 * k;
    const c = this.x;
    c.fillStyle = '#000';
    c.fillRect(0, 0, this.W, h);
    c.fillRect(0, this.H - h, this.W, h);
    if (k > .01) {
      c.fillStyle = `rgba(233,189,116,${.32 * k})`;
      const w = Math.max(1, this.H * .0012);
      c.fillRect(0, h - w, this.W, w);
      c.fillRect(0, this.H - h, this.W, w);
    }
  }
}