# Spec: src/game.js

Written by Claude Code from the first version of the game. Junie writes the module from this page.

The complete rules, with no drawing, sound or browser code, so that it can be run without a screen. Every target's place is a pure function of world time; that is what lets the trace, the aim assist, the boss and the bots lead a shot.

**How exact.** Two versions fed the same input must stay equal after every step for thousands of steps: every field, every event, and every random draw. So follow the order of steps, the order of random draws and the order of arithmetic as written (formulas are evaluated left to right as they stand; do not regroup or simplify them). `rand()` below always means `this.rand()`; it is called only where this page says so, and formulas draw in the order they are written, left to right. "Emit x {a, b}" means `this.emit('x', { a, b })`, with the fields in that order. Fields named here are read by other modules and tests: keep every name. Do not add state fields or methods that are not on this page. **Sections 12 to 20 are the second version of the game (also written by Claude Code). Where they differ from sections 1 to 11, they win. A duel must behave exactly as sections 1 to 11 say: same numbers, same draws, same events.**

Imports from `./physics.js`: camera, aimDir, stepBolt, refine, solve, solveRound, solveBehind, contact, headOn, project, mouseFor, add, sub, mul, dot, len, nrm, cross, clamp, SPEED, STEP. Vectors are `[x, y, z]` arrays; `add(a, b, k = 1)` is a + k·b.

Exports: `TICK`, `ACTS`, `PERKS`, `rng`, `orbPos`, `Game`, `Bot`. Nothing else is exported.

## 1. Constants and tables

`TICK` = 1/120.

`ACTS`, an array of three objects with fields name, sub, len, bend, trace, assist:

| name | sub | len | bend | trace | assist |
|---|---|---|---|---|---|
| `Shoot what you see` | `Move to aim. Click to fire. Hold to slow time.` | 15 | 1 | 1 | .034 |
| `Now the light lies` | `Shots bend more than light. Trust the trace, not your eyes.` | 28 | 1.7 | .85 | .014 |
| `You are not alone` | `Hit the eye before it fires. Hold for a heavy shot that breaks shields.` | 45 | 1.7 | .75 | .012 |

DUEL (private), same shape: `Duel`, `First to five hits.`, 75, 1.7, .6, .018.

`PERKS`, an object in this key order: split `Three-way shot`, blast `Every kill explodes`, echo `Shots repeat`, lens `Longer trace`.

Private numbers: CARD 2.1, PICK 6, RELOAD .28, BODY .95, FULL 8 (most live targets at once), SLOW .22, FREEZE .05, HOLD .18, FOCUS_TIME 1.8, HEAVY_COST .45, HEAVY_RAD .4, FRONT = Math.cos(70 / 57.2958) (a shield stops bolts arriving within 70 degrees of head-on), REEL 2.1, QUASAR 7, BLAST 2.6, CINE_GAP 11, BOSS_HP 8.

KIND (private): rad = how near counts as a hit, pts = base score.

| kind | rad | pts |
|---|---|---|
| drifter | .68 | 100 |
| volatile | .74 | 120 |
| warden | .9 | 200 |
| comet | .76 | 400 |
| diver | .7 | 220 |
| perk | 1.1 | 0 |
| boss | 1.45 | 500 |

## 2. Free functions

- `rng(seed)`: the well-known mulberry32 generator. State s = seed as unsigned 32 bit. Each call: s = (s + 0x6D2B79F5) as unsigned 32 bit; t = imul(s xor (s >>> 15), 1 | s); then t = (t + imul(t xor (t >>> 7), 61 | t)) xor t; the result is ((t xor (t >>> 14)) as unsigned 32 bit) / 4294967296.
- `orbPos(o, t)`: a circular orbit in a tilted plane. a = o.a + o.w·t; x = cos(a)·o.r; z = sin(a)·o.r; y = z·sin(o.inc); w = z·cos(o.inc). Result `[x·cos(o.node) - w·sin(o.node), y, x·sin(o.node) + w·cos(o.node)]`.
- private `smooth(x)`: limit x to 0..1, then x·x·(3 - 2·x).
- private `angle(a, b)`: acos of dot(a, b) limited to -1..1.

## 3. class Game: state

`constructor({ seed = 1, mode = 'solo' } = {})`. mode is `solo` or `duel`; every test in this page is against the exact text `duel`, anything else, for example the text `other`, plays as solo (so write `mode !== 'duel'`, never `mode === 'solo'`; the only exception is `solo` in Bot.choose). Starting fields, all public:

mode, rand = rng(seed), t 0, ids 0, rate 1, stop 0, stopped -9, act -1, phase `act`, card 0, left 0; events [], bolts [], things [], paths [], echoes [], fuses [], boss null, nova 0, over false, winner -1; heat 0, quasar 0, lastCine -99, wave 0, gap 0; then players; then call nextAct(). (`rules` is created by setRules, `flip` by the first full tick; neither is set in the constructor.)

A player is made from (ang, lift), by a function local to the constructor and not by a method, with these fields in this order: ang, lift, mx 0, my 0, aspect 1.7, cool 0, score 0, combo 0, mult 1, best 0, hp (5 in a duel, else 3), shots 0, hits 0, bent 0, hurt 0, focus (0 in a duel, else 1), charge 0, focusing false, perks [], kills 0, down false, held 0, last null. (A further field `spent` appears only when focus first begins, section 8.)
Duel players: (0, .15) and (π, -.15). Solo: one player (.4, .17).

- `emit(type, data = {})`: push `{ type, ...data }` on events. If events is then longer than 600, remove the first 200 (nobody is listening; do not grow for ever).
- `drain()`: returns the events array and puts a new empty one in its place.
- `setRules()`: A = DUEL in a duel, else ACTS[act limited to 0..2]. lens = player 0's perks include `lens`. this.rules = a copy of A (all six fields) with trace = A.trace · (1.4 with lens, else 1) and assist = A.assist + (.014 with lens, else 0).

## 4. Where things are

- `angAt(i, t)`: seat angle. Solo: ang + .05·t. Duel: sway = .32·sin(t·.43); ang + sway for seat 0, ang + (-sway) for seat 1.
- `cam(i, t = this.t)`: camera(angAt(i, t), lift, mx, my, aspect) of that player.
- `posOf(i, t = this.t)`: the E of camera(angAt(i, t), lift), with the other arguments left at their defaults.
- `seat(t)`: axes of the solo player (player 0) at time t; a = angAt(0, t), l = lift: n = [-cos(a)·cos(l), -sin(l), -sin(a)·cos(l)]; s = nrm(cross(n, [0, 1, 0])); u = cross(s, n). Returns `{ n, s, u }`.
- `at(o, t = this.t)`: the place of a thing. age = t - o.born. By o.type:
  - warden: off = o.off + o.sway·sin(age·o.w); f = o.a + o.spin·age; k = sin(off)·o.r. Place = n·(cos(off)·o.r), plus s times (cos(f)·k), plus u times (sin(f)·k), with seat(t), added in that order: add(add(mul(n, ..), s, ..), u, ..).
  - perk: s·(o.side·5.2), plus n times -1.5, plus u times (.3·sin(age·2 + o.side)), in that order, with seat(t).
  - comet: k = (age / o.life limited to 0..1)·2 - 1; r = o.r + (14.5 - o.r)·k·k; a = 1.95·k·o.side; place = mul(o.m, cos(a)·r) plus o.s times (sin(a)·r).
  - diver: k = age / o.life limited to 0..1; r = 1 + (o.r - 1)·(1 - k ** 1.7); a = o.a + o.w·(1.6·k + 5·k ** 3); place = orbPos of a copy of o with that r and a and with w 0, at time 0.
  - anything else: orbPos(o, age).
- `bossParams(t)`: the boss moves in [angle past the far side of the hole, distance, height]. m = boss.move, k = t - m.t0. The target motion q:
  - m.kind 0: [m.c + .28·sin(t·.8 + m.ph), 9, 1.5·sin(t·.8 + m.ph)]
  - m.kind 1: [m.c + .14·sin(t·.5 + m.ph), 3.9, .8·sin(t·.6 + m.ph)]
  - otherwise: [m.s[0] + m.dir·.85·k, 4.8, 1.3·sin(k·1.4)]
  If k >= m.dur return q. Otherwise w = smooth(k / m.dur), glide = m.dur·(1 - exp(-max(0, k) / m.dur)), and each component i is (m.s[i] + m.v[i]·glide)·(1 - w) + q[i]·w. (t may lie before t0; only the exponent uses max(0, k).)
- `bossAt(t = this.t)`: null without a boss. [o, r, y] = bossParams(t); a = angAt(0, t) + π + o; result [cos(a)·r, y, sin(a)·r].
- `bossMove(kind, dur)`: s = bossParams(this.t), e = bossParams(this.t + .01), side = -1 if s[0] > 0 else 1. Replace boss.move by an object with, in this order: kind, dur, t0 = this.t, s, v = componentwise (e[i] - s[i]) / .01, ph = rand()·6, dir = -1 if rand() < .5 else 1, c = side·(.95 if kind is not 0, else .8 + rand()·.3). So there are 2 draws for kinds 1 and 2, and 3 for kind 0.

## 5. Acts, picks and spawning

- `nextAct()`:
  1. In a duel with act >= 0: finish() and return.
  2. act + 1; phase `act`; setRules(); card = CARD; left = rules.len; wave 0; gap 0; clear().
  3. ONLY when the mode is not `duel`, both of these: (a) if act is now 2, create the boss (below); (b) in each of the acts 0, 1 and 2, spawnWave(). In a duel neither happens: a duel never has things, and never draws a random number here.
  4. Emit act {act, name, sub} with name and sub from rules.
  Boss: first draw c = .6 if rand() < .5 else -.6. Then this.boss = { hp 8, max 8, phase 0, charge 0, flash 0, shield 0, open 0, guard 0, safe 0, volley 0, next 0, cracks 0, spin: rand()·6, move: { kind 0, dur 2.6, t0: this.t, s: [c·2, 19, 5], v: [0, 0, 0], ph: rand()·6, dir 1, c } }.
- `endAct()`: emit timeup (no data). In a duel or with act >= 2: finish() and return. Otherwise pool = the keys of PERKS, in order, that player 0 does not own; two times: take out of the pool the entry at floor(rand()·pool.length) and append it to `options`. phase `pick`; left = PICK; clear(); for each option k: put(`perk`, { perk, label: perk, side: -1 for k 0, 1 for k 1 }); emit pick {options}.
- `takePerk(perk, i = 0)`: push it on that player's perks, emit perk {i, perk}, nextAct().
- `clear()`: every thing whose flash is 0 gets flash .5; fuses = [] (a new array). Things are not removed here.
- `finish()`: does nothing if already over. Otherwise, in this order: over true, phase `over`, left 0, card 0; keep(b) for every bolt (section 9; dead ones in the list too); bolts, things, echoes, fuses = new empty arrays; unfocus every player; if quasar is not 0: quasar 0, heat .35, emit heat {quasar: false}; winner: in a duel -1 for equal hp, otherwise 0 if player 0 has more, else 1; in solo 0 if there is a boss with hp <= 0, else -1; emit over {winner}.
- `live()`: things whose flash is 0 (falsy).
- `put(type, o = {})`: makes { id: ++ids, type, rad from KIND, flash 0, born: this.t, shield: 1 for a warden else 0, then all fields of o, which may replace the earlier ones }, pushes it on things and returns it.
- `orbit(near, far, room = 1.9)`: a random orbit that starts well inside the picture and clear of everything else.
  - cam = camera(angAt(0, this.t), player 0's lift), other arguments default; others = places now of all live() things. hard = 1 + .6·u + .2·act, where u is the whole of (1 - left / rules.len) limited to 0..1.
  - Up to 24 tries. Each makes o with fields and draws in this order: r = near + rand()·(far - near); a = rand()·6.283; w = (.09 + rand()·.1)·hard·(-1 if rand() < .5 else 1); inc = (rand() - .5)·1.5; node = rand()·6.283. That is always six draws a try.
  - p = orbPos(o, 0), q = project(cam, p). Accept (stop trying) when q is not null, |q[0]| < 1.4, |q[1]| < .78, dot(p, cam.E) > -.93·o.r·cam.R, and every other place is more than room away from p.
  - Return the last o, accepted or not.
- `drifters(n)`: for k from 0 while k < n and live().length < FULL: put a drifter on orbit(near, far), near 4.4 and far 8 when act is not 0, near 5 and far 7.6 in act 0. The live count is checked again before each one.
- `cluster(n, hearts = 1)`: explosives among drifters that travel together. o = orbit(5.2, 6.4, 3). put volatile with o. If hearts > 1 put a second volatile with a copy of o whose a is o.a + 3 / o.r. Neither is subject to the FULL limit. Then go through the spots [1,0], [-1,0], [0,1], [0,-1], [2,0], [-2,0] in order, while fewer than n drifters have been placed and live().length < FULL: with hearts > 1 skip a spot whose x is 2 (it does not count as placed); otherwise put a drifter with a copy of o whose a is o.a + x·1.5 / o.r and whose r is o.r + y·1.5, and count it.
- `warden()`: nothing if more than one live warden exists. other = the first live warden, if any. put warden with fields and draws in this order: r = 3 + rand()·.8; off = .42 + rand()·.18; sway .14; w = .5 + rand()·.4; spin = other's spin, or without another: -.12 if rand() < .5 else .12; a = other.a + other.spin·(this.t - other.born) + π, or without another: rand()·6.283. So there are 3 draws with another warden, else 5.
- `comet()`: { n, s, u } = seat(this.t). First draw: up = .95 if rand() < .7 else -.95. put comet with r = 5 + rand(); life 5.2; side = -1 if rand() < .5 else 1; m = add(mul(n, cos(up)), u, sin(up)); s.
- `diver()`: o = orbit(7, 8); put diver with a copy of o in which w = Math.sign(o.w), life 7, inc = o.inc·.7.
- `spawnWave()`: n = wave (then wave + 1). What appears, each list from left to right:
  - act 0, by n mod 5: 0 drifters(3); 1 cluster(3); 2 comet, drifters(2); 3 cluster(4); 4 drifters(4).
  - act 1, by n mod 8: 0 warden, drifters(3); 1 cluster(4); 2 diver, drifters(2); 3 warden, cluster(2); 4 comet, drifters(3); 5 cluster(4, 2); 6 diver, warden, drifters(1); 7 warden, warden, cluster(3).
  - act 2 with boss.phase 1: n odd: cluster(2); n even: drifters(2), diver.
  - act 2 otherwise: n mod 4 = 2: comet, drifters(1); else drifters(2).
- `spawnTick(dt)`: n = live().length and u = 1 - left / rules.len (both before anything else); gap + dt. wait in act 2: 1.1 for n < 1, 3 for n < 2, 7 for n < 5, else 99. In other acts: .3 for n < 1, 1.1 - .5·u for n < 3, 6 - 2.2·u for n < 6, else 99. If gap >= wait: gap 0, spawnWave().

## 6. Aiming

- `targets(i)`: everything that player's shot could hit, as functions of time from now. t0 = this.t at the call. Each entry's `at` takes u seconds and gives the place at t0 + u.
  - Duel: exactly one entry { kind `player`, type `player`, i: 1 - i, rad: BODY, at: posOf(1 - i, t0 + u) }.
  - Solo: for each thing, in order, that is hittable: { kind: o.type, type: o.type, thing: o, rad: o.rad, shield: o.shield, at: this.at(o, t0 + u) }. After them, if there is a boss with hp > 0 and safe <= .5: { kind `boss`, type `boss`, rad: 1.45, shield: boss.shield, at: bossAt(t0 + u) }.
  - Call this.at / this.posOf / this.bossAt as methods at the time `at` is used (tests replace them).
- `hittable(o)`: flash is 0 and (type is not perk, or this.t > o.born + .4).
- `aim(i, mx, my)`: only if BOTH numbers are finite: player's mx, my = each limited to -1..1. Otherwise nothing changes.
- `isBlocked(T, c, heavy)`: true when T.shield > 0 and not heavy and headOn(c.v, T.at(c.t), posOf(0, this.t + c.t)) > FRONT. c is a contact {t, v}.
- `assist(i, from, dir, heavy)`: nudges the shot onto the nearest target only when the aim is already almost right. bend and assist from rules; grow = HEAVY_RAD if heavy else 0; best = none; cost = assist·(1.3 if heavy else 1). "Offer (d, c)" means: only if c < cost (strictly): cost = c, best = d. For each T of targets(i):
  1. c = contact(from, dir, bend, T.at, (T.rad + grow)·.92). If c exists and is not blocked, return dir unchanged at once (a shot that hits by itself is left alone).
  2. s = refine(from, dir, bend, T.at, 5, T.rad·.5); a = angle(s.dir, dir). If s.dist < T.rad and a < cost: when T.shield > 0 and not heavy, k = contact(from, s.dir, bend, T.at, T.rad); if k exists and is blocked, offer (s.dir, cost·.999); in every other case offer (s.dir, a).
  3. If T.shield > 0 and not heavy, look for a way in from behind, along the plane through the hole: n = nrm(mul(from, -1)), e = nrm(add(dir, n, -dot(dir, n))). For each k of .35, -.35, .7, -.7, 1, -1: d = nrm(add(dir, e, k·assist)) (rules.assist, not cost); q = contact(from, d, bend, T.at, T.rad·.95); if q exists and is not blocked, offer (d, |k|·assist·.99). All six are always tried.
  Return best, or dir when there is none.
- `press(i)`: ok = fire(i) (always tried first). Then, if the player was not down: down true, held 0, and if not ok, last = null. Return ok.
- `release(i)`: down false, held 0. If not focusing return false. Otherwise focus = max(0, focus - max(0, HEAVY_COST - spent)); unfocus(p); return fire(i, true).
- `unfocus(p)`: if focusing: focusing false, charge 0, emit focus {on: false}.

## 7. Firing and the trace

- `fire(i, heavy = false)`: return false if over, or card > 0, or (cool > 0 and not heavy). Otherwise: cool = RELOAD; pick = phase is `pick`; a new volley record { live 0, hit false, free: pick, boss false } is stored in player's `last` and used as vol; shots + 1 unless pick; volley(i, heavy, vol); if the player has perk echo: vol.live + 1 and push { t: this.t + .18, i, vol } on echoes; return true.
- `volley(i, heavy, vol, echo = false)`: c = cam(i); dir = assist(i, c.E, aimDir(c, p.mx, p.my), heavy); shoot(c.E, dir, i, heavy, vol, c.U). With perk split also, for k of -.06 then .06: shoot(c.E, nrm(add(dir, c.S, k)), i, false, vol, c.U) (never heavy). Then emit fire {owner: i, heavy, echo, at: c.E}.
- `shoot(from, dir, owner, heavy = false, vol = null, up = [0, 1, 0])`: if vol, vol.live + 1. New bolt with fields in this order: id ++ids, owner, heavy, vol, up, t 0, rem 0, n 0, bent 0, kills 0, p (copy of from), v = mul(dir, SPEED), path [copy of from], sim { p: copy of from, v: mul(dir, SPEED) } (separate arrays throughout). Push on bolts and return it. (`hit`, `dead` and `struck` are absent until set.) sim moves in the same fixed steps as the trace, so the prediction is exact at any time scale; p slides between steps for smooth slow motion.
- `trace(i)`: the path the present aim would take, without assist. c = cam(i); a bolt b from a copy of c.E with v = mul(aimDir(c, p.mx, p.my), SPEED); T = targets(i); heavy = player is focusing; pts [], lock false, dead false, hit 0; N = Math.round(rules.trace·420). For n = 0 .. N-1:
  1. r = stepBolt(b, rules.bend). If r < 1: push a copy of b.p on pts and stop. If r > 17 and dot(b.p, b.v) > 0: stop.
  2. Only when n mod 5 is 0: push a copy of b.p; t = (n + 1)·STEP; and, if neither lock nor dead yet, for each q of T (all of them, without stopping early) with len(sub(q.at(t), b.p)) < q.rad + (HEAVY_RAD if heavy else 0): if isBlocked(q, { t, v: b.v }, heavy) then dead = true, else if not yet locked: lock true, hit = pts.length.
  Return `{ pts, lock, hit }`.

## 8. Time

- `step(real)`: real time in, world time out. Nothing unless real > 0 (so NaN does nothing). real = min(real, .25); n = ceil(real / TICK - 1e-6); h = real / n. n times: pace(h) unless the mode is `duel`; then tick(h·this.rate).
- `pace(h)`: what the player feels in real time. p = player 0; playing = not over and card <= 0 (taken once, at the start).
  1. If p.down and playing and not focusing: held + h. Then if held > HOLD and focus > .1: focusing true, spent 0, charge 0, emit focus {on: true}; and if p.last exists and is not free: last.free = true, and if last.hit is false, shots - 1 (the shot that came with the press is not held against you).
  2. If focusing (also when it began just now): charge = min(1, charge + h / .5); use = 0 during a quasar, else h / FOCUS_TIME; focus - use; spent + (1 during a quasar, else use); if focus <= 0: focus 0 and release(0). Otherwise, if playing: focus = min(1, focus + h·(.5 during a quasar, else .04)).
  3. stop = max(0, stop - h). want = FREEZE if stop > 0, else SLOW if focusing, else 1. rate = (rate + (want - rate)·(1 - exp(-h·K))) limited to FREEZE..1, K = 90 if stop > 0, else 16 if focusing, else 12. If want is 1 and rate > .999: rate = 1.
- `hitStop(s, big = false)`: return if a duel, or if not big and this.t - stopped < .35. stopped = this.t; stop = max(stop, s).
- `tick(dt)`, in exactly this order:
  1. t + dt. If over, return (time still advances).
  2. Each player: cool = max(0, cool - dt); hurt = max(0, hurt - dt·1.4).
  3. Each thing with flash not 0: flash = max(0, flash - dt·2.2), and if that is 0, -1. Then things = those with flash >= 0.
  4. One of three:
     - nova > 0: nova - dt; boss.flash = max(0, nova / 1.5); if nova <= 0: finish() and return.
     - else card > 0: card - dt; if card <= 0: card 0, emit go (no data).
     - else: left = max(0, left - dt). If left <= 0: in phase pick, take the things of type perk (whatever their flash) and call takePerk with the perk of number floor(rand()·count), then return; in any other phase endAct(), then return. Otherwise, if phase is act and not a duel: playTick(dt).
  5. Each thing with flash 0, age = this.t - born: a diver with age >= life: flash -1, player 0's combo 0 and mult 1, emit lost {at: this.at(o)}; a comet with age >= life: flash -1. Then things = those with flash >= 0.
  6. Echoes: replace the list by its filtered self: one whose t > this.t stays; otherwise vol.live - 1, then if card <= 0 volley(e.i, false, e.vol, true), and it goes. It is a plain filter over the old list, whose result is assigned afterwards.
  7. Fuses, the same way: one whose t > this.t stays; otherwise if its thing o has flash 0, kill(f.b, o, true), and it goes. (Because the filtered result is assigned at the end, fuses pushed or a list cleared by kill during the filter are lost or overridden exactly as with `this.fuses = this.fuses.filter(...)`. Write it that way. The same for echoes.)
  8. Bolts: copy the list; flip = not flip (absent counts as false, so the first is true); when flip is now true reverse the copy (no fixed order, so ties are fair). For each b of the copy that is not dead, while not over: boltTick(b, dt). Then bolts = those not dead.
  9. In a duel, if any player has hp <= 0: finish(). It is judged after both seats had this instant, so a simultaneous last hit is a draw.
- `playTick(dt)`: if quasar > 0: quasar = max(0, quasar - dt / max(.05, rate)) (seven real seconds); if it is now 0: heat .35, emit heat {quasar: false}. Otherwise heat = max(0, heat - dt·.009). Then spawnTick(dt); then bossTick(dt) if there is a boss.

## 9. The boss

- `bossTick(dt)`: B = boss, was = B.charge.
  1. flash = B.safe / REEL limited to 0..1 (from safe before it falls); then safe = max(0, safe - dt).
  2. Phase 1: if open > 0, open - dt; then shield = shield + (-9 if open is still > 0, else 1.6)·dt, limited to 0..1. Other phases: shield = shield + (9 if guard > 0, else -4)·dt, limited to 0..1.
  3. guard = max(0, guard - dt).
  4. If volley > 0: next - dt; if next <= 0: volley - 1, next = .26, bossFire(). Return in either case.
  5. charge = min(1, charge + dt / D), D = 3, 3.8, 2.8 for phase 0, 1, 2. If was < .5 and charge >= .5: emit bosscharge (no data). If charge >= 1: charge 0, volley = 3 in phase 2 else 1, next 0.
- `bossFire()`: from = bossAt(); t0 = this.t; s = solveRound(from, rules.bend, u -> posOf(0, t0 + u), B.spin); then B.spin + 2.1. If s.dist < 1.5: shoot(from, s.dir, `boss`) with the other arguments left at their defaults, then emit fire {owner: `boss`, heavy: false, at: from} (no echo field).
- `hitBoss(b, back)`: a wound sends it reeling (untouchable while it flashes), then it hides behind a shield for a moment.
  1. at = bossAt(). If B.safe > 0 or b.vol.boss: b.vol.saved = true and return.
  2. b.vol.boss = true (one wound per volley). hp = max(0, hp - (2 if heavy else 1)); charge 0; volley 0; flash 1; safe = REEL if heavy else REEL·.55; guard = REEL + 2 if heavy else REEL·.55 + 1.
  3. If heavy and phase is 1: if shield > .5 emit shield {at}; open = 2.6.
  4. award(b, `boss`, 500, `BACKSTAB` if back else '', at). Emit bosshit {hp, at}.
  5. If hp <= 0: bonus = Math.round(left)·60, added to player 0's score; nova = 1.5; clear(); echoes = []; end(x) for every bolt owned by `boss`; emit bossdown {at, bonus}; cine(b, at, `boss`, `BACKSTAB` if back else bendLabel(b), true); hitStop(.22, true); return.
  6. phase = 2 if hp <= 2, 1 if hp <= 5, else 0. If it differs from B.phase: B.phase = phase; safe + 2; guard + 2; shield 0; open 0; this.gap = 99; this.wave = 0; bossMove(phase, 1.7); emit bossphase {phase}. Otherwise, if phase < 2: bossMove(phase, 1.2).
  7. hitStop(.11 if heavy else .07, true).

## 10. Bolts and scoring

- `boltTick(b, dt)`: s = b.sim, bend = rules.bend (read once). b.t + dt; b.rem + dt. While b.rem >= STEP - 1e-12:
  1. rem = max(0, rem - STEP). Remember the velocity (x, y, z) before the step; r = stepBolt(s, bend); c = cross(old velocity, new velocity).
  2. bent + atan2(len(c), x·v0 + y·v1 + z·v2)·57.2958 with v the new velocity. (Turning adds up, so a loop counts in full.)
  3. n + 1; when the new n is a multiple of 6 push a copy of s.p on path.
  4. If r < 1: emit swallow {owner, at: copy of s.p}; b.p = copy of s.p; end(b); return.
  5. If b.t > 3.4, or r > 26 and dot(s.p, s.v) > 0: end(b); return.
  6. collide(b, s, this.t - b.rem). If b.dead return; if this.over return.
  After the loop: k = rem·sqrt(max(.05, 1 - 1 / len(s.p))); b.p = add(s.p, s.v, k); b.v = s.v (the very same array as sim's, not a copy).
- `collide(b, s, t)`: near(q, r) = the squared distance from s.p to q is < r·r. In this order:
  1. A boss bolt: if near(posOf(0, t), BODY): b.hit true, end(b), hurt(0). Return in either case.
  2. grow = HEAVY_RAD if heavy else 0.
  3. Duel: if near(posOf(1 - owner, t), BODY): b.hit true; award(b, `player`, 300, '', copy of s.p); hurt(1 - owner); only if that player's hp is now <= 0, cine(b, copy of s.p, `player`, '', true); then, after EVERY such hit and not only the last one, end(b) and return.
  4. Solo:
     a. For each bolt x owned by `boss`, not dead, with near(x.p, 1.3 if b is heavy else .7) (x.p, not x.sim.p): b.hit and x.hit true; end(x); award(b, `bolt`, 60, '', copy of x.p); if b is not heavy: end(b) and return. A heavy one goes on.
     b. For each thing o that is hittable: q = at(o, t); skip unless near(q, o.rad + grow). A perk: b.hit true, end(b), takePerk(o.perk, b.owner), return (heavy too). front = o.shield is not 0 and headOn(s.v, q, posOf(0, t)) > FRONT. If front and not heavy: blocked(b, q), return. If front (so heavy): emit shield {at: q}. kill(b, o, false, back) with back = o.shield && !front (so the value 0 for an unshielded thing). If not heavy: end(b), return. A heavy one goes on through the rest.
     c. The boss, if present, hp > 0, phase is act, and b.struck is not set: q = bossAt(t); if near(q, 1.45 + grow): front = headOn(s.v, q, posOf(0, t)) > FRONT. If B.shield > .5 and front and not heavy: in phase 1, cracks + 1, and when that reaches 3: cracks 0, open 3.6, emit shield {at: q}; in every phase blocked(b, q), return. Otherwise b.struck true, b.hit true, hitBoss(b, phase is 1 and not front); if not heavy: end(b), return.
     `for ... of` runs over the live arrays this.bolts and this.things.
  5. Both modes: if b.t > .6 and near(posOf(b.owner, t), 1.2): b.hit true; award(b, `self`, 500, `FULL CIRCLE`, copy of s.p); end(b).
- `blocked(b, q)`: b.vol.saved = true; emit block {at: add(q, nrm(sub(posOf(0), q)), .8)} (posOf at the present time); end(b). It scores nothing but keeps the combo.
- `end(b)`: return if dead. dead true; keep(b); v = b.vol, return if none. v.live - 1; if it is now <= 0 and none of v.hit, v.free, v.saved: that owner's combo 0 and mult 1.
- `keep(b)`: if b.path is longer than 3, push { pts: [all of b.path, then a copy of b.sim.p], hit: true or false from b.hit, owner, heavy } on paths. Then, always, if paths is longer than 160 remove the first one. The points of b.path are not copied again.
- `hurt(i)`: in solo, return if p.hurt > .15. hurt 1; combo 0; mult 1. Duel: hp - 1. Solo: score = max(0, score - 250), and unless a quasar is on, heat·.5. Emit hurt {i}.
- `bendLabel(b)`: `SLINGSHOT` for bent >= 90, `CURVED` for bent >= 45, else ''.
- `award(b, kind, base, label, at, chain = 1)`: p = player b.owner; bend = Math.round(b.bent); quasar = this.quasar > 0 (before any change). b.hit true. If neither b.vol.hit nor b.vol.free: p.hits + 1. b.vol.hit = true. combo + 1; best = max(best, combo); p.bent = max(p.bent, bend); mult = min(5, 1 + (combo - 1)·.25). pts = Math.round((base + bend·3)·mult·(2 if quasar else 1)); score + pts. Emit hit {i: owner, pts, bend, label: label or, if empty, bendLabel(b), at, combo, mult, kind, heavy, chain, quasar}. Return if a duel, or kind is `bolt`, or quasar. heat = min(1, heat + (.052 if the label argument is not empty and not `CHAIN`, else .032)). If heat >= 1 and nova is 0: this.quasar = QUASAR; p.focus 1; emit heat {quasar: true}.
- `kill(b, o, indirect, back = false)`: at = this.at(o) (now); b.kills + 1, chain = the new value; o.flash 1; p.kills + 1. label = `CHAIN` if indirect, else `BACKSTAB` if back, else `COMET` for a comet, else ''. award(b, o.type, KIND pts + (250 if back else 0), label, at, chain). focus = 1 for a comet, else min(1, focus + .04). A volatile: explode(b, at, BLAST); otherwise, with perk blast: explode(b, at, 1.9). If chain is exactly 4, or (not indirect and (b.bent >= 80 or back)): cine(b, at, o.type, `CHAIN` if chain is 4, else label or, if empty, bendLabel(b)). If not indirect: hitStop(.08 if heavy or label is not empty, else .05).
- `explode(b, at, r)`: emit blast {at, r}. For each thing with flash 0, not lit, not a perk: d = len(sub(this.at(o), at)); if d < r: o.lit = true and push { t: this.t + .06 + d·.05, o, b } on fuses. (`lit` is absent until set.)
- `cine(b, at, kind, label, always = false)`: return if not always and this.t - lastCine < CINE_GAP. lastCine = this.t; emit cine {pts: copies of all points of b.path followed by a copy of b.sim.p, at: copy of at, bend: Math.round(b.bent), label, kind, i: b.owner}.

## 11. class Bot

A player made of maths, for the attract screen and the tests. It keeps correcting its aim until it fires. It has its own generator; `rand()` in this section means the BOT's `this.rand()`, never the game's.

`constructor(i = 0, seed = 7, skill = .8)`: fields i, rand = rng(seed), skill, wait .5, plan null, sent [].

- `step(g, dt)`: p = g.players[i].
  1. If g.over or g.card > 0: g.release(i) if p.down; plan null; return.
  2. wait - dt. If there is no plan: return if wait > 0; plan = choose(g); if still none: wait .12, return.
  3. P = plan (this object stays P for the rest of the call). P.time - dt; P.look - dt.
  4. If P.look <= 0 and P.time > .05: P.look = .09; if not track(g, P) and then not swap(g, P): g.release(i), plan null, wait .1, return.
  5. k = 1 - exp(-dt·(8 + 6·skill)); g.aim(i, p.mx + (P.goal[0] - p.mx)·k, p.my + (P.goal[1] - p.my)·k).
  6. If P.time > 0 return. Push { id: P.id, t: g.t } on sent.
  7. If P.heavy and not P.held: P.held = true; P.time = P.hold; P.look = 0; g.press(i); return. (The press shoots at once, the hold slows time, letting go sends the heavy shot.)
  8. If not P.heavy: g.press(i). Then always g.release(i); plan null; wait = (.12 + rand()·(1.1 - .85·skill))·(2 in a duel, else 1).
- `choose(g)`: from = g.posOf(i) (not needed further); solo = g.mode is `solo`; can = solo and p.focus > .4.
  1. sent = those with g.t - x.t < 1. T = g.targets(i) without those whose thing's id is in sent (targets without a thing always stay). near(q) = how many o of T, other than q and not of kind boss, have len(sub(o.at(0), q.at(0))) < 2.6.
  2. top = 0. For each q: w = volatile 1.1 + .7·near(q); comet 2; diver 1.8; warden 1.7 if can, else .5 + .5·skill; anything else 1. For the boss instead: with g.boss.shield > .5: 4 if can, else .3 + .5·skill; otherwise 4 if g.boss.charge > .35, else 1.6. Then w = w·(.4 + rand()) (one draw for every q). If w > top: top = w, best = q.
  3. No best: return null.
  4. heavy = can and (best.shield > .5, or rand() < (.4 if p.focus > .8 else .08), or (g.quasar > 0 and rand() < .4)), evaluated lazily in that order: later draws happen only when the earlier conditions did not decide. time = .75 - .42·skill; lead = time.
  5. at(u) = best.at(u + lead); start = g.posOf(i, g.t + lead). behind = best.shield > .5 and not heavy and (best is not the boss, or rand() < .4), lazily again. (In a duel shield is undefined, so the comparison is false.)
  6. behind: s = solveBehind(start, g.rules.bend, at, best.rad, u -> g.posOf(i, g.t + lead + u), .342, .01); none: return null. Otherwise s = solve(start, g.rules.bend, at, rand()·6); s.dist > 1.2: return null.
  7. err = (1 - skill)·.17·(.75 if heavy else 1). P = { q: best, id: best's thing's id or undefined, dir: s.dir, behind, heavy, time, hold: .32 + rand()·.3, look .09, err: three values (rand() - .5)·err }. Draws: hold first, then the three.
  8. point(g, P, g.t + lead); return P.
- `swap(g, P)`: when the first shot killed what the heavy one was meant for. False if not P.held or P.swapped. from = g.posOf(i). For each q of g.targets(i): s = refine(from, P.dir, g.rules.bend, q.at, 6, .3); at the first with s.dist < 1: set on P q, id (as above), dir = s.dir, swapped true, time = P.time + .25; point(g, P, g.t); return true. False if none.
- `point(g, P, t)`: P.goal = mouseFor(g.angAt(i, t), p.lift, p.aspect, nrm(add(P.dir, P.err))).
- `track(g, P)`: follow the target while the aim settles. T = the first of g.targets(i) with the same kind as P.q and the same thing id as P.id; none: return false. lead = P.time·(max(g.rate, SLOW) if P.heavy and P.held, else 1); from = g.posOf(i, g.t + lead). Unless P.behind: s = refine(from, P.dir, g.rules.bend, u -> T.at(u + lead), 5, .2); if s.dist < 1.5, P.dir = s.dir. point(g, P, g.t + lead); return true.

# The second version

Five things are new in the solo game: the seat rises and sinks between the acts; a bell; a rosary; the boss has a second form; and after its death the game waits for a long picture. "Solo" always means `mode !== 'duel'`.

## 12. New numbers (one block of private constants near the others)

| name | value | meaning |
|---|---|---|
| SEATS | [.17, .52, .10] | height of the solo seat in acts 0, 1, 2 (radians) |
| BOSS_RAD | [1.9, 1.7] | hit radius of the boss in form 0 and form 1 |
| FORM_HP | 6 | hit points of the second form |
| FORM_SAFE | 2.1 | seconds in which the new form cannot be hurt |
| FORM_REEL | .5 | seconds it cannot be hurt after a normal hit (so short that it always stays a target); twice that after a heavy one |
| FORM_LEFT | 16 | the act clock is raised to at least this when the second form starts |
| FEATHER | { charge: 2.4, gap: .22, life: 1.9, rad: .9, heavy: 1.4 } | feather volleys, section 16 |
| FALL | 6.6 | seconds from the death of the boss to the end |
| MERGE | 4.6 | where skipFall() jumps to |
| RINGS | [3.6, 4.6, 6.4] | radius of the bell's wave at its first, second, third hit |
| LIT | [[.4, .1], [.86, .03], [1.06, .035]] | per act: the level the light grows towards, and the share of the way each kill goes |

KIND gets two more entries: `bead` { rad .62, pts 130 } and `bell` { rad 1.25, pts 900 }.

New Game fields, set in the constructor before nextAct(): `rise` (section 13), `rings` = [], `shown` = 0, `lit` = 0, `fall` = null.

## 13. The seat

- `rise` = { from, to, t0, dur }. In the constructor: { from: .17, to: .17, t0: 0, dur: 1 }. In nextAct(), solo only, after act has been raised and before clear() and any spawning: rise = { from: liftAt(0, this.t), to: SEATS[act limited to 0..2], t0: this.t, dur: CARD }.
- `liftAt(i, t = this.t)`: in a duel players[i].lift. Solo: from + (to - from)·smooth((t - t0) / dur).
- Everywhere sections 3 to 11 use a player's `lift` to find a place or a camera (cam, posOf, seat with its time t, orbit, Bot.point with its time t), use liftAt(i, t) for the time in question instead. cam(i, t) and posOf(i, t) and seat(t) use their own t.
- tick(dt), solo, straight after `this.t += dt` and before the `over` test: players[0].lift = liftAt(0). In a duel lift is never written.

## 14. Finding a clear orbit

`orbit(near, far, room = 1.9)` changes: it looks along the path, not only at the start. It is only ever called in solo.
- t1 = this.t + this.card (the fight begins when the card is over). hard as before. others = the places at time t1 of all live() things: this.at(o, t1).
- Five moments: ages 0, 1.2, 2.4, 3.6, 4.8, each at time t1 + age. For each, once, before the tries: camera(angAt(0, time), liftAt(0, time)) with the other arguments default, and, only if there is a boss with form 1, project(that camera, bossAt(time)) as `eye`, else null.
- Up to 24 tries with the same six draws as before. bad = 3 if any of the others is within room of orbPos(o, this.card), else 0. For each of the five moments: p = orbPos(o, this.card + age); if this.fault(cam, p, eye) add 3 for the first moment and 1 for each other. If bad is 0 return o at once. Remember the o with the lowest bad (the first one of equals); after 24 tries return that one.
- `fault(cam, p, eye = null)`: true if a target there would be hard to find or shoot: q = project(cam, p) is null; |q[0]| > 1.4; q[1] > .8 or q[1] < -.78; q[1] > .56 and |q[0]| < .42 (the score stands there); dot(p, cam.E) < -.95·len(p)·cam.R (right behind the hole); len(sub(p, cam.E)) < 5; eye is not null and Math.hypot(q[0] - eye[0], q[1] - eye[1]) < .46.

## 15. How many targets, and when the set pieces come

- `small()`: the live() things that are neither bead nor bell.
- The picture can show 12 figures. MOST = 12 (private constant). `free()` = MOST - things.length - (1 if there is a boss with hp > 0, else 0); things that are dying count too.
- comet(): its first draw gives up = .7 if rand() < .7 else -.8 (it was .95 and -.95: it flew behind the score).
- comet(), diver() and warden() put nothing, and draw nothing, if free() < 1. cluster() also puts nothing, and draws nothing, if free() < 1; its second heart is put only if free() > 0.
- `room()`: true while free() > 0 and small().length < FULL - Math.ceil(live beads / 2) - (1 if a bell is live). drifters() and cluster() test room() where they tested live().length < FULL (the hearts of a cluster still ignore it).
- spawnTick(dt): n = small().length instead of live().length. After its last line it calls `this.pieces()`.
- `pieces()`: at most one thing happens in a call. `shown` counts the set pieces of this act; nextAct() sets it to 0.
  - act 0: if shown is 0, left <= 9 and free() >= 4: shown = 1, bell().
  - act 1: if shown is 0, left <= 23 and free() >= 6: shown = 1, rosary(). Otherwise if shown is 1, left <= 12, left > 5, free() >= 4 and no bead is live: shown = 2, bell().
- `bell()`: side = -1 if rand() < .5 else 1. o = put(`bell`, { hits: 3, rung: 9, side }). Then three drifters that circle it: for k 0..2 put(`drifter`, { bell: o, a: k·2π/3, w: .8·side }).
- `rosary()`: orbit = { r: 5.6, a: rand()·6.283, w: .13·(-1 if rand() < .5 else 1), inc: (rand() - .5)·.3, node: rand()·6.283 }. ring = { id: ++this.ids, left: 6, born: this.t, gone: null, orbit, pts } where pts(t) gives the six places at time t, broken beads included: for k 0..5 orbPos of a copy of orbit with a: orbit.a + k·π/3, at time t - born. Push it on this.rings. Then for k 0..5 put(`bead`, { ...orbit, a: orbit.a + k·π/3, ring: ring.id, k }).
- `at(o, t)` gets two more cases, before the general one:
  - bell: { n, s, u } = seat(t), age = t - o.born. Place = s·(o.side·4.7 + .35·sin(age·.9)), plus u·(1.9 + 4·(1 - smooth(age / .8))), plus n·(-.5). It comes down from above.
  - a drifter with a `bell` field: { s, u } = seat(t), q = this.at(o.bell, t), f = o.a + o.w·(t - o.born). Place = q + s·(cos(f)·2.1) + u·(sin(f)·1.9).
- tick(dt), solo, before the flash loop: every bell's rung += dt; and rings = the rings with gone null or t - gone < 1.2. clear() also sets gone = this.t on every ring whose gone is null. finish() sets rings = [].

**Hitting them** (in collide, in the loop over things, after the perk case and before the shield case):
- A bell: if b.bell === o.id go on to the next thing (this heavy shot already rang it). If o.rung < .2: b.vol.saved = true, end(b), return (a second shot of the same volley dies in the ringing). Otherwise set b.hit = true, b.bell = o.id and call ring(b, o); if not b.heavy: end(b), return; else go on to the next thing.
- `ring(b, o)`: q = this.at(o); hits = max(0, o.hits - (2 if b.heavy else 1)); o.hits = hits; o.rung = 0; r = RINGS[2 - hits] (hits is 0, 1 or 2 now). If hits is 0: this.kill(b, o, false). Otherwise award(b, `bell`, 150, '', q), hitStop(.05) and glow(1). Then emit bell {at: q, left: hits, r} and this.shatter(b, q, r, false).
- `shatter(b, at, r, big)`: the part of explode() that looks for neighbours: every thing with flash 0, not lit, not a perk, not a bell, and (big or not a warden), nearer than r to `at`, becomes lit and gets a fuse exactly as explode() does. explode(b, at, r) = emit blast {at, r}, then shatter(b, at, r, true).
- kill() of a bead, after its award: its ring (found by id) left - 1. When left becomes 0: gone = this.t; pts = Math.round(1500 · p.mult · (2 if quasar > 0 else 1)); p.score += pts; p.focus = 1; emit rosary {at, pts, i: b.owner}.
- **The cathedral lights up.** `glow(k = 1)`: solo only; [top, share] = LIT[act limited to 0..2]; repeat k times: lit = max(lit, min(1, lit + (top - lit)·share)). Every kill() calls glow() once; the last hit on a bell (hits 0, in ring(), after kill) and a full rosary call glow(4) more; every hitBoss() that takes hit points calls glow(). It never falls.

## 16. The boss, second version

- boss gets one more field: `form` 0, placed after `phase`. `bossRad()` = BOSS_RAD[boss.form], or 0 without a boss. It replaces 1.45 in targets() and collide(). KIND.boss.rad = BOSS_RAD[0].
- `bossOpen()`: true if there is a boss with hp > 0, card is 0 or less, and fall is null. targets() lists the boss only if bossOpen() (as well as safe <= .5); collide() tests the boss only if bossOpen(). So while the act's card shows, shots pass it.
- In phases 0 and 1 everything is as before.
- **The change.** In hitBoss, when the phase becomes 2: do the usual steps for a new phase with these differences: B.form = 1; B.hp = B.max = FORM_HP; B.safe = FORM_SAFE (set, not added); B.guard = 0; B.thrown = 0; left = max(left, FORM_LEFT); bossMove(2, 1.9). Call clear(). gap = 0 (not 99): the sky stays empty for a breath while the wheel breaks. Emit bossphase {phase: 2} and then bossform {at}. The phase can never go back: once form is 1 the phase stays 2 whatever hp says.
- **Hits on form 1.** hitBoss then: safe = FORM_REEL, twice that for a heavy shot; guard stays 0; charge and volley are NOT set to 0: it cannot be interrupted, its feathers must be shot down. hp - 1, or - 2 for a heavy shot, as before.
- bossTick in form 1: shield goes to 0 (guard is 0). The charge takes FEATHER.charge seconds. When it is full: charge 0, volley = 3 + min(1, B.thrown), B.count = that number, thrown + 1, next = 0. While volley > 0, each time next runs out: volley - 1, next = FEATHER.gap, this.feather() instead of bossFire(). flash: in form 1 clamp(safe / FORM_REEL, 0, 1).
- **Its way** (bossParams, move kind 2): it swings round the side it is on until it stands between the hole and the player. k = t - m.t0: q = [m.c + .36·sin(k·.9), 5 + .4·sin(k·.6), 1.1 + .75·sin(k·1.3 + 1)]. In bossMove for kind 2, c = π if s[0] > 0 else -π (same draws as before for kind 2).
- **A feather.** `feather()`: a bolt of the boss that flies its own curve and can be shot down. j = B.count - B.volley (1, 2, 3 ... as volley was already lowered). { n, s, u } = seat(this.t); from the boss's place q; f = B.spin + j·2.4 (B.spin is not changed until the volley is over, then B.spin += 1.7); d = add(mul(s, cos(f)), u, sin(f)·.62).
  start = q + d·1.5; end = posOf(0, this.t + FEATHER.life); bend point = add(add(start, d, 2.7), sub(end, start), .3).
  Bolt: made like shoot() makes one (id, owner `boss`, heavy false, vol null, up [0, 1, 0], t 0, rem 0, n 0, bent 0, kills 0, p, v, path, sim), with p = start and two more fields: feather: true, fly: { a: start, c: bend point, e: end, t0: this.t, life: FEATHER.life }. v and sim.v = its speed at the start. Emit fire {owner: `boss`, heavy: false, at: start, feather: true}.
- `featherAt(b, t = this.t)`: f = b.fly, k = max(0, (t - f.t0) / f.life). For k <= 1 the quadratic curve a·(1-k)² + c·2k(1-k) + e·k². For k > 1: e + (e - c)·2·(k - 1).
- boltTick for a feather, instead of everything else there: b.t += dt; b.n++; old = b.p; b.p = featherAt(b); b.v = (b.p - old) / dt if dt > 0; b.sim.p = a copy of b.p; b.sim.v = b.v; every 4th n push a copy of b.p on path; if b.t > f.life + .6 end(b), else collide(b, b.sim, this.t). collide()'s boss branch then hurts the player as with any boss bolt.
- targets(), solo, after the boss: for every live bolt with `feather` and more than .1 s of its life left: { kind: `feather`, type: `bolt`, thing: b, rad: FEATHER.rad, at: featherAt(b, t0 + u) }.
- collide(): a player's shot strikes a boss bolt within 1.3 (heavy) or .7 as before, but a feather within FEATHER.heavy or FEATHER.rad.
- spawnWave in act 2 with form 1: n mod 3 = 1: comet; else drifters(1). spawnTick's wait with form 1: 1.6 for n < 1, else 5 for n < 2, else 99.

## 17. The fall

- When the boss's hp reaches 0 (in hitBoss, where nova was set to 1.5): fall = 0; nova = FALL; boss.fell = a copy of `at`; unfocus every player and set their `down` to false; if quasar > 0: quasar 0, heat .35, emit heat {quasar: false}, before bossdown. The rest as before. glow(3).
- Once boss.fell exists, bossAt(t) always returns a copy of it.
- tick(dt), instead of the nova branch: if fall is not null: fall += dt; nova = max(0, FALL - fall); boss.flash = max(0, 1 - fall / 1.5); if fall >= FALL: nova = 0, finish(), return.
- `skipFall()`: if fall is not null, over is false and 1 <= fall < MERGE: fall = MERGE and return true. Otherwise return false.
- fire() and press() do nothing while fall is not null (return false). pace(): `playing` is also false then.
- Without a kill nothing of this happens and fall stays null.

## 18. The bot, second version

- step(): it also rests (as with a card) while g.fall is not null.
- point() uses g.liftAt(this.i, t) instead of p.lift.
- choose(), new weights before the random factor: feather 2.6; bell 1.7; bead 1.1 + .3·(6 - left of its ring). The boss in form 1: 4. heavy is never wanted for a feather.
- near(q) also ignores beads, bells and feathers (as it ignores the boss).
- Everything else, all its draws and their order, stays; in a duel it must do exactly what it did.
