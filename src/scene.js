import { add, clamp, cross, dot, len, mul, nrm, seenDir, sub } from './physics.js';
import { calm } from './cards.js';

export const COL = {
  drifter: [.05, .95, .5],
  volatile: [1, .36, .06],
  warden: [.16, .4, 1],
  comet: [1, .84, .5],
  diver: [.72, .2, 1],
  boss: [1, .1, .12],
  bell: [1, .52, .14],
  bead: [1, .08, .2],
  feather: [.2, .3, 1],
  plume: [.2, .3, 1],
  perk: [1, .8, .35],
  split: [1, .56, .12],
  blast: [1, .06, .08],
  echo: [.16, .36, 1],
  lens: [.9, .95, 1],
  player0: [1, .56, .12],
  player1: [.2, .48, 1],
  bolt0: [1, .66, .26],
  bolt1: [.26, .5, 1],
  heavy: [1, .84, .56],
  bossbolt: [1, .05, .07],
  light: [1, .8, .5],
  miss: [1, .3, .08]
};

export const PERKS = {
  split: ['Split shot', 'Three at once'],
  blast: ['Blast', 'Every kill explodes'],
  echo: ['Echo', 'Every shot repeats'],
  lens: ['Lens', 'See further, aim easier']
};

export const ENTER = 2.1;

const SIZE = {
  drifter: .7,
  volatile: .8,
  warden: .84,
  comet: .8,
  diver: .82,
  perk: 1,
  boss: 2.3,
  bare: 2.75,
  bell: 1.3,
  bead: .7,
  feather: .95,
  player: 1.15
};
const PERK_SIGN = { split: 0, blast: 1 / 3, echo: 2 / 3, lens: 1 };
const HOT = [1, .6, .06];
const moods = new WeakMap();

function ramp(x) {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
}

function ease(a, b, dt, k) {
  return a + (b - a) * (1 - Math.exp(-dt * k));
}

function cardAge(g) {
  return g.act === 2 && g.card > 0 ? ENTER - g.card : 9;
}

function unfold(t) {
  return calm() ? ramp((t - .6) / 1.4) : ramp((t - .5) / .75);
}

function stare(t) {
  return calm() ? 0 : .6 * ramp((t - .85) / .35) * (1 - ramp((t - 1.5) / .55));
}

// Reverse the bent light ray so a figure faces the viewer.
export function facing(E, p) {
  const R = len(E), r = len(p), straight = nrm(sub(E, p));
  if (r < 1.05 || R < 1.05) return straight;
  const eye = { E, R, S: [1, 0, 0] };
  const d = seenDir(eye, p);
  if (!d) return straight;
  const n = mul(E, 1 / R), away = dot(d, n);
  const side = sub(d, mul(n, away)), l = len(side);
  if (l < 1e-5) return straight;
  const e = mul(side, 1 / l);
  const goal = Math.atan2(dot(p, e), dot(p, n));
  if (goal <= 0) return straight;
  const h2 = (R * l) ** 2;
  let x = R, y = 0, vx = away, vy = l;
  for (let i = 0; i < 600; i++) {
    const q = Math.hypot(x, y), h = clamp(q * .02, .01, .3);
    const k = -.75 * h2 / q ** 5 * h;
    vx += x * k;
    vy += y * k;
    x += vx * h;
    y += vy * h;
    const w = Math.hypot(x, y);
    const k2 = -.75 * h2 / w ** 5 * h;
    vx += x * k2;
    vy += y * k2;
    const psi = Math.atan2(y, x);
    if (w < 1 || w > 60) return straight;
    if (psi >= goal || psi < -.01) break;
  }
  return nrm(add(mul(n, -vx), e, -vy));
}

// Measure how much the lens stretches the two directions across a figure.
export function squeeze(E, p, face) {
  const away = mul(p, -1 / len(p));
  const side = sub(away, mul(face, dot(away, face)));
  if (len(side) < .05) return 1;
  const a = nrm(side), b = cross(face, a);
  const eye = { E, R: len(E), S: [1, 0, 0] };
  const size = v => {
    const hi = seenDir(eye, add(p, v, .5));
    const lo = seenDir(eye, add(p, v, -.5));
    return hi && lo ? len(sub(hi, lo)) : 0;
  };
  const x = size(a), y = size(b);
  return x > 1e-4 && y > 1e-4 ? clamp(.92 * y / x, 1, 1.7) : 1;
}

// Smoothly track the boss while preserving brief damage reactions.
function mood(g) {
  const B = g.boss;
  const seat = g.posOf(0), p = g.bossAt();
  const want = B.dive ? (B.dive.t < 1 ? .2 : 1) : 1 - (1 - (.5 + .1 * B.charge)) * ramp(B.shield / .3);
  let record = moods.get(g);
  if (!record || record.boss !== B || g.t < record.t) {
    record = {
      boss: B,
      t: g.t,
      form: B.form ? 1 : 0,
      face: facing(seat, p),
      wide: 1,
      open: 0,
      wake: B.charge,
      burn: B.phase === 2 ? 1 : 0,
      wound: 0,
      hp: B.hp,
      cracks: B.cracks
    };
    record.wide = squeeze(seat, p, record.face);
    moods.set(g, record);
  }

  const dt = Math.min(g.t - record.t, .25);
  if (dt <= 0) return record;

  record.t = g.t;
  if (B.hp < record.hp) {
    record.wound = 1;
  }
  record.hp = B.hp;
  if (B.cracks !== record.cracks) {
    if (B.cracks) record.wound = Math.max(record.wound, .45);
    record.cracks = B.cracks;
  }
  record.wound = Math.max(0, record.wound - dt * 1.5);
  const oldOpen = record.open;
  record.open = ease(oldOpen, want * (1 - .5 * record.wound), dt, want < oldOpen ? 8 : 4.2);
  const face = facing(seat, p);
  record.face = nrm(add(record.face, sub(face, record.face), 1 - Math.exp(-9 * dt)));
  record.wide = ease(record.wide, squeeze(seat, p, face), dt, 6);
  record.wake = ease(record.wake, B.charge, dt, 7);
  record.burn = ease(record.burn, B.phase === 2 ? 1 : 0, dt, 1.6);
  record.form = clamp(record.form + (B.form ? dt / 1.5 : -dt), 0, 1);
  const age = cardAge(g);
  if (age < ENTER) record.open = unfold(age);
  return record;
}

function going(g, q) {
  const h = .02;
  const a = g.at(q, g.t - h);
  const b = g.at(q, g.t + h);
  const delta = sub(b, a);
  if (len(delta) > 1e-5) return nrm(delta);
  return nrm(sub(a, g.at(q, g.t - 3 * h)));
}

export function objects(g, viewer = 0, skip = null) {
  const seat = g.posOf(viewer < 0 ? 0 : viewer);
  const pp = viewer < 0 ? [seat[0] * 2, 42, seat[2] * 2] : seat;
  const out = [];

  if (g.boss && !(g.boss.hp <= 0 && !g.boss.flash)) {
    const m = mood(g);
    const age = cardAge(g);
    const k = Math.max(ramp(m.wake), stare(age));
    const w = m.open > .995 ? 1 : m.open;
    const alive = g.boss.hp > 0;
    const c = alive
      ? COL.boss.map((x, i) => x + (HOT[i] - x) * m.burn)
      : COL.boss;
    if (alive) c[2] = Math.max(c[2], .12) + .88 * m.wound;
    const p = g.bossAt();
    const near = calm() || age >= ENTER ? 0 : ramp(age / .6) * (1 - ramp((age - 1.38) / .64));
    const line = nrm(sub(pp, p));
    const face = viewer < 0 ? line : nrm(add(mul(m.face, 1 - near), line, near));
    const wide = viewer < 0 ? 1 : 1 + (m.wide - 1) * (1 - near);
    const size = 2.3 * (.8 + .2 * ramp((len(p) - 3.9) / 3));
    out.push({
      type: 'boss',
      p,
      r: (size + (2.75 - size) * ramp(m.form)) * wide,
      c,
      f: alive ? 0 : g.boss.flash,
      a: k,
      open: m.form > 0 ? 3 + m.form : 1.1 * w + .5 * k * ramp((w - .35) / .6),
      form: m.form,
      face,
      wide,
      dir: mul(face, wide),
      pp
    });
  }

  // Keep the seraph's thrown feathers visible before ordinary targets.
  for (const b of g.bolts || []) {
    if (!b.feather || b.dead) continue;
    out.push({ type: 'feather', p: b.p, r: .95, c: COL.feather, f: 0, a: 0, open: 0, dir: nrm(b.v), pp });
  }

  for (const q of g.things) {
    if (q === skip) continue;
    const age = g.t - q.born;
    const k = clamp(age / .42, 0, 1);
    const type = q.type === 'plume' ? 'feather' : COL[q.type] ? q.type : 'drifter';
    const p = g.at(q);
    const entry = {
      type,
      p,
      r: SIZE[type] * (q.first ? 1.3 : 1) * (q.flash ? 1 : .35 + .65 * (1 - (1 - k) ** 3)),
      c: COL[q.perk] || COL[q.type] || COL[type],
      f: q.flash || 0,
      a: q.shield || 0,
      open: q.flash ? 0 : (1 - k) ** 2.5,
      pp
    };
    if (q.type === 'drifter') {
      entry.a = ((q.id || 0) % 4) / 3;
    } else if (q.type === 'bell') {
      entry.a = q.flash ? 1 : Math.exp(-1.7 * (q.rung ?? 9));
      entry.open = clamp(1 - (q.hits ?? 3) / 3, 0, 1);
    } else if (q.type === 'perk') {
      entry.a = PERK_SIGN[q.perk] ?? 0;
    } else if (q.type === 'comet') {
      entry.dir = going(g, q);
    } else if (q.type === 'diver') {
      entry.a = clamp(age / q.life, 0, 1);
      entry.dir = nrm(add(going(g, q), nrm(p), -.35 - .4 * entry.a));
    } else if (q.type === 'plume') {
      entry.dir = going(g, q);
    }
    out.push(entry);
  }

  if (g.mode === 'duel' || viewer < 0) {
    for (let i = 0; i < g.players.length; i++) {
      if (i === viewer) continue;
      const player = g.players[i];
      out.push({
        type: 'player',
        p: g.posOf(i),
        r: SIZE.player,
        c: i !== 0 ? COL.player1 : COL.player0,
        f: 0,
        a: player.hurt,
        pp: viewer < 0 ? pp : g.posOf(viewer)
      });
    }
  }

  if (g.fall !== null) return [...out.filter(entry => entry.f === 0), ...out.filter(entry => entry.f !== 0)].slice(0, 8);
  if (out.length <= 12) return out;
  return [...out.filter(entry => entry.f === 0), ...out.filter(entry => entry.f !== 0)].slice(0, 12);
}