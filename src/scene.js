import { add, clamp, len, nrm, sub } from './physics.js';
import { calm } from './cards.js';

export const COL = {
  drifter: [.05, .95, .5],
  volatile: [1, .36, .06],
  warden: [.16, .4, 1],
  comet: [1, .84, .5],
  diver: [.72, .2, 1],
  boss: [1, .1, .12],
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
  boss: 1.95,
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

// Smoothly track the boss while preserving brief damage reactions.
function mood(g) {
  const B = g.boss;
  const want = B.shield > .02 ? .16 * B.charge : 1;
  let record = moods.get(g);
  if (!record || record.boss !== B || g.t < record.t) {
    record = {
      boss: B,
      t: g.t,
      open: 0,
      wake: B.charge,
      burn: B.phase === 2 ? 1 : 0,
      wound: 0,
      hp: B.hp,
      cracks: B.cracks
    };
    moods.set(g, record);
  }

  const dt = Math.min(g.t - record.t, .25);
  if (dt <= 0) return record;

  record.t = g.t;
  if (B.hp < record.hp) {
    record.wound = 1;
    record.hp = B.hp;
  }
  if (B.cracks !== record.cracks) {
    if (B.cracks) record.wound = Math.max(record.wound, .45);
    record.cracks = B.cracks;
  }
  record.wound = Math.max(0, record.wound - dt * 1.5);
  const oldOpen = record.open;
  record.open = ease(oldOpen, want * (1 - .5 * record.wound), dt, want < oldOpen ? 8 : 4.2);
  record.wake = ease(record.wake, B.charge, dt, 7);
  record.burn = ease(record.burn, B.phase === 2 ? 1 : 0, dt, 1.6);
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
    const k = Math.max(ramp(m.wake), stare(cardAge(g)));
    const w = m.open > .995 ? 1 : m.open;
    const alive = g.boss.hp > 0;
    const c = alive
      ? COL.boss.map((x, i) => x + (HOT[i] - x) * m.burn)
      : COL.boss;
    if (alive) c[2] = Math.max(c[2], .12) + .88 * m.wound;
    out.push({
      type: 'boss',
      p: g.bossAt(),
      r: 1.95,
      c,
      f: alive ? 0 : g.boss.flash,
      a: k,
      open: w + .6 * k * ramp((w - .35) / .6),
      pp
    });
  }

  for (const q of g.things) {
    if (q === skip) continue;
    const age = g.t - q.born;
    const k = clamp(age / .42, 0, 1);
    const type = COL[q.type] ? q.type : 'drifter';
    const p = g.at(q);
    const entry = {
      type,
      p,
      r: SIZE[type] * (q.flash ? 1 : .35 + .65 * (1 - (1 - k) ** 3)),
      c: COL[q.perk] || COL[type],
      f: q.flash || 0,
      a: q.shield || 0,
      open: q.flash ? 0 : (1 - k) ** 2.5,
      pp
    };
    if (q.type === 'perk') {
      entry.a = PERK_SIGN[q.perk] ?? 0;
    } else if (q.type === 'comet') {
      entry.dir = going(g, q);
    } else if (q.type === 'diver') {
      entry.a = clamp(age / q.life, 0, 1);
      entry.dir = nrm(add(going(g, q), nrm(p), -.35 - .4 * entry.a));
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

  return out.slice(0, 12);
}