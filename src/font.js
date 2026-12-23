const glyphData = {
  '0': [0.84, '.42,1.5 .08,1.14 .08,.36 .42,0 | .42,1.5 .74,1.14 .74,.36 .42,0'],
  '1': [0.52, '.02,1.2 .28,1.5 .28,.12 .44,.0'],
  '2': [0.78, '.06,1.2 .34,1.5 .66,1.22 .6,.84 .06,.04 .5,.04 .76,.2'],
  '3': [0.76, '.08,1.32 .36,1.5 .64,1.24 .56,.92 .3,.8 .58,.68 .68,.32 .4,0 .02,.16'],
  '4': [0.84, '.5,1.52 .06,.5 .8,.5 | .58,.98 .58,-.04'],
  '5': [0.76, '.68,1.5 .16,1.46 .12,.84 .44,.92 .68,.62 .62,.2 .34,0 .02,.16'],
  '6': [0.8, '.62,1.4 .3,1.36 .08,.86 .08,.3 .38,0 .7,.28 .68,.66 .4,.88 .1,.66'],
  '7': [0.72, '.04,1.36 .16,1.48 .68,1.48 .28,.5 .24,-.04'],
  '8': [0.82, '.4,1.5 .12,1.24 .2,.92 .62,.66 .72,.3 .42,0 | .4,1.5 .66,1.26 .58,.94 .16,.66 .08,.28 .42,0'],
  '9': [0.8, '.68,.86 .4,.62 .1,.86 .1,1.24 .4,1.5 .7,1.2 .7,.62 .48,.12 .16,.06'],
  'A': [0.98, '-.02,0 .44,1.56 .92,.0 | .16,.5 .74,.5'],
  'B': [0.86, '.1,1.5 .1,0 | -.08,1.5 .42,1.5 .7,1.26 .62,.92 .3,.8 | .3,.8 .6,.74 .78,.42 .58,.06 .28,0 -.04,0'],
  'C': [0.86, '.82,1.28 .56,1.52 .14,1.22 .06,.42 .34,0 .84,.2'],
  'D': [0.96, '.12,1.5 .12,0 | -.1,1.5 .46,1.5 .84,1.12 .82,.36 .44,0 -.04,0'],
  'E': [0.86, '.13,.8 .66,.86 | .13,1.5 .13,.04 | -.08,1.4 .1,1.5 .66,1.47 .84,1.56 | -.04,.1 .14,.0 .62,.02 .86,.22'],
  'F': [0.76, '.14,1.5 .14,-.06 | -.06,1.42 .16,1.52 .78,1.5 | .14,.84 .6,.84'],
  'G': [0.96, '.82,1.28 .56,1.52 .14,1.22 .06,.42 .34,0 .76,.2 .76,.72 | .46,.74 .9,.74'],
  'H': [1.02, '.12,.86 .84,.94 | -.08,1.4 .12,1.54 .12,.08 .0,-.06 | .72,1.46 .84,1.56 .84,.1 1.02,.0'],
  'I': [0.36, '.0,1.42 .16,1.52 .16,.1 .34,.0'],
  'J': [0.56, '.1,1.42 .4,1.52 .4,.2 .16,-.1 -.1,.04'],
  'K': [0.9, '.12,1.52 .12,0 | .78,1.5 .18,.76 .5,.5 .66,.12 .9,.02'],
  'L': [0.74, '.12,1.52 .12,.1 .3,0 .76,.12'],
  'M': [1.26, '.04,0 .16,1.5 .6,.36 1.04,1.5 1.12,.1 1.26,.0'],
  'N': [1.02, '.08,-.02 .08,1.5 .84,.02 .84,1.54'],
  'O': [1, '.52,1.52 .1,1.18 .08,.4 .48,0 | .52,1.52 .9,1.14 .9,.34 .48,0'],
  'P': [0.8, '.12,1.5 .12,-.08 | -.1,1.42 .14,1.52 .5,1.48 .76,1.2 .68,.78 .4,.62 .12,.72'],
  'Q': [1.02, '.52,1.52 .1,1.18 .08,.4 .48,0 | .52,1.52 .9,1.14 .9,.34 .48,0 | .5,.3 1.0,-.24'],
  'R': [0.9, '.12,1.5 .12,0 | -.1,1.42 .14,1.52 .5,1.48 .72,1.2 .62,.86 .24,.76 .52,.6 .7,.14 .92,.0'],
  'S': [0.76, '.7,1.32 .46,1.52 .12,1.26 .2,.92 .58,.66 .66,.26 .36,0 .0,.18'],
  'T': [0.94, '-.02,1.36 .2,1.52 .72,1.46 .96,1.56 | .48,1.48 .48,.12 .64,.0'],
  'U': [0.96, '.0,1.42 .14,1.5 .14,.3 .42,0 .8,.28 | .8,1.54 .8,.12 .96,.0'],
  'V': [0.92, '-.02,1.42 .14,1.52 .46,.02 .88,1.54'],
  'W': [1.32, '-.02,1.42 .14,1.52 .4,.02 .7,1.3 .96,.02 1.3,1.54'],
  'X': [0.94, '.02,1.46 .16,1.5 .72,.06 .94,.02 | .84,1.54 .04,-.04'],
  'Y': [0.9, '-.02,1.42 .14,1.52 .44,.78 .44,-.04 | .86,1.54 .44,.78'],
  'Z': [0.84, '.04,1.36 .22,1.5 .76,1.5 .06,.02 .62,.02 .84,.16'],
  'a': [0.72, '.08,.84 .3,1 .54,.82 .54,.14 .72,.0 | .54,.62 .1,.46 .06,.16 .26,0 .54,.2'],
  'b': [0.68, '.1,1.62 .1,.14 .3,0 .58,.24 .58,.76 .34,1 .1,.8'],
  'c': [0.58, '.54,.82 .32,1 .06,.74 .06,.24 .3,0 .58,.18'],
  'd': [0.72, '.54,.8 .3,1 .06,.76 .06,.24 .28,0 .54,.2 | .54,1.62 .54,.14 .72,.0'],
  'e': [0.62, '.06,.44 .56,.66 .34,1 .06,.74 .06,.24 .3,0 .6,.2'],
  'f': [0.46, '.5,1.5 .3,1.62 .14,1.4 .14,-.06 | -.06,1 .44,1'],
  'g': [0.7, '.54,.8 .3,1 .06,.76 .06,.28 .28,.06 .54,.26 | .54,.96 .54,-.3 .28,-.54 .0,-.38'],
  'h': [0.72, '.1,1.62 .1,-.02 | .1,.74 .36,1 .56,.8 .56,.12 .72,.0'],
  'i': [0.3, '-.04,.88 .1,1 .1,.12 .28,.0 | .08,1.42 .16,1.36'],
  'j': [0.3, '-.04,.88 .12,1 .12,-.34 -.1,-.54 -.24,-.44 | .1,1.42 .18,1.36'],
  'k': [0.66, '.1,1.62 .1,-.02 | .54,1 .14,.52 .42,.3 .5,.1 .68,.0'],
  'l': [0.3, '.1,1.62 .1,.12 .3,.0'],
  'm': [1.1, '-.04,.88 .1,1 .1,-.02 | .1,.74 .34,1 .52,.8 .52,-.02 | .52,.74 .76,1 .94,.8 .94,.12 1.1,.0'],
  'n': [0.72, '-.04,.88 .1,1 .1,-.02 | .1,.74 .36,1 .56,.8 .56,.12 .72,.0'],
  'o': [0.68, '.34,1 .06,.76 .06,.24 .34,0 | .34,1 .6,.76 .6,.24 .34,0'],
  'p': [0.7, '-.04,.88 .1,1 .1,-.56 | .1,.76 .36,1 .6,.76 .6,.24 .32,0 .1,.14'],
  'q': [0.7, '.54,.8 .3,1 .06,.76 .06,.24 .28,0 .54,.2 | .54,1 .54,-.56'],
  'r': [0.5, '-.04,.88 .1,1 .1,-.02 | .1,.72 .34,1 .52,.84'],
  's': [0.56, '.5,.86 .3,1 .08,.8 .14,.6 .42,.42 .46,.18 .24,0 .0,.14'],
  't': [0.5, '.14,1.34 .14,.16 .3,0 .52,.14 | -.08,.98 .46,.98'],
  'u': [0.74, '-.04,.88 .1,1 .1,.22 .3,0 .56,.24 | .56,1 .56,.12 .72,.0'],
  'v': [0.66, '-.04,.88 .1,1 .32,.02 .62,1.02'],
  'w': [0.96, '-.04,.88 .1,1 .28,.02 .5,.86 .68,.02 .94,1.02'],
  'x': [0.66, '-.02,.92 .1,1 .5,.06 .66,.02 | .58,1.02 .02,-.02'],
  'y': [0.66, '-.04,.88 .1,1 .34,.12 | .62,1.02 .2,-.42 -.02,-.5'],
  'z': [0.6, '.0,.88 .12,1 .54,1 .04,.02 .42,.02 .6,.12'],
  ',': [0.3, '.17,.1 .04,-.26'],
  '.': [0.28, '.08,.06 .16,.0'],
  ' ': [0.42, ''],
  '-': [0.5, '.04,.5 .42,.56'],
  '+': [0.7, '.04,.5 .62,.5 | .33,.8 .33,.2'],
  "'": [0.24, '.1,1.62 .08,1.3'],
  '"': [0.44, '.1,1.62 .08,1.3 | .32,1.62 .3,1.3'],
  '!': [0.32, '.16,1.56 .14,.42 | .11,.08 .2,.0'],
  '?': [0.7, '.04,1.3 .3,1.52 .6,1.26 .54,.98 .28,.74 .28,.42 | .24,.08 .33,.0'],
  ':': [0.28, '.08,.8 .17,.74 | .08,.08 .17,.0'],
  ';': [0.3, '.08,.8 .17,.74 | .17,.1 .04,-.26'],
  '°': [0.56, '.26,1.62 .04,1.34 .26,1.06 | .26,1.62 .48,1.32 .26,1.06'],
  '%': [1.12, '.86,1.52 .2,-.04 | .24,1.5 .05,1.24 .24,.96 | .24,1.5 .43,1.22 .24,.96 | .84,.56 .65,.28 .84,.0 | .84,.56 1.03,.28 .84,.0'],
  '×': [0.66, '.06,.82 .58,.16 | .58,.84 .06,.14'],
  '(': [0.42, '.38,1.62 .1,1.2 .1,.2 .38,-.24'],
  ')': [0.42, '.02,1.62 .3,1.2 .3,.2 .02,-.24'],
  '/': [0.62, '.56,1.6 .04,-.16'],
  '&': [1.02, '.9,.0 .22,1.02 .26,1.36 .46,1.52 .64,1.3 .52,1.0 .1,.6 .1,.2 .36,0 .66,.16 .88,.66'],
  '=': [0.7, '.04,.66 .62,.66 | .04,.32 .62,.32'],
  '–': [0.8, '.04,.5 .72,.56'],
  '·': [0.3, '.09,.56 .19,.48'],
};

const parseStrokes = (source) => source ? source.split('|').map((stroke) => stroke.trim().split(/\s+/).map((point) => point.split(',').map(Number))) : [];
const glyphs = new Map();
for (const [ch, [advance, source]] of Object.entries(glyphData)) {
  glyphs.set(ch, { advance, strokes: parseStrokes(source) });
}

const accentData = {
  '\u0301': '-.08,1.26 .14,1.52',
  '\u0300': '-.14,1.52 .08,1.26',
  '\u0302': '-.2,1.26 0,1.48 .2,1.26',
  '\u0303': '-.26,1.32 -.1,1.5 .08,1.34 .26,1.52',
  '\u0308': '-.2,1.42 -.12,1.36 | .12,1.42 .2,1.36',
  '\u030A': '0,1.7 -.15,1.48 0,1.26 | 0,1.7 .15,1.48 0,1.26',
  '\u0327': '.06,.0 .1,-.2 -.08,-.32',
};
const accents = new Map(Object.entries(accentData).map(([mark, source]) => [mark, parseStrokes(source)]));
const borrowed = new Map([
  ['\u2019', "'"],
  ['\u2018', "'"],
  ['\u201C', '"'],
  ['\u201D', '"'],
  ['\u2014', '–'],
  ['\u00A0', ' '],
  ['\u2212', '-'],
]);

function know(ch) {
  if (glyphs.has(ch)) return ch;
  if (borrowed.has(ch)) return borrowed.get(ch);

  const parts = Array.from(ch.normalize('NFD'));
  const base = parts[0];
  const marks = parts.slice(1);
  const baseGlyph = glyphs.get(base);
  if (!baseGlyph || marks.length === 0 || marks.some((mark) => !accents.has(mark))) return '?';

  const mid = baseGlyph.advance * 0.46;
  const strokes = base === 'i' || base === 'j' ? baseGlyph.strokes.slice(0, 1) : baseGlyph.strokes.slice();
  for (const mark of marks) {
    const up = mark === '\u0327' ? 0 : /^[A-Z]$/.test(base) ? 0.56 : 0;
    for (const stroke of accents.get(mark)) {
      strokes.push(stroke.map(([x, y]) => [x + mid, y + up]));
    }
  }
  glyphs.set(ch, { advance: baseGlyph.advance, strokes });
  return ch;
}

function step(text, i, ch) {
  const advance = glyphs.get(ch).advance;
  const current = text[i];
  const next = text[i + 1];
  return advance + (current >= 'A' && current <= 'Z' && next >= 'A' && next <= 'Z' ? 0.08 : 0);
}

function putStroke(out, stroke, ox, h, min, nib, chisel, n) {
  for (let i = 0; i < stroke.length - 1; i++) {
    const a = stroke[i];
    const b = stroke[i + 1];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const ux = dx / l;
    const uy = dy / l;
    const nx = -dy / l;
    const ny = dx / l;
    const w = [h[0], h[1]];
    let c = w[0] * nx + w[1] * ny;
    if (Math.abs(c) < min / 2) {
      const k = (c < 0 ? -1 : 1) * min / 2 - c;
      w[0] += nx * k;
      w[1] += ny * k;
      c += k;
    }

    const q = [
      [a[0] - w[0], a[1] - w[1]],
      [a[0] + w[0], a[1] + w[1]],
      [b[0] + w[0], b[1] + w[1]],
      [b[0] - w[0], b[1] - w[1]],
    ];
    const forward = w[0] * ux + w[1] * uy >= 0;
    const e = Math.min(chisel * nib, l * 0.3);
    if (i === 0) {
      const start = q[forward ? 0 : 1];
      start[0] -= ux * e;
      start[1] -= uy * e;
    }
    if (i === stroke.length - 2) {
      const end = q[forward ? 2 : 3];
      end[0] += ux * e;
      end[1] += uy * e;
    }
    for (const point of q) point[0] += ox;
    if (c < 0) q.reverse();
    out.push({ q, n, len: l, k: ox });
    n++;
  }
  return n;
}

function panes(text, options = {}) {
  const { nib = 0.2, extra = 0.1, space = 1, kern = {}, chisel = 0.34, hair = 0.24, swash = [] } = options;
  const h = [nib / 2 * Math.cos(0.66), nib / 2 * Math.sin(0.66)];
  const min = nib * hair;
  const out = [];
  let x = 0;
  let n = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = know(text[i]);
    for (const stroke of glyphs.get(ch).strokes) n = putStroke(out, stroke, x, h, min, nib, chisel, n);
    x += step(text, i, ch) * (ch === ' ' ? space : 1) + extra + (kern[text.slice(i, i + 2)] || 0);
  }
  for (const stroke of swash) n = putStroke(out, stroke, 0, h, min, nib, chisel, n);
  return { panes: out, width: x - extra };
}

const lines = new Map();
const kin = new Map();
let clock = 0;
let held = 0;
const MOST = 9e6;
const PAIR = {
  Ti: -0.12, Te: -0.16, To: -0.16, Tw: -0.14, Th: -0.02, Ta: -0.16,
  Yo: -0.12, Wa: -0.08, Av: -0.08, Ro: -0.02, ve: -0.03, ow: -0.03,
};
const EVEN = 0.8;

function small(h) {
  return Math.round(Math.min(1, Math.max(0, (38 - h) / 23)) * 4) / 4;
}

function lay(text, h, nib, extra, even) {
  const b = small(h);
  const N = nib + 0.05 * b;
  const X = extra + 0.055 * b;
  const fig = /[0-9]/.test(text);
  const key = text + '|' + N + '|' + X;
  if (!fig && lines.has(key)) return lines.get(key);

  const t = { b, nib: N, extra: X, at: [], width: 0 };
  const pieces = fig ? text.match(/[0-9]|[^0-9]+/g) : [text];
  let x = 0;
  for (const s of pieces) {
    const one = /^[0-9]$/.test(s);
    let w = 0;
    for (let i = 0; i < s.length; i++) {
      w += step(s, i, know(s[i])) + X + (PAIR[s.slice(i, i + 2)] || 0);
    }
    const g = one && even ? (EVEN - glyphs.get(know(s[0])).advance) / 2 : 0;
    t.at.push([s, x + g]);
    x += one && even ? EVEN + X : w;
  }
  t.width = x - X;
  if (!fig) {
    if (lines.size > 500) lines.clear();
    lines.set(key, t);
  }
  return t;
}

function cutPiece(s, t, px, o, layer) {
  const P = panes(s, { nib: t.nib, extra: t.extra, kern: PAIR, hair: 0.24 + 0.34 * t.b });
  const gl = o.glow * px;
  const L = 0.42 * px + gl * 2.2;
  const U = 2.2 * px + gl * 2;
  const D = 0.8 * px + gl * 2;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(P.width * px + L * 2);
  cv.height = Math.ceil(U + D);
  const c = cv.getContext('2d');
  const ox = Math.round(L);
  const oy = Math.round(U);
  c.translate(ox, oy);
  c.scale(px, -px);
  const all = new Path2D();
  for (const p of P.panes) {
    all.moveTo(p.q[0][0], p.q[0][1]);
    all.lineTo(p.q[1][0], p.q[1][1]);
    all.lineTo(p.q[2][0], p.q[2][1]);
    all.lineTo(p.q[3][0], p.q[3][1]);
    all.closePath();
  }

  if (layer < 2) {
    if (o.back !== 0) {
      c.strokeStyle = `rgba(3,2,8,${o.back})`;
      c.lineWidth = 0.16 + 0.1 * t.b;
      c.lineJoin = 'round';
      c.stroke(all);
      if (t.b > 0.4) {
        c.strokeStyle = `rgba(3,2,8,${o.back * 0.55})`;
        c.lineWidth = 0.5;
        c.stroke(all);
      }
    }
    if (gl !== 0) {
      c.shadowColor = o.color;
      c.shadowBlur = gl;
      c.fillStyle = o.color;
      c.fill(all);
      c.shadowBlur = 0;
    }
  }

  if (layer !== 1) {
    c.fillStyle = o.color;
    c.fill(all, 'nonzero');
    const cutting = o.bevel && t.b < 0.2;
    const deep = Math.min(1, Math.max(0, (px - 30) / 90));
    const light = 'rgba(255,255,255,.34)';
    const dark = `rgba(74,38,8,${0.24 + 0.26 * deep})`;
    if (t.b < 0.8) {
      for (const p of P.panes) {
        const d = (p.n * 7 % 5) / 5 * o.shade * (1 - t.b);
        c.fillStyle = `rgba(10,4,20,${d})`;
        c.beginPath();
        c.moveTo(p.q[0][0], p.q[0][1]);
        c.lineTo(p.q[1][0], p.q[1][1]);
        c.lineTo(p.q[2][0], p.q[2][1]);
        c.lineTo(p.q[3][0], p.q[3][1]);
        c.closePath();
        c.fill();
        if (cutting && p.len > 0.3) {
          const A = p.q[0];
          const B = p.q[1];
          const E = p.q[2];
          const F = p.q[3];
          const m = [(E[0] + F[0]) / 2, (E[1] + F[1]) / 2];
          const n = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
          const up = F[0] - A[0] - (F[1] - A[1]) * 0.35 > 0;
          for (const [first, second, lit] of [[A, F, !up], [B, E, up]]) {
            c.fillStyle = lit ? light : dark;
            c.beginPath();
            c.moveTo(first[0], first[1]);
            c.lineTo(second[0], second[1]);
            c.lineTo(m[0], m[1]);
            c.lineTo(n[0], n[1]);
            c.closePath();
            c.fill();
          }
        }
      }
    }
    if (cutting) {
      c.strokeStyle = 'rgba(4,2,8,.85)';
      c.lineWidth = 0.022;
      for (const p of P.panes) {
        c.beginPath();
        c.moveTo(p.q[0][0], p.q[0][1]);
        c.lineTo(p.q[1][0], p.q[1][1]);
        c.moveTo(p.q[2][0], p.q[2][1]);
        c.lineTo(p.q[3][0], p.q[3][1]);
        c.stroke();
      }
    }
  }
  return { cv, ox, oy, px, use: 0 };
}

function picture(s, t, px, o, layer) {
  const key = [s, o.color, t.nib, t.extra, o.bevel, o.shade, o.glow, o.back, layer].join('|');
  let k = kin.get(key);
  if (!k) {
    k = { all: [], asks: new Map() };
    kin.set(key, k);
  }
  let nearest = null;
  let off = 1.7;
  for (const p of k.all) {
    if (p.px === px) {
      p.use = ++clock;
      return p;
    }
    const r = p.px > px ? p.px / px : px / p.px * 1.15;
    if (r < off) {
      off = r;
      nearest = p;
    }
  }
  const n = (k.asks.get(px) || 0) + 1;
  if (nearest && n < 3) {
    if (k.asks.size > 12) k.asks.clear();
    k.asks.set(px, n);
    nearest.use = ++clock;
    return nearest;
  }
  k.asks.delete(px);
  const p = cutPiece(s, t, px, o, layer);
  p.use = ++clock;
  k.all.push(p);
  held += p.cv.width * p.cv.height;
  if (held > MOST) {
    const uses = [];
    for (const family of kin.values()) for (const picture of family.all) uses.push(picture.use);
    uses.sort((a, b) => a - b);
    const line = uses[Math.floor(uses.length / 2)];
    held = 0;
    for (const [familyKey, family] of kin) {
      family.all = family.all.filter((picture) => picture.use > line);
      if (family.all.length === 0) kin.delete(familyKey);
      else for (const picture of family.all) held += picture.cv.width * picture.cv.height;
    }
  }
  return p;
}

function write(c, text, x, y, size, options = {}) {
  const {
    color = '#f2e6cf', align = 'left', alpha = 1, nib = 0.2, extra = 0.13,
    shade = 0.16, glow = 0, back = 0.55, bevel = true, even = false, swell = 1,
  } = options;
  text = String(text);
  const t = lay(text, size, nib, extra, even);
  const w = t.width * size;
  if (alpha <= 0.004 || text === '') return w;

  const M = c.getTransform();
  const m = Math.hypot(M.a, M.b) || 1;
  const px = Math.max(1, Math.round(size * m / swell * 4) / 4);
  const exact = Math.abs(swell - 1) < 0.004;
  const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  const o = {
    color,
    shade,
    glow: glow !== 0 ? Math.round(glow / size * 50) / 50 : 0,
    back,
    bevel,
  };
  const a = c.globalAlpha;
  const flat = M.b === 0 && M.c === 0;
  const X = M.a * left + M.c * y + M.e;
  const Y = M.b * left + M.d * y + M.f;
  c.globalAlpha = a * alpha;
  c.setTransform(M.a / m, M.b / m, M.c / m, M.d / m, flat ? 0 : X, flat ? 0 : Y);

  const layers = t.at.length > 1 ? [1, 2] : [0];
  for (const layer of layers) {
    for (const [s, u] of t.at) {
      if (s === ' ') continue;
      const p = picture(s, t, px, o, layer);
      const k = size * m / p.px;
      let X1 = u * size * m - p.ox * k;
      let Y1 = -p.oy * k;
      if (flat) {
        X1 += X;
        Y1 += Y;
        if (exact && p.px === px) {
          X1 = Math.round(X1);
          Y1 = Math.round(Y1);
        }
      }
      if (exact && p.px === px) c.drawImage(p.cv, X1, Y1);
      else c.drawImage(p.cv, X1, Y1, p.cv.width * k, p.cv.height * k);
    }
  }
  c.setTransform(M);
  c.globalAlpha = a;
  return w;
}

function measure(text, size, extra = 0.13, even = false) {
  return lay(String(text), size, 0.2, extra, even).width * size;
}

function kept() {
  let pictures = 0;
  for (const family of kin.values()) pictures += family.all.length;
  return { pictures, pixels: held, lines: lines.size };
}

export { panes, write, measure, kept };