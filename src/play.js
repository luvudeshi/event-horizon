import { add, aimDir, clamp, len, mul, sub } from './physics.js';
import { projectFast } from './lines.js';
import { INK, BONE, GILT, LEAD, LEAST } from './hud.js';
import { write, measure } from './font.js';
import { PERKS } from './scene.js';

const RUBY = [1, .03, .05];
const AMBER = [1, .56, .12];
const FIRE = [1, .62, .2];
const RELOAD = .28;
const QUASAR = 7;
const SILL = -.62;
const TALL = .8;
const HALF = .05;
const GOLD = '#ffd38a';
const less = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const q0 = [0, 0];
const store = new WeakMap();
const MANY = 4;
const PLACES = [];
for (const m of [0, -.6, .6, -1.1, 1.1]) {
  for (const n of [0, .6, -.6, 1.2, -1.2, 1.8, -1.8]) {
    if (m || n) PLACES.push([m, n]);
  }
}
PLACES.sort((a, b) => Math.hypot(a[0] * 1.6, a[1]) - Math.hypot(b[0] * 1.6, b[1]));
const boxes = [];
const pops = [];

const mix = (a, b, k) => a + (b - a) * k;
const s01 = (a, b, t) => {
  const k = clamp((t - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};
const num = n => Math.round(n).toLocaleString('en-US');
const hash = n => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};
const to = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
const edge = a => a - Math.min(.125, .045 + a * .046);

function free(x, y, w, h, all = boxes) {
  return all.every(b => Math.abs(b[0] - x) > (b[2] + w) / 2 || Math.abs(b[1] - y) > (b[3] + h) / 2);
}

function clear(cam, objs, x) {
  let k = 1;
  for (const o of objs || []) {
    if (o.f > 0 || !projectFast(cam, o.p[0], o.p[1], o.p[2], q0)) continue;
    const w = o.r / Math.max(2, len(sub(o.p, cam.E))) * cam.focal * (o.type === 'boss' ? 1.9 : 1.25);
    const dx = Math.abs(q0[0] - x) - w - HALF;
    const dy = Math.max(SILL - .15 - q0[1], q0[1] - .42, 0) - w;
    k = Math.min(k, s01(-.02, .1, Math.max(dx, dy)));
  }
  return k;
}

function ease(S, v, i) {
  let seats = store.get(S);
  if (!seats) store.set(S, seats = []);
  const g = S.g;
  const secs = Math.ceil(Math.max(0, g.left));
  const p = g.players[i];
  let e = seats[i];
  if (!e) {
    e = seats[i] = {
      t: S.t, l: 1, r: 1, heat: g.heat, lock: 0, focusing: 0, blown: 9, was: 0,
      mend: 1, eyes: [], hp: g.players.map(q => q.hp), out: g.players.map(() => []),
      secs, beat: 9, time: 1, fold: 0, off: new WeakMap()
    };
  }
  const dt = clamp(S.t - e.t, 0, .1);
  e.t = S.t;
  if (dt === 0) return e;
  const a = v.cam.aspect == null ? v.asp : v.cam.aspect;
  e.l = to(e.l, clear(v.cam, v.objs, -edge(a)), 9, dt);
  e.r = to(e.r, clear(v.cam, v.objs, edge(a)), 9, dt);
  e.heat = to(e.heat, g.heat, 9, dt);
  e.focusing = to(e.focusing, p.focusing ? 1 : 0, 18, dt);
  e.blown += dt;
  e.beat += dt;
  if (g.quasar > 0 && !e.was) e.blown = 0;
  if (!g.quasar && e.was) {
    e.mend = 0;
    e.heat = 0;
  }
  e.was = g.quasar;
  e.mend = Math.min(1, e.mend + dt * 1.2);
  if (secs !== e.secs) {
    e.secs = secs;
    e.beat = 0;
  }
  e.time = to(e.time, clamp(g.left / (g.phase === 'pick' ? 6 : g.rules.len), 0, 1), 12, dt);
  for (let j = 0; j < g.players.length; j++) {
    const q = g.players[j];
    for (let n = q.hp; n < e.hp[j]; n++) e.out[j][n] = S.t;
    e.hp[j] = q.hp;
  }
  if (g.boss) {
    e.fold = to(e.fold, g.boss.shield > .5 ? 1 : 0, 9, dt);
    for (let n = 0; n < g.boss.max; n++) {
      const open = n < g.boss.hp;
      e.eyes[n] = to(e.eyes[n] ?? 0, open ? 1 : 0, open ? 6 - n * .45 : 10, dt);
    }
  }
  return e;
}

export function playGlass(G, S, v, i = 0) {
  const g = S.g;
  const home = S.home == null ? 1 : S.home;
  if (S.phase !== 'play' || S.mode !== 'solo') return;
  const e = ease(S, v, i);
  const x = edge(v.cam.aspect ?? v.asp) * (1 - .0125 * (S.focus || 0));
  const pop = S.bump || 0;
  const T = S.t;
  const last = g.left < 5 && g.card <= 0 && !g.over;
  const beat = !last ? 0 : (less?.matches ? .5 : Math.exp(-e.beat * 3.2));
  const brim = s01(.8, 1, e.heat);
  if (g.fall >= 1 && v.cam.aspect < .7) return;
  if (g.fall >= 1 || g.quasar > 0) {
    const dance = g.fall >= 1;
    const boom = Math.exp(-e.blown * 3);
    G.window(-x, SILL, HALF, TALL, FIRE, {
      fill: dance ? 1 : g.quasar / QUASAR,
      light: home * (.92 + (!dance && !less?.matches ? 1.6 * boom : 0)) * mix(.3, 1, e.l),
      warm: .5, style: 5, seed: 3
    });
    if (!dance && e.blown < 1.3 && !less?.matches) {
      for (let n = 0; n < 34; n++) {
        const a = hash(n);
        const b = hash(n + 50);
        const c = hash(n + 90);
        const k = e.blown;
        const sx = -x + (a - .5) * HALF * 1.6;
        const sy = SILL + b * TALL;
        const vx = (a - .42) * 1.5 + .25;
        const vy = (b - .3) * 1.1 + c * .5;
        const X = sx + vx * k;
        const Y = sy + vy * k - 1.15 * k * k;
        const r = .012 + .02 * c;
        const t = a * 6 + k * (c - .5) * 14;
        const C = Math.cos(t) * r;
        const D = Math.sin(t) * r;
        const m = .3 + .7 * Math.abs(Math.cos(k * (4 + 7 * b)));
        G.pane({
          q: [[X - C, Y - D], [X + D * m * .7, Y - C * m * .7], [X + C, Y + D], [X - D * m * .7, Y + C * m * .7]],
          n, len: r
        }, (x, y) => [x, y], n % 4 !== 0 ? [1.5, .1, .06] : [1.6, .95, .4], home * (1 - s01(.7, 1.3, k)), { flat: true, solid: .8 });
      }
    }
  } else {
    G.window(-x, SILL, HALF, TALL, RUBY, {
      fill: e.heat * .985 + .015,
      light: home * (.55 + .5 * pop + brim * (.12 + (less?.matches ? 0 : .16 * Math.sin(T * 11)))) * mix(.2, 1, e.l) * e.mend,
      warm: .3 + .9 * pop + .45 * brim, style: 0, seed: 3
    });
  }
  G.window(x, SILL, HALF, TALL, AMBER, {
    fill: e.time,
    light: home * (.4 + 1.1 * beat + (last ? .12 : 0)) * mix(last ? .5 : .2, 1, e.r),
    warm: .2 + 1.2 * beat, style: 0, seed: 8
  });
}

export function playWords(hud, S, v, i = 0) {
  const home = S.home ?? 1;
  hud.view(v, () => {
    hud.x.globalAlpha *= home;
    const g = S.g;
    const p = g.players[i];
    const a = hud.a;
    const u = hud.u;
    const solo = S.mode === 'solo';
    const live = S.phase === 'play';
    const e = ease(S, v, i);
    const z = clamp(a / .9, .6, 1);
    const x = edge(a);
    const c = hud.x;
    boxes.length = 0;
    pops.length = 0;
    if (v.call) {
      boxes.push(v.call);
      pops.push(v.call);
    }
    if (live) {
      boxes.push([0, .8, .7 * z, .4]);
      if (solo) {
        boxes.push([-x, SILL + TALL + .1, .22, .2]);
        boxes.push([x, SILL + TALL + .1, .22, .2]);
      } else {
        boxes.push([i === 1 ? -a : a, 0, .16, 2]);
      }
    }
    if (live) drawMarks();
    const at = hud.dir(aimDir(g.cam(i), p.mx, p.my));
    if (live) {
      boxes.push([(at[0] - hud.X(0)) / u, (hud.Y(0) - at[1]) / u, .2, .2]);
      for (const o of v.objs || []) {
        if (o.f > 0 || o.type === 'boss' || !projectFast(v.cam, o.p[0], o.p[1], o.p[2], q0)) continue;
        const w = 1.6 * o.r / Math.max(2, len(sub(o.p, v.cam.E))) * v.cam.focal;
        boxes.push([q0[0], q0[1], w, w]);
      }
    }
    drawPops();
    if (!live) return;
    if (!g.over) {
      e.lock = clamp(e.lock + (v.tr?.lock ? 1 : -1) * Math.max(0, S.t - (e.seen ?? S.t)) * 14, 0, 1);
      hud.cross(at, {
        lock: s01(0, 1, e.lock), cool: clamp((p.cool || 0) / RELOAD, 0, 1),
        rgb: i ? INK.two : INK.you, focus: p.focus, focusing: e.focusing,
        charge: p.charge, showFocus: solo, seat: solo ? -1 : i
      });
    }
    e.seen = S.t;
    if (solo) drawSolo();
    else drawDuel();

    function drawPops() {
      const mine = q => q.i === i || !solo;
      const said = S.pops.filter(q => mine(q) && !e.off.get(q)?.gone);
      if (said.length > MANY) {
        const q = said.reduce((low, next) => next.pts < low.pts ? next : low);
        const f = e.off.get(q);
        if (f) f.gone = true;
        else e.off.set(q, { gone: true, k: 0 });
      }
      for (const q of S.pops) {
        if (!mine(q)) continue;
        let f = e.off.get(q);
        const born = !f;
        if (f?.gone && f.k < .02) continue;
        if (len(sub(q.at, v.cam.E)) < 3 || !projectFast(v.cam, q.at[0], q.at[1], q.at[2], q0) || Math.abs(q0[0]) > a * 1.15 || Math.abs(q0[1]) > 1.15) continue;
        if (born) {
          const other = S.pops.some(o => o !== q && e.off.get(o)?.tail && Math.round(o.bend) === Math.round(q.bend));
          const tail = q.chain > 1 || other ? '' : q.bend >= 90 ? `${Math.round(q.bend)}° round the hole` : q.bend >= 20 ? `${Math.round(q.bend)}° bend` : '';
          f = { x: 0, y: 0, tx: 0, ty: 0, k: 1, gone: false, tail };
          e.off.set(q, f);
        }
        const k = q.t / 1.15;
        const al = s01(0, .1, q.t) * Math.min(1, (1 - k) * 2.2);
        const h = (q.pts < 180 ? .046 : q.pts < 400 ? .053 : q.pts < 900 ? .06 : .07) * z;
        const s = num(q.pts);
        const h2 = .031 * z;
        const W = Math.max(measure(s, h * u), f.tail ? measure(f.tail, Math.max(LEAST, h2 * u)) : 0) / u + .04;
        const H = h * 1.8 + (f.tail ? h2 * 2.3 : 0) + .015;
        const side = live && solo ? a - x + HALF + .03 : .03;
        const roof = X => live && ((solo && Math.abs(X) < .36 * z + W / 2) || (p.perks.length && X > a - .5 - W / 2) || (!solo && Math.abs(X - (i === 1 ? -a : a)) < .16 + W / 2)) ? .53 - H / 2 : .8;
        const put = (dx, dy) => {
          const X = clamp(q0[0] + dx, -a + W / 2 + side, a - W / 2 - side);
          const Y = clamp(q0[1] + .14 + .09 * k + dy, -.9, roof(X));
          return [X, Y];
        };
        const ok = ([X, Y], more = 0) => free(X, Y, W + more, H + more, pops) && (!born || free(X, Y, W, H));
        if (!f.gone && !ok(put(f.tx, f.ty))) {
          const place = PLACES.find(([m, n]) => ok(put(m * W, n * H), .05));
          if (place) {
            f.tx = place[0] * W;
            f.ty = place[1] * H;
          } else if (born) {
            f.k = 0;
            f.gone = true;
          } else if (!free(...put(f.tx, f.ty), W, H, pops)) {
            f.gone = true;
          }
        }
        const elapsed = S.t - f.t;
        const dt = Number.isFinite(elapsed) ? clamp(elapsed, 0, .1) : 0;
        f.t = S.t;
        if (f.gone) f.k = to(f.k, 0, 22, dt);
        else pops.push([...put(f.tx, f.ty), W, H]);
        if (f.k < .02) continue;
        f.x = born ? f.tx : to(f.x, f.tx, 24, dt);
        f.y = born ? f.ty : to(f.y, f.ty, 24, dt);
        const [X, Y] = put(f.x, f.y);
        const seen = al * f.k * clamp(1.15 - 1.6 * Math.hypot((f.x - f.tx) / W, (f.y - f.ty) / H), 0, 1);
        hud.say(s, X, Y + (f.tail ? h2 * 1.1 - h * .55 : -h * .6), h, {
          align: 'center', alpha: seen, color: '#ffeec8', bevel: false, back: .8
        });
        if (f.tail) hud.say(f.tail, X, Y - h2 * 1.25 - h * .55, h2, { align: 'center', alpha: seen, color: GOLD, back: .75 });
      }
    }

    function drawMarks() {
      const room = solo ? [a - x + HALF + .06, .5, a - x + HALF + .06, .2] : [i ? .12 : .07, .28, i ? .07 : .12, .34];
      const find = point => hud.at(point) || hud.toward(point);
      const mark = (q, r, rgb, ...args) => {
        let [name, sub, opts] = args;
        const count = args.length;
        if (v.call && (!solo || g.boss) && !free((q[0] - hud.X(0)) / u, (hud.Y(0) - q[1]) / u - r / 400 - .07, solo ? .3 : .4, .08, [v.call])) {
          name = '';
          sub = '';
        }
        hud.mark(q, r, rgb, ...[name, sub, opts].slice(0, count));
        const X = (q[0] - hud.X(0)) / u;
        const Y = (hud.Y(0) - q[1]) / u;
        const rp = r / 400;
        boxes.push([X, Y, rp * 2, rp * 2.6]);
        if (name) boxes.push([X, Y - rp - .07, .34, .15]);
      };
      if (!solo) {
        mark(find(g.posOf(1 - i)), 46, i ? INK.you : INK.two, `Player ${2 - i}`, '', { frame: true, room });
        return;
      }
      for (const q of g.things) {
        if (!q.perk || q.flash) continue;
        if (PERKS[q.perk]) mark(find(g.at(q)), 62, INK.gold, PERKS[q.perk][0], PERKS[q.perk][1], { room });
        else mark(find(g.at(q)), 62, INK.gold, q.perk, { room });
      }
      if (!g.boss || g.boss.hp <= 0) return;
      const k = g.boss.charge;
      if (g.boss.dive) {
        if (g.bossHides()) {
          const { n, s, u: up } = g.seat(g.t), way = add(mul(s, .88 * g.boss.dive.dir), up, .47);
          const direction = add(mul(n, Math.cos(.27)), way, Math.sin(.27));
          c.save();
          c.globalAlpha *= s01(.77, 1.3, g.boss.dive.t);
          mark(hud.dir(direction), 30, INK.gold, 'Here', '', { room });
          c.restore();
        }
        if (g.boss.dive.t >= 4.9) mark(find(g.bossAt()), 88, INK.boss, 'Shoot it', '', { room });
      } else if (k > .45) {
        const s = s01(.45, 1, k);
        const r = (150 - 62 * s) * mix(1, .62, e.fold);
        c.save();
        c.globalAlpha *= s01(.45, .52, k);
        mark(find(g.bossAt()), r, INK.boss, 'Charging', '', { room });
        c.restore();
      }
      const me = g.posOf(0);
      const bolts = g.bolts.filter(b => b.owner === 'boss').map(b => ({ b, d: len(sub(b.p, me)) })).sort((a, b) => a.d - b.d);
      const set = [];
      for (const { b, d } of bolts) {
        const q = find(b.p);
        if (set.some(o => Math.hypot(o[0] - q[0], o[1] - q[1]) < .16 * u)) continue;
        set.push([...q]);
        mark(q, 26 + 44 * clamp(1 - d / 13, 0, 1), INK.white, set.length === 1 ? 'Shoot it down' : '', '', { room });
      }
    }

    function drawSolo() {
      const q = g.quasar > 0;
      const pop = less?.matches ? 0 : (S.bump || 0);
      const X = (s, h, at) => {
        const w = measure(s, Math.max(LEAST, h * u)) / u / 2;
        return clamp(at, -a + w + .022, a - w - .022);
      };
      const grow = (y, k, f) => {
        if (k < 1.004) f(1);
        else {
          c.save();
          c.translate(hud.X(0), hud.Y(y));
          c.scale(k, k);
          c.translate(-hud.X(0), -hud.Y(y));
          f(k);
          c.restore();
        }
      };
      const shade = flatness => ctx => {
        ctx.scale(1, flatness);
        const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        for (let j = 0; j <= 8; j++) gradient.addColorStop(j / 8, `rgba(8,4,10,${.72 * (1 - s01(0, 1, j / 8))})`);
        ctx.fillStyle = gradient;
        ctx.fillRect(-1, -1, 2, 2);
      };
      hud.stamp('shade', hud.X(0), hud.Y(p.combo > 1 ? .77 : .85), .4 * z * u, [-1, -.5, 1, .5], shade(.5));
      grow(.86, 1 + pop * .12, swell => hud.say(num(S.shown), 0, .8, .084 * z, {
        align: 'center', even: true, swell, extra: .1, color: q ? '#ffe0a0' : BONE, back: .85
      }));
      if (p.combo > 1) {
        grow(.7, 1 + pop * .16, swell => hud.say(`Times ${+p.mult.toFixed(1)}`, 0, .67, .05 * z, { align: 'center', swell, color: GOLD, back: .8 }));
        hud.say(`${p.combo} in a row`, 0, .592, .032 * z, { align: 'center', back: .8 });
      }
      for (let j = 0; j < p.perks.length; j++) {
        const k = p.perks[j];
        const r = Math.max(13, .036 * u);
        const y = .87 - j * Math.max(.092, (2.3 * r + 4) / u);
        hud.sign(k, hud.X(a) - .035 * u - r, hud.Y(y), r);
        hud.say(PERKS[k]?.[0] || k, a - .062 - 2 * r / u, y - .024, .031 * z, { align: 'right', color: GOLD });
      }
      const l = mix(.5, 1, e.l);
      const r = mix(.5, 1, e.r);
      const low = SILL - .105;
      const end = g.left < 5 && g.card <= 0;
      const urgent = g.phase === 'act' && g.left < 10 && g.card <= 0;
      if (g.fall >= 1) {
        hud.stamp('night', hud.X(X('7', .07, -x)), hud.Y(SILL + TALL + .08), .155 * u, [-1, -.8, 1, .8], shade(.8));
        hud.say('Two holes', X('Two holes', .038, -x), low, .038, { align: 'center', color: GOLD });
        hud.say('Double score', X('Double score', .031, -x), low - .075, .031, { align: 'center' });
      } else if (q) {
        hud.stamp('night', hud.X(X('7', .07, -x)), hud.Y(SILL + TALL + .08), .155 * u, [-1, -.8, 1, .8], shade(.8));
        hud.say(Math.ceil(g.quasar), X('7', .07, -x), SILL + TALL + .055, .07, { align: 'center', alpha: l, color: '#fff0c4' });
        hud.say('Quasar', X('Quasar', .038, -x), low, .038, { align: 'center', color: GOLD });
        hud.say('Double score', X('Double score', .031, -x), low - .075, .031, { align: 'center' });
      } else hud.say('Heat', X('Heat', .038, -x), low, .038, { align: 'center', alpha: .95 * l });
      hud.say('Time', X('Time', .038, x), low, .038, { align: 'center', alpha: .95 * r });
      const n = Math.ceil(Math.max(0, g.left));
      const growth = end ? 1 + .17 * (6 - Math.max(1, n)) : 1;
      const h = .056 * (end ? Math.max(1.33, growth) : urgent ? 1.33 : 1);
      const beat = end && !less?.matches ? 1 + .22 * Math.exp(-e.beat * 5) : 1;
      const tx = X(String(n), h * beat, x);
      const ty = SILL + TALL + .055;
      hud.stamp('night', hud.X(tx), hud.Y(ty + h * .5), .155 * u, [-1, -.8, 1, .8], shade(.8));
      c.save();
      c.translate(hud.X(tx), hud.Y(ty));
      c.scale(beat, beat);
      write(c, n, 0, 0, Math.max(LEAST, h * u), {
        align: 'center', extra: .1, even: true, swell: beat, alpha: end ? 1 : urgent ? Math.max(.85, r) : r,
        color: end || (g.boss && g.left < 10) ? '#ffcf7a' : BONE, back: .85
      });
      c.restore();
      if (g.boss && g.fall === null) {
        for (let j = 0; j < g.boss.max; j++) {
          hud.eye(hud.X((j - (g.boss.max - 1) / 2) * .085), hud.Y(-.83), .0275 * u, (e.eyes[j] || 0) * mix(1, .5, e.fold), g.card > 0 ? s01(2.1, 1.2, g.card) : 1);
        }
      }
    }

    function drawDuel() {
      const X = hud.X(i === 1 ? -a : a);
      const dir = i === 1 ? 1 : -1;
      const w = .026 * u;
      const z = clamp(a / .8, .5, 1);
      const tall = Math.max(38, .155 * u * mix(.8, 1, z));
      const gap = tall * .5;
      const foot = hud.Y(-.845);
      const wide = gap * 5 + tall * .3;
      const rgb = i === 1 ? INK.two : INK.you;
      const y0 = hud.v.y;
      const H = hud.v.h / w;
      hud.stamp('shaft', X, y0, w, [-1, 0, 1, H], (ctx, px) => shaft(ctx, H, px));
      const box = i === 1 ? [0, -.3, wide / w + 1.4, 2.2] : [-wide / w - 1.4, -.3, 0, 2.2];
      hud.stamp('ledge' + i, X, foot, w, box, draw);
      function draw(ctx) {
        ctx.scale(dir, 1);
        const L = wide / w + .8;
        const gradient = ctx.createLinearGradient(0, -.2, 0, 1.6);
        gradient.addColorStop(0, '#a08c6c');
        gradient.addColorStop(.16, '#6a5c48');
        gradient.addColorStop(1, '#17120f');
        ctx.fillStyle = gradient;
        ctx.strokeStyle = 'rgba(3,2,6,.9)';
        ctx.lineWidth = .16;
        ctx.beginPath();
        ctx.moveTo(.6, -.12);
        ctx.lineTo(L, -.12);
        ctx.lineTo(L, .28);
        ctx.quadraticCurveTo(L * .5, .5, 1, 1.9);
        ctx.lineTo(.6, 1.9);
        ctx.closePath();
        ctx.stroke();
        ctx.fill();
        ctx.fillStyle = 'rgba(255,222,160,.55)';
        ctx.fillRect(1, -.14, L - 1, .07);
      }
      for (let n = 0; n < 5; n++) {
        const since = S.t - (e.out[i][n] ?? -9);
        hud.candle(X + dir * (w * 1.35 + gap * (n + .5)), foot - w * .1, tall, n < p.hp, rgb, less?.matches ? 0 : S.t, n + i * 7, less?.matches ? 9 : since);
      }
      const h = .036 * mix(.85, 1, z);
      const at = (i === 1 ? -a : a) + dir * (w * 1.35 + gap * 2.5) / u;
      hud.say(`Player ${i + 1}`, at, -.945, h, { align: 'center', color: `rgb(${rgb})` });
      const n = Math.ceil(Math.max(0, g.left));
      const end = n <= 10 && g.card <= 0;
      const R = Math.max(34, .098 * u * mix(.8, 1, z));
      const y = y0 + R * 1.32 + .02 * u;
      const beat = end && !less?.matches ? Math.exp(-e.beat * 4) : 0;
      hud.stamp('clock', X, y, R, [-1.3, -1.42, 1.3, 1.6], clockFace);
      if (end) {
        c.beginPath();
        c.arc(X, y, R * .8, 0, 7);
        c.fillStyle = `rgba(255,120,30,${.16 + .34 * beat})`;
        c.fill();
      }
      c.beginPath();
      c.arc(X, y, R * .86, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * clamp(g.left / g.rules.len, 0, 1));
      c.strokeStyle = end ? '#ffcf7a' : GILT;
      c.lineWidth = R * .07;
      c.stroke();
      const s = R * (.5 + .1 * beat);
      write(c, n, X, y + s * .74, s, { align: 'center', swell: 1 + .2 * beat, color: end ? '#ffd890' : BONE, extra: .08, even: true });
    }
  });
}

function shaft(c, H, px) {
  const stops = [[0, .02], [.06, .3], [.16, .1], [.22, .05], [.3, .26], [.46, .5], [.6, .3], [.76, .06], [.82, .05], [.9, .22], [.97, .08], [1, .02]];
  const gradient = c.createLinearGradient(-1, 0, 1, 0);
  for (const [t, k] of stops) {
    const R = k * 235 | 0;
    const G = k * 210 | 0;
    const B = k * 180 | 0;
    gradient.addColorStop(t, `rgb(${R},${G},${B})`);
  }
  c.fillStyle = '#050308';
  c.fillRect(-1, 0, 2, H);
  c.fillStyle = gradient;
  c.fillRect(-1, 0, 2, H);
  const n = Math.round(H / 7);
  for (let i = 0; i < n; i++) {
    const y = H * i / n;
    const tint = hash(i) > .5 ? '255,225,180' : '0,0,0';
    c.fillStyle = `rgba(${tint},${.04 + .09 * hash(i + 9)})`;
    c.fillRect(-1, y, 2, H / n);
    c.fillStyle = 'rgba(0,0,0,.6)';
    c.fillRect(-1, y, 2, Math.max(1.2 / px, .07));
    c.fillStyle = 'rgba(255,230,190,.16)';
    c.fillRect(-1, y + .08, 2, .05);
  }
  for (let i = 0; i < H * 5; i++) {
    const tint = hash(i * 3) > .6 ? '255,235,200' : '0,0,0';
    c.fillStyle = `rgba(${tint},.12)`;
    c.fillRect(hash(i) * 2 - 1, hash(i + 700) * H, .05 + .14 * hash(i + 5), .05 + .1 * hash(i + 6));
  }
}

function clockFace(c) {
  c.lineJoin = 'round';
  const gradient = c.createLinearGradient(-1, -1, 1, 1);
  gradient.addColorStop(0, '#b29a76');
  gradient.addColorStop(.5, '#5d5040');
  gradient.addColorStop(1, '#241d18');
  c.beginPath();
  c.moveTo(0, -1.38);
  c.quadraticCurveTo(.22, -1.08, .62, -.98);
  c.arc(0, 0, 1.14, -.99, Math.PI + .99);
  c.quadraticCurveTo(-.22, -1.08, 0, -1.38);
  c.closePath();
  c.strokeStyle = 'rgba(3,2,6,.92)';
  c.lineWidth = .12;
  c.stroke();
  c.fillStyle = gradient;
  c.fill();
  c.beginPath();
  c.arc(0, 0, .96, 0, 7);
  c.fillStyle = '#07050b';
  c.fill();
  c.strokeStyle = 'rgba(0,0,0,.8)';
  c.lineWidth = .06;
  c.stroke();
  c.beginPath();
  c.arc(0, 0, .86, 0, 7);
  c.strokeStyle = 'rgba(233,189,116,.2)';
  c.lineWidth = .05;
  c.stroke();
}