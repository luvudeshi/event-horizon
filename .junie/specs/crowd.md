# Spec: src/crowd.js

Written by Claude Code from the first version of the game. Junie writes the module from this page.

The crowd's view: the script of `crowd.html`. The rose from above, like the floor of a cathedral. The player always stands at the foot of it, so a stranger across the hall can read it at once: beads for the light they see, gold for where the shot goes.
It must give the same drawing calls, in the same order with the same numbers, and the same state from message to message, as the first version. Everything below is exact.

# Part 1: set-up and messages

## Imports
Renderer (`./render.js`); Lines, projectFast (`./lines.js`); Sparks (`./particles.js`); Glass (`./glass.js`); write, measure (`./font.js`); Hud (`./hud.js`); Board, named (`./board.js`); COL, objects (`./scene.js`); drawBolts, drawRide, drawWay, sculpture, clearBolts (`./light.js`); Game, Bot (`./game.js`); camera, aimDir, stepBolt, focalFor, mul, nrm, add, cross, dot, clamp, len, sub, SPEED (`./physics.js`). Nothing from cards.js: this module has its own small helpers.

## Module start, in this order
- `$` = document.querySelector. chan = new BroadcastChannel('event-horizon') if BroadcastChannel exists, else null. hud = new Hud($('#ov')). board = new Board(). num(n) = Math.round(n).toLocaleString('en-US').
- In a try: gfx = new Renderer($('#gl')), lines = new Lines(gfx.gl), G = new Glass(gfx.gl). On an error e: the text of #fail = 'This screen needs a browser with WebGL 2. ' + e.message, and throw e again.
- #gl 'webglcontextrestored' → lines.init(gfx.gl), then G.init(gfx.gl).

Constants: PANE = [[1, .05, .05], [.05, .2, 1], [.02, .8, .36], [.42, .12, .95]]; AMBER [1, .56, .12]; COBALT [.05, .2, 1]; GILT '#ffd38a'; MOON '#c9d4f4'; FOOT -.905; LEN [15, 28, 45]; ORDER = first, second, third, fourth, fifth, sixth, seventh, eighth, ninth, tenth.
Helpers: to(a, b, rate, dt) = a + (b - a)·(1 - exp(-rate·dt)). s01(a, b, x) = smoothstep of x from a to b, limited to 0..1.

State: still = matchMedia('(prefers-reduced-motion: reduce)'); M = null (last message); at = -1e9 (when it came); trails = new Map(); flying = []; paths = []; pops = []; T = 0; endT = 0; shown = 0; view = null; asked = 0; was = ''; said = ''; since = 0; sparks = new Sparks(1200).

wipe(): trails.clear(), flying = [], pops = [], paths = [], sparks.clear(), clearBolts(lines), shown = 0.

## take(m): a message
1. Nothing for no message or m.k 'hello'. For m.k 'paths': paths = m.paths if it is an array, else []; endT = 0; return. Nothing more unless m.k is 'state' and m.players has at least one entry.
2. If M exists and (m.t < M.t - .5 or m.mode differs from M.mode): wipe() (the next visitor).
3. M = m; at = performance.now(). If m.phase is not 'end', paths = [].
4. If m.phase is not 'play': if flying is not empty, trails.clear() and flying = []; return.
5. follow(m). Then, only if there is no m.cine, for every o of m.objs multiply o.r in place by 1.5 for type 'boss', else 1.9.

## follow(m): the shots of a message as things light.js can draw
For each p of m.pops: sparks.burst(p.at, COL[p.kind] || COL.drifter, 90, 5); sparks.shell(p.at, [1, .85, .6], 24); if p.pts, push { ...p, t: 0 } on pops. If pops has more than 3, keep the last 3.
live = the set of bolt ids of this message. For each b of m.bolts: add its id; t = trails.get(b.id); if there is none, or len(t.p - b.p) > 7, store a new t = { owner: b.owner, heavy: b.heavy, path: [b.p], p: b.p, t: 0, bent: 90 }. Then (new or old) t.t += 1/30; t.p = b.p; if the distance from the last point of t.path to b.p is over .35, push b.p, and when the path is then longer than 90 remove its first point.
Delete the trails whose id is not live. flying = the values of trails, as an array.

chan 'message' → take(e.data). ask(): asked = performance.now(); chan posts { k: 'hello' }. Call ask() once now.

## rehearse(dt): with nobody at the game, a bot plays here
demo = null at first. When demo is null, or its game is over, or g.act > 1, or g.phase is 'pick': demo = { g: new Game({ seed: (Math.random()·2^31) | 0 }), bot: new Bot(0, (Math.random()·1e6) | 0, .8) } (Math.random is called in this order: first for the game, then for the bot); g.nextAct(); g.card = 0; trails.clear().
p = g.players[0]; p.focus = 0; bot.step(g, dt); g.step(dt); hits = g.drain() events of type 'hit'. follow({ pops: hits as { at, kind, pts: 0 }, bolts: g.bolts }).
Returns { mode 'solo', bend: g.rules.bend, objs: objects(g, -1) with every r multiplied by 1.9 in place, players: [{ E: g.posOf(0), ang: g.angAt(0, g.t), lift, mx, my, aspect of p }], t: g.t }.

## ray(p, bend)
c = camera(p.ang, p.lift, p.mx, p.my, p.aspect); b = { p: copy of c.E, v: aimDir(c, p.mx, p.my)·SPEED }; out = [copy of b.p]. For n = 1 .. 419: r = stepBolt(b, bend); stop when r < 1, or r > 17 while b.p·b.v > 0; when n is a multiple of 7 push a copy of b.p. Return out.

## over(ang, lift, R, rise, asp): a camera over the floor
E = (cos ang·cos lift·R, sin lift·R, sin ang·cos lift·R); f = nrm(-E); s = nrm(cross(f, [0,1,0])); u = cross(s, f); focal = focalFor(asp); F = nrm(f + u·(-rise/focal)); S = nrm(cross(F, [0,1,0])). Returns { E, F, S, U: cross(S, F), R, aspect: asp, focal }.

# Part 2: words and windows

If hud has no `say`, give it X(x) = innerWidth/2 + x·innerHeight/2, Y(y) = innerHeight/2 - y·innerHeight/2, a getter u = innerHeight/2 (configurable), and say(t, x, y, h, o) = write(hud.x, t, hud.X(x), hud.Y(y), h·hud.u, o).

say(t, x, y, h, o = {}): nothing when t is '' or null/undefined, or when o.alpha < .01 (a missing alpha does write). Otherwise hud.say(String(t), x, y, h, { align: 'center', ...o }).

eye(x, y, s, open): c = hud.x; save; translate(hud.X(x), hud.Y(y)); scale(s·hud.u, s·hud.u); h = open ? .75 : .07; beginPath; moveTo(-1.2, 0); quadraticCurveTo(0, -1.7h, 1.2, 0); quadraticCurveTo(0, 1.7h, -1.2, 0); closePath; fillStyle open ? '#ff3b24' : '#2a1410'; fill; lineWidth .16; strokeStyle open ? '#f0c27a' : '#7a5a38'; stroke; when open: fillStyle '#120205', beginPath, arc(0, 0, .38, 0, 7), fill; restore.

row(top, live): today's windows. all = top mapped to { name: named(e.name, me), score, at: i + 1, me } with me = live and M.saved exists and e.id is M.saved.id (a boolean). s = when live, M.phase is 'end' and M.mode is not 'duel': round(M.players[0].score); else 0. If s > 0 and not M.saved: n = how many of all have score >= s; if n < 10: insert { name: 'You', score: s, me: true } at n, cut to at most 10, renumber every at. five = the first five; mine = the first with me; if mine exists and is not in five, push it (a sixth). Set five.mine = mine (a property on the array) and return five.

stand(row, asp): n = row.length; six = n > 5 ? .16 : 0; w = min(n > 5 ? .15 : .172, asp·(n > 5 ? .086 : .1)); gap = 2.42·w. Returns { w, z: w/.172, x: i → (i - (n - 1 + six)/2 + (i > 4 ? six : 0))·gap }.

windows(row, k, asp): with w, z, x of stand and a counter h = 0; for each e, i: G.window(x(i), FOOT, w, (.465 - .013·i)·z, e.me ? AMBER : PANE[h % 4] (then h += 1; only for those not me), { light: k·(e.me ? 1.05 + .07·sin(1.6·T) : row.mine ? .3 : .42), warm: e.me ? .9 : .12, style: 4, seed: 11 + i }).

names(row, k, asp): for each e, i: ink = e.me ? { color '#1a0d05', back 0, bevel false, shade 0 } : { color '#fbf1dd', bevel false, shade .06 }. say(e.name, x(i), FOOT + .15z, min(.066z, .27z / measure(e.name, 1)), { alpha k, nib .21, ...ink }); say(num(e.score), x(i), FOOT + .012 + .038z, .047z, { alpha k, extra .1, ...ink }).

legend(x, y, S, k): c = hud.x, u = hud.u, h = .046·S, w = .16·S.
save; globalAlpha *= k; shadowColor '#000'; shadowBlur u·.02; fillStyle '#f1efff'; for i = 0..4: beginPath, arc(hud.X(x + w·i/4), hud.Y(y + .5h), u·.0085·S, 0, 7), fill; lineWidth u·.011·S; strokeStyle '#ffce78'; beginPath; moveTo(hud.X(x), hud.Y(y - .11·S + .5h)); lineTo(hud.X(x + w), hud.Y(y - .11·S + .5h)); stroke; restore.
Then say('What they see', x + w + .05·S, y, h, { align 'left', alpha k }); say('Where the shot goes', x + w + .05·S, y - .11·S, h, { align 'left', alpha k, color GILT }).

tell(mode, D, duel), the sentence for people who listen: idle → 'Event Horizon. Light lies to you here. Come and play.'; end → duel ? (M.winner < 0 ? 'A draw' : `Player ${M.winner + 1} wins`) : `Final score ${num(M.players[0].score)}`; any other mode → duel ? `${5 - D.players[1].hp} to ${5 - D.players[0].hp}` : D.name.

# Part 3: frame(dt), exported

Order matters, since some steps read what earlier ones changed.
1. T += dt; endT += dt. asp = innerWidth/innerHeight. live = M exists and performance.now() - at < 4000. mode = (not live or M.phase is 'title') 'idle'; else M.phase 'end' → 'end'; else M.cine → 'ride'; else 'play'. wide = asp > 1.15.
2. If mode is not was: if mode is 'idle' or was is 'idle', wipe() and demo = null; in every case since = 0, was = mode. Then since += dt.
3. If mode is 'end', paths is empty and performance.now() - asked > 2000: ask().
4. D = idle ? rehearse(dt) : M. duel = (D.mode is 'duel'). p0 = D.players[0].
5. sparks.step(dt·(ride ? .3 : 1)). Every pop: t += dt. If there are pops, keep those with t < 1.5.
6. shown = p0.score is undefined ? 0 : |p0.score - shown| < 2 ? p0.score : to(shown, p0.score, 9, dt).
7. top = live and M.board not empty ? M.board : board.top() (call it once a frame).
8. want, the view wished for:
   - end: { ang: p0.ang + .4 + .03·T, lift .82, R 22, rise .38 }
   - otherwise: ang = p0.ang + (idle ? 1.75 : duel and wide ? -π/2 : 0); lift = idle ? .85 : 1.02; R = idle ? 29 : (D.boss and not duel) ? 25 : 23.5; rise = idle ? .5 : duel ? -.05 : D.boss ? .1 : .19
9. If there is no view yet, or mode is 'ride': view = want. Otherwise d = (want.ang - view.ang) % 2π; d -= round(d/2π)·2π; k = 1 - exp(-3·dt); view = a new object with ang + d·k and lift, R, rise each moved by k of the way to want.
10. cam: ride → a copy of M.cine.cam with aspect = asp and focal = M.cine.cam.focal·focalFor(asp)/focalFor(M.cine.cam.aspect || asp). Otherwise over(view.ang, view.lift, round(view.R·4)/4, view.rise, asp).
11. v = { x 0, y 0, w 1, h 1, cam, objs }: end → []; ride → D.objs; else D.objs without type 'player'. When idle: for each o, a = apart(cam, o, asp, top.length > 0); keep o itself when a > .98, else a copy with r·a; then drop those with r <= .06.
12. lines.begin(T); v.lines = lines.view(cam, asp).
    - end: sculpture(lines, paths, endT, cam)
    - ride: drawRide(lines, M.cine)
    - else: dim = idle ? .8 : 1; for each player p, i: drawWay(lines, ray(p, D.bend), i, false, dim), then drawWay(lines, ray(p, 1), i, true, dim). Then drawBolts(lines, flying, -1, cam). Then for each player seat(p, i, cam).
    sparks.draw(lines); lines.end().
13. best = row(top, live); k = s01(.2, 1.1, since); low = idle, or end without a duel. G.begin(T); v.glass = G.view(cam, asp); if low, windows(best, k, asp); if mode is 'play', sides(D, asp, wide, duel, k); G.end().
14. W = live ? M.world : {} (this holds also in idle while the title is showing); calm = play or idle.
    gfx.draw([v], 40 + T, FX, WORLD):
    - FX = { shock 0, rays .1 }, then, when live, mode is not 'end' and still.matches is false, over it { shock: M.fx.shock || 0, at: ride ? M.fx.at : [.5, .5 + view.rise/2], rush: M.fx.rush || 0, flash: (M.fx.flash || 0)·.5 }, then dim 1.
    - WORLD = { heat .34, jet 0, wave 9, palette 0, nova 0 }, over it W, over it { hush 0, planet null, near 0, lit: ride ? .7 : idle ? .85 : calm ? .62 : .5, quiet: calm ? 1 : .45, vault: calm ? .8 : 1 }.
15. hud.begin(); hud.view(v, () => text(mode, D, cam, asp, wide, duel, top, best, k)).
16. line = tell(mode, D, duel); if it differs from said: said = line and the text of #said = line.

apart(cam, o, asp, any): how much room a target leaves the invitation, 0..1. z = min(.18, .125·asp); y = -.2 + (any ? 0 : -.16); r = o.r·(type 'comet' ? 3.4 : 1.1)/max(2, len(o.p - cam.E))·cam.focal. If projectFast(cam, o.p…, q) is false, 1. Otherwise s01(0, .16, max(|q[0]| - 6.2z, q[1] - y - 1.62z, y - 1.5z - q[1]) - r).

seat(p, i, cam): a spearhead where a player stands. c = camera(p.ang, p.lift, p.mx, p.my, p.aspect); d = aimDir(c, p.mx, p.my); e = p.E + 1.2·d. If p.E or e cannot be projected (projectFast into q and q2), nothing. x, y = q2 - q; l = hypot(x, y) || 1; a = x/l; b = y/l; s = .085; C = i ? [.12, .4, 2.6] : [2.2, 1.05, .2].
lines.push(q[0], q[1], q[0], q[1], .055, .055, 0, 0, [0, 0, 0], 0, .8, .8, 0, 1). Then for [t, z, w] of [.75, .75, .3], [-.75, .75, .3], [0, 1.25, .3]: X = a·cos t - b·sin t; Y = a·sin t + b·cos t; lines.push(q[0] - .3·X·s, q[1] - .3·Y·s, q[0] + X·s·z, q[1] + Y·s·z, s·w, s·w, 0, 0, C, .5, 1, 1, 0, 2).

sides(D, asp, wide, duel, k), the only two gauges:
- duel: for i 0, 1: G.window((i ? 1 : -1)·(asp - .16), wide ? -.62 : -.5, wide ? .085 : .06, wide ? .95 : .7, i ? COBALT : AMBER, { fill: D.players[i].hp/5, light: .75k, warm .3, style 0, seed: 3 + 5i })
- otherwise, only when wide: G.window(asp - .16, -.62, .06, .9, AMBER, { fill: clamp(D.left/(LEN[D.act] || 45), 0, 1), light: k·(D.left < 10 ? .9 : .5), warm .2, style 0, seed 8 })

# Part 4: text(mode, D, cam, asp, wide, duel, top, best, k)

edge = asp - .09; S = wide ? 1 : clamp(asp/.95, .5, 1). glow below always means glow: hud.u·.02.

**ride**: n = round(M.cine.deg). If n >= 10: say(n, -edge, -.74, .21·S, { align 'left', extra .1, color '#fff0d2', nib .22, glow }); say('degrees of bend', -edge, -.88, .056·S, { align 'left', color GILT }). Return in any case.

**idle**: z = min(.18, .125·asp); any = top is not empty; y = any ? 0 : -.16. say('Event Horizon', 0, -.2 + y, z, { alpha k, color GILT, nib .22, glow }); say('Light lies to you here. Come and play.', 0, -.2 + y - .92z, .33z, { alpha k }); names(best, k, asp); legend(-edge, .9, S, k). Return.

**end**, n = M.players:
- duel: say(M.winner < 0 ? 'A draw' : `Player ${M.winner + 1} wins`, 0, -.5, .15·S, { alpha k, color: M.winner is 1 ? MOON : GILT, nib .22, glow }); say(`${5 - n[1].hp} to ${5 - n[0].hp}`, 0, -.68, .085·S, { alpha k, extra .1 }); say('Every shot of the fight, still in the air', 0, -.85, .046·S, { alpha k }). Return.
- solo: mine = best.mine; z = min(.17, .13·asp). say(num(n[0].score), 0, -.225, z, { alpha k, extra .06, nib .23, color '#fff0d2', glow }). Then say(LINE, 0, -.38, .05·S, { alpha k, color GILT }), LINE = when mine: M.saved ? `${mine.name} ${mine.name is 'You' ? 'are' : 'is'} ${ORDER[mine.at - 1]} today` : `Number ${mine.at} today`; when not mine: top not empty ? 'Today' : 'Every shot, still in the air'. names(best, k, asp). Return.

**play**, in this order:
1. The points of each hit. set = []. For each p of pops: a = p.pts and hud.at(p.at); skip when falsy. x = clamp((a[0] - hud.X(0))/hud.u, -asp + .3, asp - .3); y0 = (hud.Y(0) - a[1])/hud.u + .08 + .07·p.t; w = .058·(number of characters of num(p.pts)). "Taken" means: some b in set has |b[0] - x| < (b[2] + w)/2 and |b[1] - y| < .115. y = y0; up to three times, while taken, y += .06. If still taken, skip this one (continue). set.push([x, y, w]); say(num(p.pts), x, y, .06, { alpha: (1 - s01(.9, 1.5, p.t))·s01(0, .12, p.t), color '#ffe3ad' }).
2. For each player p, i: a = hud.at(p.E), skip when null. x = (a[0] - hud.X(0))/hud.u; y = (hud.Y(0) - a[1])/hud.u; side = duel and asp > 1.55; stack = duel and wide and not side. say(duel ? `Player ${i + 1}` : 'The player', stack ? clamp(x, -asp + .4, asp - .4) : x + (side ? sign(x)·.11 : .13), stack ? y + .1 : y - .03, .046, { align: stack ? 'center' : (side and x < 0) ? 'right' : 'left', alpha k, color: i ? MOON : GILT }).
3. In a duel, [a, b] = D.players: say(`${5 - b.hp} to ${5 - a.hp}`, 0, .73, .15·S, { alpha k, extra .1 }); say('First to five hits', 0, .59, .046·S, { alpha k, color GILT }); if wide: for each player p, i: say(p.hp, (i ? 1 : -1)·(asp - .16), .4, .07, { alpha k, color: i ? MOON : GILT }), and then for e = -1, 1: say('Lives', e·(asp - .16), -.72, .046, { alpha k }). legend(-edge, wide ? -.855 : -.8, S, k). Return.
4. One player, p = D.players[0], z = wide ? .13 : .1·S: say(num(shown), -edge, .74, z, { align 'left', alpha k, extra .1, nib .22 }). Below it say(STATE, -edge, .74 - z·(wide ? .85 : 1.1), .048·S, { align 'left', alpha k, color GILT }); STATE = D.quasar > 0 ? 'Quasar. Double score' : p.combo > 1 ? `${p.combo} hits in a row` : any of D.objs has type 'perk' ? 'Choosing a power' : D.name.
5. secs = ceil(max(0, D.left)). wide: say(secs, asp - .16, .36, .08, { alpha k, extra .1, color: secs < 10 ? GILT : undefined }) (passing color undefined keeps the default colour), then say('Time', asp - .16, -.75, .046, { alpha k }). Not wide: say(secs, edge, .74, z, { align 'right', alpha k, extra .1 }).
6. If D.boss: for i = 0 .. D.boss.max - 1: eye((i - (D.boss.max - 1)/2)·.1·S, wide ? -.95 : .52, .034·S, i < D.boss.hp).
7. If wide and asp > 1.5: x = asp - .34; if top is not empty say('Today', x, .82, .056, { align 'right', alpha k, color GILT }); for the first five e, i of top: say(named(e.name), x - .42, .7 - .105·i, .048, { align 'left', alpha .95k }), then say(num(e.score), x, .7 - .105·i, .048, { align 'right', alpha .95k, extra .1 }).
8. legend(-edge, -.74, S, k).

# Part 5: running

It may share one graphics chip with the game, so it draws every second frame and at a lower resolution. gfx.top and gfx.scale are both set to .55. last = performance.now(), sum = 0, odd = false.
loop(now): raw = now - last; last = now; sum += raw; if CR.hold: request the next frame and return (nothing else). gfx.pace(raw); odd flips; when it is now true: frame(min(.05, sum/1000)) inside a try (an error goes to console.error), then sum = 0. Request the next frame.
'keydown' on the window: 'f' or 'F' leaves full screen when there is a fullscreenElement, else document.documentElement.requestFullscreen?.().
globalThis.CR = { frame, take, gfx, lines, G, hud, hold: false } (a const CR in the module too), then requestAnimationFrame(loop).


# Part 6: the second version (lit cathedral, rosary, bell, second form, the two holes)

Written by Claude Code. Only src/crowd.js changes. A message WITHOUT the new fields must give exactly the drawing calls it gives today, in the same order with the same numbers; so everything here is skipped when its field is missing.

## New fields a 'state' message may carry
- `lit` 0..1: how much of the cathedral burns. `fall`: null, or seconds since the seraph died; the holes meet at 4.6.
- `rings`: [{ id, left 0..6, pts: six points, on?: six booleans (bead whole) }]. `bell`: null, or { p, left 1..3 }. `boss.form` 0 | 1.
- in `world`: `choir`, `blaze`, `twin` (null or { p, m, a }), `big`, `waves`. They already reach the renderer through W.

## State and messages
- const MERGE = 4.6, beside the other constants. New state: `wake` = [] (path of the second hole), `news` = null ({ text, sub, t }), `rest` = null. wipe() also resets these three.
- take(m): just before `M = m`: if M exists and m.phase is 'play', changes(M, m). The scale of objects becomes: boss: m.boss?.form ? 1.25 : 1.5; 'bell' 1.5; all others 1.9.
- changes(a, b), a = the message before. A piece of news replaces the last: news = { text, sub, t: 0 }.
  1. For each q of b.rings (if any): old = the ring of a.rings with the same id; if old.left > 0 and q.left <= 0: news 'Full rosary' / 'All six beads, one after the other', and sparks.shell(p, [1, .8, .35], 16) for each p of q.pts.
  2. The bell was struck when both messages have a bell and b.bell.left < a.bell.left, or when a.bell.left is 1, b.bell is null (not undefined). Then left = b.bell ? b.bell.left : 0, p = b.bell?.p || a.bell.p; if p, sparks.shell(p, [1, .75, .3], left ? 40 : 90); news left ? 'The bell rings' / 'Its wave shatters what is near' : 'The bell breaks' / 'Three hits'.
  3. Both have a boss, a.boss.form is falsy and b.boss.form truthy: news 'It burns' / 'The bare eye comes for the player'.
  4. If b.fall is a finite number: news = null.
- falling(D) = Number.isFinite(D.fall).
- rehearse(dt) also returns rings: g.rings?.map(q => ({ id, left, pts: q.pts(g.t) })) and lit: g.lit (both undefined with an old game).

## Drawing helpers
- chain(q, objs, a), the gilt chain of a rosary: nothing if there are fewer than 3 points or a < .02. P = q.pts; closed = [...P, P[0]]. lines.path(closed, [0, 0, 0], { width 9, alpha .55a, halo 0 }); lines.path(closed, [1, .62, .2], { width 2.4, alpha .8a, halo .5 }). For each p, i: whole = q.on ? q.on[i] : some object of type 'bead' in objs that is not dying (not f > 0) is nearer than 1 to p; lines.dot(p, whole ? [2.4, 1.5, .5] : [.35, .2, .08], whole ? 8 : 5, a).
- spiral(p), the way of the second hole: if p and the last point of wake is not nearer than .12, push a copy; keep the last 220. Nothing below 3 points. back = the points of wake farther than 1.5 from p (all if no p); if more than 2: lines.path(back, [1.6, .95, .35], { width 3, alpha .8, fade -1 }).
- dusk(x, y, w, h, a), soft darkness behind words, so that they can be read before lit glass: nothing if a < .01. In screen units, on hud.x: a radial gradient of radius 1 from rgba(4,2,3,a) by rgba(4,2,3,.72a) at .55 to rgba(4,2,3,0), drawn as fillRect(-1, -1, 2, 2) after translate(hud.X(x), hud.Y(y)) and scale(w·hud.u, h·hud.u), inside save and restore.

## frame
- After the pops have aged: if news: news.t += dt, and past 2.2 s news = null.
- After D: fall = mode is 'play', not a duel, and falling(D). When not fall: wake = [] and rest = null.
- Step 8: during fall, want = { ang: p0.ang, lift 1.12, R 24, rise .2 }.
- Step 12: during fall, instead of the aiming lines, shots and seats: only spiral(D.world.twin.p), if there is a twin and still.matches is false. Otherwise as today, but first, before the drawWay lines, chain(q, D.objs, dim·(q.left > 0 ? 1 : .5)) for every q of D.rings.
- Step 14, between making WORLD and gfx.draw: idle with a finite D.lit: WORLD.choir = D.lit. During fall: quiet .15, lit .85, vault 1. With still.matches: WORLD.waves = [] if there are waves; and if there is a twin, WORLD.twin = a copy whose p stays where it was first seen in this fall (rest ||= p): the holes do not circle for people who asked for less motion.
- sides, one player: during a fall no window at all. Otherwise when wide: first, only if D.lit is finite, a window on the left for the cathedral: G.window(-asp + .16, -.46, .06, .74, PANE[[1, 3, 0][D.act] ?? 1], { fill: clamp(D.lit, 0, 1), light: k·(.45 + .5·clamp(D.lit, 0, 1)), warm .2, style 0, seed 21 }); then the time window as today.
- tell(): during a fall D.fall < MERGE ? 'The seraph is gone. Two black holes are falling together.' : 'The two black holes are one.'

## text, play
- First of all in 'play', before the points: when wide, not a duel and lights = max(D.lit or 0, D.world.choir or 0) > 0: q = .8·k·min(1, 2·lights); dusk(-edge + .3, .76, .8, .34, q); if asp > 1.5 and top is not empty, dusk(asp - .5, .55, .62, .55, q); and when not falling: dusk(-edge + .36, -.72, .85, .32, q), dusk(-asp + .16, .37, .3, .16, q), dusk(asp - .16, .4, .3, .18, q), dusk(asp - .16, -.72, .3, .16, q).
- The name at a seat is left out during a fall, and while there is news without a boss (the news stands there).
- STATE: during a fall 'The seraph is gone', before everything else. After the quasar and before the row of hits: if a ring has left between 1 and 5: `Rosary, ${6 - left} of 6`.
- One player, after the score and STATE:
  - During a fall: gone = D.fall >= MERGE; a = gone ? s01(MERGE + .5, MERGE + 1.1, D.fall) : s01(.8, 1.5, D.fall)·(1 - s01(MERGE - .5, MERGE - .1, D.fall)). dusk(0, -.77, 1.15·S, .3·S, .8a). say(gone ? 'Now they are one' : 'Two black holes', 0, -.72, .15·S, { alpha a, color GILT, nib .22, glow }); say(gone ? 'Every window felt it' : 'Falling round each other, faster and faster', 0, -.86, .052·S, { alpha a }). Then today's list (step 7), and return: no time, no eyes, no legend.
  - If news: a = s01(0, .2, news.t)·(1 - s01(1.7, 2.2, news.t)); y = not wide ? -.5 : D.boss ? .75 : -.77; dusk(0, y - .04·S, .95·S, .26·S, .8·a·k); say(news.text, 0, y, .13·S, { alpha a·k, color GILT, nib .22, glow }); say(news.sub, 0, y - .1·S, .046·S, { alpha a·k }).
  - When wide and D.lit is finite, just before the seconds: say(`${round(100·clamp(D.lit, 0, 1))}%`, -asp + .16, .36, .06, { alpha k, extra .06 }); say('Windows lit', -asp + .09, -.57, .046, { align 'left', alpha k }).
  - Step 7 (today's list) becomes a small function used in both places; the order of calls stays.
