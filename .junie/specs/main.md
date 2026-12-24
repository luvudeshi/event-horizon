# Spec: src/main.js

Written by Claude Code from the first version of the game. Junie writes the module from this page.

The wiring: whose turn it is, what the hands do, and how one picture flows into the next. Rules live in game.js, every look in its own module.
The order of calls, the order of numbers taken from Math.random, and every constant below are part of the result: the module is compared frame by frame with the first version. Where the page says "first", "then", "stop here", it means it. Do not add guards, fallbacks or tidying that are not described. The file has six parts, in this order, in one module.

Notation: `S` is the present visitor (module variable, replaced as a whole). dt is seconds. "ease x toward v at rate r" always means x = to(x, v, r, dt). s01(a, b, x) is the smooth step of x between a and b (b may be below a, which turns it round), soft(a, b, x) a softer one, mix(a, b, k) linear, mix3 the same for triples; these come from cards.js. add(a, b, k = 1) is a + k·b.

---

## Part 1. Imports, helpers, one visitor, changing the scene

Imports, all from sibling modules, evaluated in this order:
render.js Renderer · lines.js Lines, projectFast, slopeFor, warmLenses · glass.js Glass · particles.js Sparks · cine.js Cine · audio.js Sound · board.js Board · hud.js Hud · game.js Game, Bot, ACTS · title.js Title · end.js End · cards.js Cards, cards, calm, mix, mix3, s01, soft, tell · play.js playGlass, playWords · light.js drawTrace, drawBolts, drawRide, clearBolts · scene.js COL, PERKS, ENTER, objects · physics.js camera, mul, add, nrm, cross, dot, clamp, len, sub.

Helpers:
- `quiet()`: true unless localStorage item `event-horizon:sound` is exactly `on`; true too when localStorage throws.
- `$` = document.querySelector. `num(n)` = Math.round(n).toLocaleString('en-US').
- `board` = new Board(), then `snd` = new Sound(), then `hud` = new Hud(the element #ov), then `decks` = [cards, new Cards()] (cards is the shared deck exported by cards.js).
- `chan` = new BroadcastChannel('event-horizon') when globalThis has BroadcastChannel, else null.
- `to(a, b, rate, dt)` = a + (b - a)·(1 - exp(-rate·dt)).
- `wide()` = hud.fixed?.[0] || innerWidth; `high()` = hud.fixed?.[1] || innerHeight.
- `gfx` = new Renderer(#gl), `lines` = new Lines(gfx.gl), `G` = new Glass(gfx.gl), made in one try. If any of it throws: the text of #fail becomes `Event Horizon needs a browser with WebGL 2. ` + error.message, and the error is thrown again.
- On #gl `webglcontextrestored`: lines.init(gfx.gl), then G.init(gfx.gl).

Module variables: `S`, and `cams` (the cameras of the last picture), at first [camera(0, .17)].

`fresh(phase, mode = 'solo')` returns a new object. Everything about one visitor lives in it, so a reset cannot leave anything behind. phase is 'title' (scr: the front, or bots playing behind a small name when demo is set), 'play' or 'end' (scr: the last picture). Fields:
- phase, mode, g: new Game({ seed: (Math.random() · 2^31) | 0, mode }), scr null, demo false, bots [], sparks new Sparks(1600), cine null, held [], later null, back null, close null, gate null, pops [];
- numbers starting at 0: t, idle, shown, dawn, dusk, shake, kick, punch, shock, seat, flash, heat, jet, nova, focus, palette, eyes, stare, bump, box, n, fell, linger, hush;
- at [.5, .5], wave 9, p2 [0, 0], keys {}, padFire false, home 1 and near 1 (home 0..1 is how much of the fight's display shows: it goes away for a ride and comes back after it), intro null, want false, tapped false.
Other fields are added later where this page says so (art, veil, toldBlock, cineOf, pending, hitDone, dive); they are not set by fresh.

`enter(s, name = s.phase)`: S = s; for each deck: reset(), then low = null, side = .5, ground = 0; then clearBolts(lines); then document.body.dataset.phase = name.

`attract(entry = true)`: s = fresh('title'); s.scr = new Title({ board, entry }); s.dusk = 0 if entry else 1; enter(s). entry false opens on the held picture, for coming back from the bots.

`rehearse()`: nobody has chosen, so a bot shows the game for a while, straight in the second act. s = fresh('title'); demo = true; bots = [new Bot(0, (Math.random() · 1e6) | 0, .85)]; s.g.nextAct(); s.g.card = 0; push 'blast' to the perks of player 0; s.g.drain(); palette = 1; dusk = 1; enter(s, 'demo'). (phase stays 'title', the body's data-phase is `demo`.)

`play(mode = 'solo')`: first, if not quiet(), snd.start(). s = fresh('play', mode); in a duel palette = 1; if calm() dusk = 1, else dawn = 1; enter(s); setAspect(); then in a duel, for each deck with a = wide() / 2 / high(): low = -.2 if a < .3, -.3 if a < .6, else -.36; side = .1.

`finish()`: with the same S: phase = 'end'; t = idle = 0; gate, close, cine and back = null; sparks.clear(); reset() both decks (only reset, not the other three fields); art = each entry of g.paths as a copy whose pts keep only every third point (index divisible by 3) and the last one; scr = new End(S, board); body data-phase = 'end'; sendArt().

`pass(then, dur = .32, light = false, idle = false)`: leave by way of light or dark, then go on. If not idle, first unidle(). Then only if S.gate is empty: S.gate = { t: 0, dur, light: light && !calm(), then, idle }. So the first call wins, but a person's choice beats a change of scene nobody asked for.
`unidle()`: if S.gate is set and its idle is true: S.dusk = max(S.dusk, gate.t / gate.dur), then S.gate = null.
`home()`: at the end S.scr.leave(); otherwise pass(() => attract(!S.demo), .32) (S.demo is read when the gate opens).
`sendArt()`: chan?.postMessage({ k: 'paths', paths: S.art }).
Listen on chan (if there is one) for `message`: if its data's k is 'hello' and S.phase is 'end', sendArt() (a crowd screen opened late).
`sound(on)`: write localStorage `event-horizon:sound` = 'on' or 'off', ignoring an error; snd.mute(!on); then if on, snd.start().

`split()`: mode is duel, and there is no S.cine, no S.back, and not (S.close with S.close.one).
`views()`: n = 2 if split() else 1; for i below n: { x: i/n, y: 0, w: 1/n, h: 1, asp: wide() / n / high() }.
`setAspect()`: n = 2 for a duel (whatever split says), else 1; every player's aspect = wide() / n / high().

---

## Part 2. Cameras

A camera is { E, F, S, U, R, aspect, focal } (see physics.md).

- `feel(cam)`: the player's camera plus what makes it feel alive; the rules never see it. k = 0 if calm(), else S.shake². T = S.t · 31. a = k·.035·sin(1.3T), b = k·.03·sin(1.7T + 2), r = k·.05·sin(1.1T + 4). far = 1 + .55·S.dawn³ (you arrive from outside).
  F = nrm((cam.F + a·cam.S) + b·cam.U). s = nrm(F × cam.U), U = s × F. Then roll: s = nrm(s + r·U), U = s × F again.
  Return a copy of cam with E = cam.E · far, R = cam.R · far, F, S = s, U, focal = cam.focal · (1 + S.focus·.16 - (0 if calm() else S.punch·.05)).
- `level(E, F, up, o)`: f = nrm(F), s = nrm(f × up); a copy of o with E, F = f, S = s, U = s × f, R = len(E).
- `turn(a, b, k)`: from one direction to another at an even rate. w = acos(clamp(a·b, -1, 1)); w < 1e-3 returns b. s = b - (a·b)a; if len(s) > 1e-3 s = nrm(s), else s = nrm(a × v) with v = [0,1,0] if |a.y| < .9, else [1,0,0]. Result a·cos(wk) + s·sin(wk).
- `dive(cam, k, one = false)`: a fall straight into the black, the last thing seen. f = nrm(-cam.E). q = s01(0, .85 if one else .75, k). z = clamp(2k - 1, 0, 1) if one, else k (from a ride the view must first turn right round). goal = max(cam.focal, 1.5 · hypot(cam.aspect, 1) · cam.R / 2.6).
  Return level(cam.E, turn(cam.F, nrm(f + (.95 / cam.R)·cam.U), q), mix3(cam.U, [0,1,0], q), { aspect: cam.aspect, focal: cam.focal · (goal / cam.focal)^(z^1.8) }).
- `flyBack({ from, blind }, cam, x)`: after a ride, from where the shot struck round the hole to the player's own seat. k = s01(0, 1, x), a = nrm(from.E), b = nrm(cam.E), n = a × b, w = atan2(len(n), a·b); then n = nrm(n) if len(n) > .02, else [0,1,0]; t = n × a; r = mix(from.R, cam.R, k) + 2.5·sin(πk)·s01(1, 2.6, w); E = (a·cos(wk) + t·sin(wk)) · r.
  Return level(E, turn(nrm(from.F), cam.F, s01(0, .78, x) if blind else k), mix3(from.U, cam.U, k), { aspect: cam.aspect, focal: mix(from.focal, cam.focal, k) }).
- `sight(E, p)`: the direction in which p is seen from E, bent light and all. R = len(E), r = len(p), n = E · (1/R), q = p · (1/r), c = clamp(n·q, -1, 1), side = q - c·n, l = len(side). If l < 1e-3: nrm(p - E). Else nrm(n · (-slopeFor(R, r, acos(c)) · R) + (1/l)·side).
- `approach(cam)`: the seraph's entrance. While its act's card stands the view leaves the seat, closes in on where it really is, sees it open, and is back in time. I = S.intro, T = I.t, p = S.g.bossAt(), way = p - cam.E, D = len(way). off = 1 if I.skip < 0, else 1 - s01(0, .34, I.skip).
  go = soft(.02, .84, T) · (1 - soft(1.3, 2.02, T)) · off. turned = s01(0, .6, T) · (1 - s01(1.38, 2.02, T)) · off. Store I.k = max(go, turned).
  E = cam.E + way · (go · (1 - (5.2 - .5·s01(.6, 1.7, T)) / D)). Return level(E, mix3(cam.F, sight(E, p), turned), mix3(cam.U, [0,1,0], turned), { aspect: cam.aspect, focal: cam.focal }).
- `spot`: one shared [0, 0] that projectFast(cam, x, y, z, spot) writes to (it returns whether the point is seen).
- `screenOf(i, p)`: where p stands on the whole picture, 0..1 both ways. n = cams.length, k = i if i < n else 0. If seen by cams[k]: [(k + .5 + spot[0] / cams[k].aspect / 2) / n, .5 + spot[1] / 2]. Else [(k + .5) / n, .5].

---

## Part 3. Words that keep clear, and what the rules say has happened

`room(d, text, h, spots, secs = 2, i = 0, from = 0)`: the height at which words can stand with nothing to shoot behind them for as long as they last.
- g = S.g, asp = aspect of player i, cam = g.cam(i), W = min(asp·.8, 1.3, d.width(text)·h/2).
- Things to avoid, each { rad, at(t) }: in a duel only the rival, rad .95 at g.posOf(1 - i, t). Else every g.things that has no flash, with its rad, at g.at(q, t). In both cases also the boss if g.boss?.hp > 0: rad 1.9 at g.bossAt(t).
- The cost of spot y (index n in spots) starts at 3 + n·.1 when y > 0 and n·.5 otherwise (the high ones, over the burning rim, only when the low ones are crowded). For each thing and k = 0..5: p = at(g.t + from + secs·k/5); r = 1.2·rad / max(2, len(p - cam.E)) · cam.focal; add 1 if projectFast sees p and |spot x| < W + r + .05 and spot y > y - .18 - r and spot y < y + h·1.5 + .02 + r.
- Return the first spot with the least cost.

`LABEL`: SLINGSHOT 'Slingshot', BACKSTAB 'From behind', 'FULL CIRCLE' 'Full circle', COMET 'Comet'.

`say(text, o = {}, i = 0)`: a short call over the fight of seat i.
1. Only when S.phase is 'play'.
2. If S.cine or S.back: S.later = [text, o, i], stop (it waits until the player is back).
3. If not a duel and g.card > 0: if o.keep, S.later = [text, o, i]; stop either way (an act's name is never wiped: news that lasts waits, a shot's praise is dropped).
4. d = decks[i] in a duel, decks[0] otherwise. low = d.low, or d.base(aspect of player 0) when d.low is null or undefined.
5. d.call(text, copy of o with low = room(d, text, .1, [low, or -.6 if low > 0; .46 if the aspect of player 0 < .7, else .36], o.life || 1.25, i in a duel, else 0)).

`shake(k)`: S.shake = max(S.shake, k). `ripple(k, at, i = 0)`: S.shock = max(S.shock, k); S.at = screenOf(i, at) when at is given, else [.5, .5]; S.seat = i.

`apply(e)`: live = S.phase is 'play'; k = S.sparks; duel. First, if live, snd.play(e). Then by e.type ("burst", "shell", "feathers" are methods of k; `flash to x` means S.flash = max(S.flash, x)):

- **act**: nothing unless live.
  - Duel: for each deck i: act({ name: 'Duel', act: 4 + i, sub: 'First to five hits. ' + ('Use the arrow keys and Enter, or a gamepad.' for i = 1, 'Use the mouse.' for i = 0) }). Then tell('Duel', 'First to five hits. Player 1 uses the mouse. Player 2 uses the arrow keys and Enter, or a gamepad.').
  - Solo: last = e.act is 2, tall = aspect of player 0 < .7. If last and not calm(): S.intro = { t: 0, k: 0, skip: -1 }. cards.act(copy of e with wait = 0 unless last; for last .5 if calm() else 1.7). Then cards.low = room(cards, e.name, .15, spots, 2, 0, from), from being 0 unless last, for last .5 if calm() else 1.5. spots: tall [-.36, .46]; else last [-.52, and .36 if the combo of player 0 > 1 else .46]; else [-.6, -.7, then -.78 only if the aspect > 1.4, .36, then .5 only if e.act is 0].
- **pick**: if live: cards.low = -.5 if the aspect of player 0 < .7, else null; then cards.pick().
- **go**: if S.phase is 'play', not a duel, g.act is 2 and not calm(): S.linger = 1.3; otherwise clear() both decks. After either, if not a duel: cards.next = -.52 if g.act is 2 and the aspect of player 0 >= .7, else null.
- **perk**: flash to .12.
- **fire**: unless e.owner is 'boss': S.kick = max(S.kick, 1 if e.heavy else .35); if heavy, shake(.5).
- **hit**: big = heavy, or chain > 1, or label is BACKSTAB or SLINGSHOT. rival = e.kind is 'player'. Colour c: rival COL['player' + (1 - e.i)]; kind 'bolt' COL.bossbolt; else COL[e.kind], or COL.bolt0 when there is none. i = e.i in a duel, else 0. Push a copy of e with t = 0 to S.pops; S.bump = 1; S.wave = 0.
  - burst(e.at, c, count, 6 if big else 4.4, { swirl: 1 }); count is 44 for a rival, 18 for a bolt, else max(26, (130 if big else 80) / max(1, e.chain || 1)). If rival, feathers(e.at, c, 14). shell(e.at, [1, .95, .85], 14 for a bolt, else 46 if big, else 26).
  - shake(.75 if big else .42); ripple(.9 if big else .5, e.at, i).
  - If there is a label, it is not CURVED, and S.cine is empty: say('Chain of ' + e.chain for the label CHAIN, else LABEL[label] or the label itself, { sub: Math.round(e.bend) + '° of bend' if e.bend >= 20, else '' }, i).
- **blast**: shell(e.at, [1, .5, .12], 70); burst(e.at, [1, .4, .08], 40, 7, { swirl: .6 }); shake(.8); ripple(1, e.at).
- **block**: burst(e.at, [.5, .75, 1], 26, 3, { swirl: 0 }); feathers(e.at, [.3, .55, 1], 5); if live and S.toldBlock is not set: S.toldBlock = 1 and say('Shielded', { tone: 'cobalt', sub: 'Curve in from behind, or hold and release a heavy shot', life: 2.4, keep: true }).
- **shield**: feathers(e.at, [.3, .55, 1], 18); ripple(.7, e.at).
- **lost**: burst(e.at, COL.diver, 40, 2, { swirl: 1 }); say('Lost to the dark', { tone: 'violet', life: .9 }).
- **heat**: only if e.quasar: S.flash = .25 (set, not max); shake(1); ripple(1); say('Quasar', { sub: 'Double score. Time is yours.', life: 1.9, keep: true }).
- **hurt**: shake(1.1). If S.cine is empty: ripple(1, null, e.i), then S.at = [(e.i + .5) / 2, .5] in a duel, else [.5, .5]. If not a duel: say('You were hit', { sub: 'Minus 250. Shoot its shots down.', tone: 'ruby', life: 1.4 }).
- **bossphase**: shake(1); ripple(1); say('It shields itself' with sub 'Heavy shots break through' when e.phase is 1, else 'It is falling' with sub 'Finish it'; tone 'ruby', life 1.8).
- **bosshit**: shake(.9); shell(e.at, COL.boss, 60); feathers(e.at, [1, .3, .08], 12).
- **bossdown**: S.nova = 1; flash to .25; shake(1.5); ripple(1, e.at); burst(e.at, [1, .5, .25], 420, 11, { swirl: 1 }); shell(e.at, [1, .9, .75], 160); feathers(e.at, [1, .45, .1], 60); say('Destroyed', { sub: '+' + num(e.bonus) + ' for speed', life: 2 }).
- Any other type does nothing (beyond the snd.play above).

`events()`: ev = S.g.drain(); c = the first of type 'cine'; end = whether any is of type 'over'.
- If c exists, c.pts has more than 3 entries (pts itself may be missing, which counts as none), and not calm() (people who asked for less motion never get the ride): seen = cams[c.i], or cams[0] if there is none. S.cine = new Cine(c, seen.U); S.cine.from = copy of seen with aspect = wide() / high() (begin with what the player sees now). S.fell = 0; S.cineOf = c; S.held = all of ev except c itself and the 'over' ones; S.pending = end. If S.phase is 'play', snd.play(c). w = decks[0].word: if w's text is 'Quasar' and w.t < 1.2: S.later = ['Quasar', { sub: w.sub, life: 1.6, keep: true }, 0]. Then hush() both decks, and stop here (the bang is held until the camera arrives).
- Otherwise apply every event that is not 'over', in order; then if end, over().

`over(from = null, i = 0)`: the rules have finished, the picture has not. If S.demo: pass(() => attract(false), .5, false, true) and stop. Else snd.play({ type: 'over', winner: S.g.winner }) (every time it is called), and if S.close is empty: S.close = { k: 0, from, one: !!from, i }.

---

## Part 4. The second player's hands, and a frame

`input(dt)`: only when S.phase is 'play' and the mode is duel. k = S.keys; p = the first truthy entry of an array copied (spread) from navigator.getGamepads?.() || [] (the method may be missing, may return nothing, and may return a list that is no array). dead(v) = 0 if |v || 0| < .14, else v (not rescaled).
- x = (ArrowRight held) - (ArrowLeft held) + dead(p?.axes[0]). y = (ArrowUp held) - (ArrowDown held) - dead(p?.axes[1]). f = button 0 or button 7 of p is pressed (either may be missing), as a boolean.
- S.p2 = [clamp(S.p2[0] + x·dt·1.2, -1, 1), clamp(S.p2[1] + y·dt·1.2, -1, 1)]; g.aim(1, S.p2[0], S.p2[1]), every frame.
- f and not S.padFire: S.cine.skip() if there is a ride, else g.press(1). Not f and S.padFire: g.release(1). Then S.padFire = f. If x, y or f is not zero/false: S.idle = 0.

`frame(dt, raw = 16)`, the module's only export. In this order:
1. was = S. S.t += dt; S.idle += dt. If S.phase is not 'end', gfx.pace(raw). setAspect(). input(dt). If S.phase is 'title', ready() (part 6).
2. If S.gate?.idle and S.scr?.out >= 0 (someone has just chosen a door): unidle().
3. If S.gate: gate.t += dt; if gate.t >= gate.dur: call gate.then(); if S is no longer was, return. (The gate is not cleared here when S stays the same.)
4. If S.close: close.k += dt / (.4 if calm(), else 1.15 if close.one, else .75); if close.k >= 1: finish() and return.
5. If S.scr, screen(dt), else fight(dt). If S is no longer was, return.
6. The veil of the words (they come and go with the light), g = S.gate read now: (1 - s01(0, .3, S.dawn)) · (1 - s01(0, .8, g.t / g.dur) if g, else 1) · (1 - s01(0, .4, S.close.k) if S.close, else 1) · (1 - S.dusk if S.dusk > 0, else 1). As text: '' if it is > .995, else toFixed(3). Only if this differs from S.veil: store it in S.veil and set it as style.opacity of #ov.
7. Changes nobody asked for, one chain of else-ifs:
   - phase 'title', not S.demo, S.scr.out < 0, S.idle > 20 and S.t > 20: pass(rehearse, .5, false, true);
   - else S.demo and S.t > 25: pass(() => attract(false), .5, false, true);
   - else phase 'end' and (S.idle > 28 or S.t > 90): S.scr.leave();
   - else phase 'play', S.idle > 30 and no S.close: home().

`shade(fx, dt)`: what light and dark do to any picture on its way in or out; changes and returns fx.
1. S.dawn = max(0, S.dawn - dt / .9); S.dusk = max(0, S.dusk - dt / .4). g = S.gate; k = s01(0, 1, g.t / g.dur) if g, else 0.
2. If S.dawn > 0: fx.flash = max(fx.flash || 0, s01(.58, 1.02, S.dawn)); fx.rush = max(fx.rush || 0, .5·S.dawn²).
3. If g?.light: fx.flash = max(fx.flash || 0, k); fx.rush = .4·k (set, not max).
4. fx.dim = (fx.dim, or 1 when null or undefined) · (1 - s01(0, 1, S.dusk)) · (1 - k if g and it is not light, else 1).
5. If S.close: fx.dim is multiplied by 1 - s01(0 if calm() else .72, 1, S.close.k).

`screen(dt)`: the title and the end run themselves. scr = S.scr; scr.step(dt). If scr.done: attract() if it is 'again', else play(scr.done); stop. asp = wide() / high(); v = scr.view(asp); V = { cam: v.cam, x: 0, y: 0, w: 1, h: 1, objs: v.objs }. Then, in order:
lines.begin(v.T); V.lines = lines.view(v.cam, asp); scr.lines(lines); lines.end(); G.begin(v.T); V.glass = G.view(v.cam, asp); scr.glass(G); G.end(); shade(v.fx, dt); cams = [v.cam]; gfx.draw([V], v.T, v.fx, v.world); hud.begin(); scr.words(hud); snd.mood({ scene: S.phase, heat: 0, quasar: 0, focus: 0, act: S.g.act, cam: v.cam }); snd.bolts([]); if chan, and S.n raised by one is even: chan.postMessage(snapshot(V, v.world, v.fx)). (S.n is not raised without chan.)

---

## Part 5. fight(dt): the fight, the bots' run, the rides

At the top: g = S.g, was = S, live = (S.phase is 'play'), duel, still = calm(). "B alive" below always means g.boss?.hp > 0.

### 5.1 The rules, or the ride in their place
1. If duel and (S.hitDone or S.close?.one): S.fell += dt.
2. broken(o), a local helper read when it is used: if o.type is 'player' and S.fell > 0, a copy of o with a = 0 and f = max(.001, 1 - S.fell / 1.25); otherwise o itself (the last hit of a duel breaks whoever it struck).
3. One of three:
   - S.cine (call it c): c.step(dt).
     - If c.impact: S.flash = max(S.flash, .3); if live snd.play({ type: 'impact', at: S.cineOf.at }); S.held.forEach(apply); S.held = []; S.hitDone = true.
     - If c.done: S.held.forEach(apply); S.held = []; from = c.cam(wide() / high()); S.cine = null; S.hitDone = false. Then if S.pending: S.pending = false; over(from, S.cineOf.i || 0); return if S is no longer was. Else S.back = { k: 0, from, blind, c, e: S.cineOf, dur: .75 if S.cineOf.kind is 'boss', else .6 }, with blind = (-(nrm(from.F) · nrm(from.E)) < .5): it looks away from the hole, so on its way home the view crosses empty sky, turns sooner and blinks.
   - else S.back: S.back.k += dt / S.back.dur; at >= 1, S.back = null.
   - else: every bot step(g, dt); g.step(dt); events(); return if S is no longer was.
4. If S.want and neither S.back nor S.cine (the press made during the flight back, as soon as the shot is loaded): if g.over or g.card > 0, S.want = false; else if player 0's cool <= 0: S.want = false, g.press(0), and if S.tapped, g.release(0).
5. If S.intro (I): I.t = ENTER - g.card; if I.skip >= 0, I.skip += dt. Then if g.card <= 0 or g.act is not 2 or I.skip > .34: S.intro = null; else if not I.seen and I.t > .8 and I.skip < 0: I.seen = true, ripple(.55, g.bossAt()), shake(.45).
6. If S.linger > 0: S.linger -= dt, and if it is now <= 0, cards.clear().
7. If S.later, no S.cine, no S.back, not S.linger > 0, and (duel or g.card <= 0): take [text, o, i] out (S.later = null first), then say(text, o, i), except that 'Quasar' is only said if g.quasar > 0.

### 5.2 Everything that eases, in this order
Set c = S.cine (read now), slow = .3 if c or S.back; else 1 if g.over; else g.rate (1 when null or undefined). B = g.boss if alive, else null. p0 = player 0, quasar = g.quasar > 0.
1. S.sparks.step(dt · slow).
2. Every pop's t += dt · (.4 if c else 1); keep those with t < 1.15 (S.pops is a new array).
3. Both decks step(dt).
4. S.shown: if |p0.score - S.shown| < 1 it becomes p0.score; else ease toward (S.shown itself if c and not S.hitDone, else p0.score) at 12.
5. S.focus toward 1 if live, not duel, p0.focusing and not c, else 0, at 11.
6. S.shake = max(0, S.shake - 2.1·dt).
7. S.punch toward S.kick at 24; then S.kick toward 0 at 13.
8. S.shock = max(0, S.shock - 1.5·dt). S.flash toward 0 at 7. S.wave += dt · slow. S.bump toward 0 at 10.
9. S.nova = max(0, S.nova - (0 if c or S.back, else .75·dt)): it waits for you to be back in your seat.
10. S.heat at 2.5 toward: with g.boss (alive or not): .5 if quasar, else .2 + .2·g.heat; without: .75 if quasar (the disc stays darker than what flies before it), else .8·g.heat.
11. S.jet toward 1 if quasar and (no g.boss, or B), else 0; at 3 if quasar, else 5. Then if S.jet < .004 and not quasar, S.jet = 0.
12. S.palette at .9 toward 1 in a duel, else min(2, max(0, g.act)).
13. slain = g.boss?.hp <= 0 (false without a boss). away = c or S.back or slain or g.over or (S.intro and S.intro.k > .06). S.near = 0 if duel and c; else clamp(S.near + (-dt / .14 if away, else dt / .24), 0, 1). S.home = s01(0, 1, S.near).
14. up = for some deck d: d.word?.t > 0, or d.leaf is set and d.leaf.t > 0 and d.leaf.out < 0. (d.word and d.leaf are each one object or null, the call and the open name card of the deck; there is no list.) S.hush at 9 toward: 0 unless S.jet > .01, live, no c and no S.back; then 1 if up, else .5.
15. Every deck's ground = max(S.jet, .6 · min(1, 2·S.nova)).

### 5.3 The picture
V = views(). Two objects for the renderer:
- world = { heat: S.heat, jet: S.jet, wave: S.wave, palette: S.palette, nova: 0 if still or c or S.back, else S.nova; lit: .6, quiet: 1 - S.intro.k if S.intro, else 1; vault: 1, hush: S.hush }.
- fx = { hurt: 0, shock: 0 if still else S.shock, at: S.at, dim: 1, rush: 0, focus: S.focus, flash: 0 if still else S.flash, rays: .1 }.
calmed = 1 - s01(0, .35, S.close.k) if S.close, else 1. lines.begin(g.t); G.begin(S.t).

**During a ride (c)**, only v = V[0], e = S.cineOf:
1. near(q): len(g.at(q) - e.at) < q.rad + .6. dead = the first of g.things with flash > 0 that is near.
2. v.cam = c.cam(v.asp); fx.rush = c.rush; S.dive = null.
3. v.objs = objects(g, e.i || 0, null if S.hitDone else dead), each mapped: broken(o) if S.hitDone; otherwise a copy with f = 0 for type 'boss', a copy with a = 0 for type 'player', else as it is.
4. If not S.hitDone and e.kind is neither 'boss' nor 'player', put first: { type: e.kind if COL has it, else 'drifter'; p: e.at; r: .7; c: COL[e.kind] || COL.drifter; f: 0; a: 0; pp: g.posOf(0); dir: nrm(e.at - c.on(c.P, c.L - 2)) }. Then v.objs = its first 12.
5. v.lines = lines.view(v.cam, v.asp); drawRide(lines, c, e.i || 0); S.sparks.draw(lines).
6. If live, S.home > .01 and not duel: v.glass = G.view(v.cam, v.asp); playGlass(G, S, v, 0); decks[0].glass(G, v.asp).

**Otherwise**, for each view v with index i:
1. v.objs = objects(g, S.close.i if S.close?.one, else i); if S.close?.one, map them through broken.
2. The camera. If S.close?.one: v.cam = dive(S.close.from, 0 if still else S.close.k, true). Else:
   - v.cam = feel(g.cam(i));
   - if S.intro: v.cam = approach(v.cam), then every object that is not the boss gets r multiplied by max(.001, s01(2.5, 6, len(o.p - v.cam.E))) (nothing small may block the view as it flies past);
   - if S.back: v.cam = flyBack(S.back, v.cam, S.back.k);
   - if S.close and not still: v.cam = dive(v.cam, S.close.k).
3. If not duel, live, g.card > 0 and g.act < 2 (nothing can be shot yet, so what stands behind the act's name waits until it has gone): b = decks[0].box(v.asp); grown = max(.001, s01(.45, 0, g.card)). If b (centre b[0], b[1], width b[2], height b[3]), for every object that projectFast(v.cam, o.p, spot) sees: r = 1.2·o.r / max(2, len(o.p - v.cam.E)) · v.cam.focal; out = max(|spot x - b[0]| - b[2]/2, |spot y - b[1]| - b[3]/2) - r; o.r is multiplied by mix(grown, 1, s01(-.06, .04, out)).
4. v.lines = lines.view(v.cam, v.asp).
5. If (live or S.demo), not g.over and S.home > .01: v.tr = g.trace(i); drawTrace(lines, v.tr, i, { focus: S.focus, alpha: S.home }).
6. drawBolts(lines, [] if slain else g.bolts, -1 if S.back else i, v.cam, alpha), alpha = 0 if S.back or slain; else 1 if S.intro; else S.home.
7. S.sparks.draw(lines, alpha), alpha = 0 if S.close?.one; else s01(.5, 1, S.back.k) if S.back; else 1.
8. In a duel v.fx = { hurt: 0 if still or S.close?.one, else player i's hurt · .7 · calmed; focus: 0; shock: fx.shock if S.seat is i, else 0 }.
9. If no S.back and not S.close?.one: v.glass = G.view(v.cam, v.asp); if S.home > .01, playGlass(G, S, v, i); then, only if no S.close: decks[i].room(v.cam, v.objs), decks[i].glass(G, v.asp).

After either:
1. If S.back?.blind: fx.dim = 1 - .8 · s01(.1, .3, S.back.k) · (1 - s01(.42, .66, S.back.k)).
2. If not duel and not c: fx.hurt = 0 if still, else p0.hurt · calmed.
3. The seraph lights its own act. b = the first object of V[0].objs of type 'boss' whose f is not > 0. S.eyes toward (clamp(b.open, or 1 when it has none, 0, 1) if b and B, else 0) at 5 if S.intro, else 1.6. S.stare toward (b.a if b and B, else 0) at 14 if S.intro, else 6. world.eyes = S.eyes · (.42 + .58·S.stare). fx.rays += .16·S.stare.
4. If S.eyes > .01 and g.boss: p = g.bossAt(). If projectFast sees it from V[0].cam: q = [.5 + spot x / V[0].cam.aspect / 2, .5 + spot y / 2]. m = cams[0], which is still the camera of the PREVIOUS picture. z = max(.1, -(m.E · m.F)). h = [.5 - (m.E · m.S) / z · m.focal / m.aspect / 2, .5 - (m.E · m.U) / z · m.focal / 2], each limited to -1..2. w = max(s01(0, 1, S.eyes), s01(0, .4, S.intro?.k || 0)). fx.from = [mix(h[0], q[0], w), mix(h[1], q[1], w)].
5. world.bars = S.box · .11 (S.box before it is eased below).
6. world.detail (close to the seraph and inside its supernova every pixel is dear): .9 if S.intro; else, if c, .6 when S.cineOf.kind is 'boss' and .8 otherwise; else .85 if g.boss and (S.back or S.nova > 0); else .9 if S.jet > 0 or more than 2 of g.things have flash > 0; else 1.
7. lines.end(); G.end(); cams = the cameras of V; shade(fx, dt); gfx.draw(V, g.t, fx, world).

### 5.4 The words
1. hud.begin(). S.box toward 1 if c else 0 at 10. If S.box > .01, hud.letterbox(S.box).
2. If no S.back, not S.close?.one, and not (c and duel): for each view: if S.home > .01, v.call = decks[i].box(v.asp) and playWords(hud, S, v, i); then always hud.view(v, function that calls decks[i].words(hud)).
3. If c, ride(c, S.cineOf); else if S.back, ride(S.back.c, S.back.e, 1 - s01(0, .3, S.back.k)).
4. If S.demo and not c, sign().
5. snd.mood({ scene: 'cine' if c, else 'title' if S.demo, else 'boss' if g.boss, else 'play'; heat: g.heat, quasar: g.quasar, focus: S.focus, act: g.act, cam: cams[0] }). snd.bolts(g.bolts if live and not c, else []).
6. If chan, and S.n raised by one is even: chan.postMessage(snapshot(V[0], world, copy of fx with from = undefined)). (S.n is not raised without chan.)

Everywhere in part 5 S means the module variable, read again each time; c is fixed from 5.2 on.

---

## Part 6. Words over a ride, first-time work, the crowd's message, the picture, the hands, the loop

`ride(c, e, a = 1)`: the count of degrees while the picture rides the shot. chain = 'Chain of 4' if e.label is CHAIN, else ''. bent = e.bend >= 40. k = s01(.2, .45, c.t) · a; stop if k < .01.
- hud.say(text, -hud.a + .14, y, h, { align: 'left', alpha: k, even: bent, extra: .08, color: '#fff0d2', glow: hud.u · .02 }), y -.62 if bent else -.68, h .15 if bent else .1. text: if bent, Math.round(c.degrees) + '°'; else chain, or LABEL[e.label], or 'The last shot' for the kind boss, 'The last hit' for player, else 'Direct hit'.
- If bent: hud.say('degrees of bend, chain of 4' if chain, else 'degrees of bend', -hud.a + .145, -.725, .04, { align: 'left', alpha: k, color: '#ffd38a' }).

`sign()`: over the bot's run, whose game this is and how to have a turn. k = s01(.2, 1, S.t), a = hud.a. Three calls:
1. hud.say('Event Horizon', 0, .8, min(.085, .1a), { align: 'center', alpha: k, color: '#ffe0a0', extra: .1, nib: .22 })
2. hud.say('Light lies to you here', 0, .69, min(.036, .05a), { align: 'center', alpha: k })
3. hud.say('Click to play', 0, -.86, min(.056, .07a), { align: 'center', alpha: k · (1 if calm(), else .8 + .2·sin(3·S.t)), color: '#ffd38a' })

`NAMES()`: the names of ACTS in order, then: Choose one, Duel, Quasar, Shielded, From behind, Slingshot, Full circle, Comet, You were hit, Lost to the dark, It shields itself, It is falling, Destroyed, Chain of 2, Chain of 3, Chain of 4, Chain of 5, Chain of 6.

`ready()`: whatever the browser does slowly the first time is done while the title is still dark or resting, one small piece a frame. `chores` is null at first. On the first call it is built:
- g = new Game({ seed: 3 }); g.act = 1; g.nextAct(); g.t += 3; g.card = 0. asp = wide() / high(); cam = camera(.4, .17, 0, 0, asp).
- dress: for each key k (index i) of the keys of PERKS followed by 'boss': { type: 'boss' for boss, else 'perk'; p: [-6, 0, -3] for boss, else [0, i, 6]; r: 1; c: COL[k]; a: i/3; open: 1; f: 0; pp: cam.E }.
- show(world) makes a chore: lines.begin(0); v = { cam, x: 0, y: 0, w: 1, h: 1, objs: dress followed by the six types drifter, volatile, warden, comet, diver, player (index i) as { type, p: [2i - 5, 2, 4], r: .8, c: COL[type] || COL.player0, a: 1, open: 0, f: .5 for odd i else 0, pp: cam.E, dir: [1, 0, 0] }, lines: lines.view(cam, asp) }; drawTrace(lines, g.trace(0), 0); lines.end(); G.begin(0); v.glass = G.view(cam, asp); for each style of 0, 2, 3, 4, 5: G.window(style/4 - .5, -.5, .05, .4, [1, 1, 1], { style }); G.end(); gfx.draw([v], 0, { dim: 0 }, world).
- words(f) makes a chore: hud.begin(); f(). small(s) is words of: for h of .031, .036, .038: hud.say(s, 0, 0, h, { align: 'center' }).
- chores, in this order:
  1. warmLenses (the function itself)
  2. show of { palette: 2, eyes: 1, detail: .85 }, then the same with detail .8, then with detail .6
  3. show of { jet: .5, detail: .9 }, then { jet: .5, nova: .6, detail: .85 }
  4. for each of NAMES(): Cards.warm(name) (the static method)
  5. for each of ACTS: small of each sentence of its sub, the sentences being all matches of one or more characters that are not a full stop followed by a full stop (a later sentence keeps its leading space)
  6. for each perk (key k, value [a, b]): small(a), small(b), words of hud.sign(k, 50, 50, max(13, .036·hud.u))
  7. small of each: 'Double score. Time is yours.', 'Minus 250. Shoot its shots down.', 'Heavy shots break through', 'Curve in from behind, or hold and release a heavy shot', 'Charging', 'Shoot it down', 'in a row', 'degrees of bend', 'Double score'
  8. for each h of .084, .07, .05, .056, .053, .046, .15: words of hud.say('0123456789,', 0, 0, h, { align: 'center', even: h is .084, .056 or .15; bevel: h > .054 or h is .05 })
  9. one single last chore: words of a function that makes both calls, hud.eye(50, 50, .0275·hud.u, 1) and then hud.eye(50, 50, .0275·hud.u, 0)
- Then on every call, the one that built the list included: take the first chore off the list and run it, if any is left. (The real picture of this frame is drawn over it straight after.)

`snapshot(v, world, fx)`: the message for the crowd screen, with keys in this order. g = S.g, c = S.cine.
k 'state' · phase · mode · act g.act · name g.rules.name · bend g.rules.bend · card g.card · left g.left · t g.t · world · fx: a copy of fx with hurt 0 and focus 0 · objs: [] if S.scr, else v.objs if c, else objects(g, -1) · boss: g.boss && { hp, max } · quasar g.quasar · cine: { cam: v.cam, bolt: null if S.hitDone else c.bolt(), deg: c.degrees } if c, else null · players: for each p, i: { E: g.posOf(i), ang: g.angAt(i, g.t), lift, mx, my, aspect, score, hp, combo } · bolts: for each { id, owner, heavy, p } · pops: those of S.pops not sent before (mark each with sent = true as it goes) as { at, kind, pts } · winner g.winner · board: board.top() · saved: S.scr?.saved || null.

`picture()`, async: the end with the score on it, as a PNG to keep. e = S.scr. Return null if S.phase is not 'end' or e.out >= 0. e.shot = true; in a try: frame(0), then p = e.capture(#gl, #ov) (not awaited yet); finally e.shot = false. b = await p; return null if there is none. Then an `a` element (never added to the page) with href an object URL of b and download `event-horizon.png`; click() it; revoke the URL after 5000 ms; return b.

### The hands
- `last` = [NaN, NaN]. `early()`: S.phase is 'end' and S.t < .8 (a last shot must not press a button that has just appeared).
- `aimAt(e)`: for a pointermove whose clientX and clientY both equal last, stop; otherwise a pointermove stores them in last. S.idle = 0. Stop unless S.phase is 'play'. If it is a pointermove of pointerType 'mouse' with no buttons while player 0 has down set: S.g.release(0) (let go outside the window). S.g.aim(0, clientX / innerWidth · 2 - 1, 1 - clientY / innerHeight · 2).
- `start()`: if S.demo, pass(() => play('solo'), .3, true); else S.scr?.choose?.('solo').
- `down()`: the first that fits: phase 'title': start(). S.cine: S.cine.skip(), but only if S.cine.k > .15 (nothing otherwise). Phase not 'play': nothing. S.back: S.want = true, S.tapped = false. S.intro with skip < 0 and t < 1.7: S.intro.skip = 0. Else S.g.press(0).
- `up()`: only in 'play': if S.want, S.tapped = true; then always S.g.release(0).

Listeners, added in this order ("on window" is the global addEventListener):
1. #end mousedown: if early(), preventDefault (nor take the focus).
2. #end click, in the capture phase: if early(), preventDefault and stopPropagation.
3. window pointermove: aimAt.
4. window pointerdown: if not quiet(), snd.start(); aimAt(e); then down() if e.target has no closest('button,form') and e.button is 0.
5. window pointerup: up. pointercancel: up. blur: up(), then S.keys = {}.
6. onclick of #pic: if e.detail is not 0, e.currentTarget.blur(); then picture(), its rejection to console.error. (After a mouse or a finger the letters go back to the initials; a keyboard keeps its place.)
7. window keydown, in this order:
   - S.idle = 0.
   - Escape: nothing in phase 'title' unless S.demo; otherwise home(). Stop either way (also when the initials have the focus).
   - Stop if e.target matches 'input' (matches may be missing) or meta, ctrl or alt is held.
   - button = e.target.closest?.('button').
   - If phase is 'end' and S.scr.wantsInitials, and it is not (a button with the key ' ' or 'Enter'): if S.t > .8, and not (e.repeat with Enter), and S.scr.type(e.key) returns true: preventDefault. Stop either way: letters are initials here, not hotkeys.
   - k = the key in lower case. Stop if e.repeat and the string 'mfc' includes k.
   - 'm': sound(quiet()). 'f': document.exitFullscreen() if document.fullscreenElement, else document.documentElement.requestFullscreen?.(). 'c': open('crowd.html', 'crowd', 'popup,width=1280,height=720'). Stop after each.
   - If not e.repeat, no button, and k is 'enter' or ' ': phase 'title': start() and stop; phase 'end' and not early(): S.scr.leave() and stop. (Otherwise go on below.) Else, that is when that first condition did not hold: if S.demo, not e.repeat and k is one character long: start() and stop.
   - If phase is 'play' and the mode is duel: S.keys[e.key] = true; if the key is Enter and not e.repeat: S.cine.skip() if there is a ride, else S.g.press(1); if the key starts with 'Arrow', preventDefault.
8. window keyup: delete S.keys[e.key]; if the key is Enter and the mode is duel, S.g.release(1).
9. window contextmenu: preventDefault.

### The loop
Last lines of the module, in this order:
1. snd.mute(quiet()). attract(). then = performance.now(), bad = 0.
2. loop(now): requestAnimationFrame(loop) FIRST (a booth must never freeze: the next frame is always asked for first). raw = now - then; then = now. If EH.hold, stop. In a try: frame(min(.05, raw / 1000), raw); bad = max(0, bad - .01). On an error: console.error(it); bad raised by 1; if bad > 5: bad = 0 and attract().
3. globalThis.EH (also a module constant), for automated checks: { hold: false; getter S; getter title: S.scr if the phase is 'title' and not S.demo, else null; getter end: S.scr if the phase is 'end', else null; gfx, lines, G, snd, hud, decks, board, Bot, frame, play, attract, rehearse, finish, over, picture; getter chores: how many are left, -1 before the list is built }.
4. requestAnimationFrame(loop).
5. If 'serviceWorker' is in navigator and location.protocol starts with 'http': navigator.serviceWorker.register('sw.js'), its rejection ignored.
