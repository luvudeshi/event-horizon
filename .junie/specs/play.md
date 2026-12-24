# Spec: src/play.js

Written by Claude Code from the first version of the game. Junie writes the module from this page.

The fight's own display. `playGlass` draws the two side windows into the picture itself, so they shine and bloom with it; `playWords` writes everything flat afterwards. Both read the rules and the visitor's state S and change neither; what eases is kept here, beside each S.
Imports: `aimDir, clamp, len, sub` from './physics.js'; `projectFast` from './lines.js'; `INK, BONE, GILT, LEAD, LEAST` from './hud.js'; `write, measure` from './font.js'; `PERKS` from './scene.js' (a table kind -> [name, line]).
Exports: `playGlass`, `playWords`. Must import cleanly in Node (no document, no matchMedia at import).
Canvas, hud and glass calls must come in exactly the order given, with exactly these arguments. "Stroke" and "fill" with no path mean the present path; style is always set before lineWidth.

## 1. Constants and small helpers
RUBY [1,.03,.05], AMBER [1,.56,.12], FIRE [1,.62,.2], RELOAD .28, QUASAR 7 (seconds), SILL -.62 (foot of the side windows), TALL .8 (their height), HALF .05 (half their width), GOLD '#ffd38a'.
- mix(a, b, k) = a + (b − a)·k. s01(a, b, t): t' = clamp((t − a)/(b − a), 0, 1), t'²(3 − 2t') (also used with a > b). num(n) = Math.round(n).toLocaleString('en-US'). hash(n): x = sin(n·127.1 + 11.7)·43758.5453, x − floor(x). to(a, b, rate, dt) = a + (b − a)·(1 − e^(−rate·dt)).
- `less` = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)'), asked once at import; "still" below means less?.matches read at the moment of use.
- edge(a) = a − min(.125, .045 + a·.046): where a side window's middle stands in a view of half width a.
- q0: one module-level scratch pair for projectFast. `store`: a WeakMap S -> array of eased states, one per seat i.

Inputs: S has g (the Game), phase, mode ('solo' or 'duel'), t (seconds), home, focus, bump, shown, pops. v is the view: cam, asp, objs, tr, call, and x, y, w, h for hud.view. i is the seat, 0 or 1.
objs items: p, r, f, type. S.pops items: i, at (a point), t, pts, chain, bend.

## 2. clear(cam, objs, x): how much a side window gives way
k = 1. For every o of objs (or none): skip if o.f > 0 or projectFast(cam, o.p[0], o.p[1], o.p[2], q0) is false. w = o.r / max(2, len(o.p − cam.E)) · cam.focal · (1.9 for type 'boss', else 1.25). dx = |q0[0] − x| − w − HALF. dy = max(SILL − .15 − q0[1], q0[1] − .42, 0) − w. k = min(k, s01(−.02, .1, max(dx, dy))). Return k.

## 3. ease(S, v, i): the eased state, moved on by the time S itself has moved since last asked
Find or make store[S] and in it e for seat i. secs = ceil(max(0, g.left)). p = g.players[i].
A new e: t = S.t, l 1, r 1, heat = g.heat, lock 0, focusing 0, blown 9, was 0, mend 1, eyes [], hp = every player's hp, out = one empty array per player, secs = secs, beat 9, time 1, fold 0, off = new WeakMap().
dt = clamp(S.t − e.t, 0, .1); e.t = S.t; if dt is 0 return e at once (so a new e is returned untouched). a = v.cam.aspect, or v.asp when that is null or undefined. Then in this order:
1. e.l = to(e.l, clear(v.cam, v.objs, −edge(a)), 9, dt). e.r = to(e.r, clear(v.cam, v.objs, edge(a)), 9, dt).
2. e.heat = to(e.heat, g.heat, 9, dt). e.focusing = to(e.focusing, p.focusing ? 1 : 0, 18, dt). e.blown += dt. e.beat += dt.
3. If g.quasar > 0 and e.was is falsy: e.blown = 0. If g.quasar is falsy and e.was is truthy: e.mend = 0, e.heat = 0. e.was = g.quasar. e.mend = min(1, e.mend + dt·1.2).
4. If secs differs from e.secs: e.secs = secs, e.beat = 0.
5. e.time = to(e.time, clamp(g.left / (6 if g.phase === 'pick', else g.rules.len), 0, 1), 12, dt).
6. For every player j with its q: for n from q.hp while n < e.hp[j]: e.out[j][n] = S.t (when that candle went out). Then e.hp[j] = q.hp.
7. If g.boss: e.fold = to(e.fold, 1 if g.boss.shield > .5 else 0, 9, dt); for n 0..g.boss.max−1: open = n < g.boss.hp; e.eyes[n] = to(e.eyes[n] ?? 0, open ? 1 : 0, open ? 6 − n·.45 : 10, dt).

## 4. playGlass(G, S, v, i = 0)
g = S.g; home = S.home, 1 if null or undefined. Return (before ease) unless S.phase is 'play' and S.mode is 'solo'.
e = ease(S, v, i). x = edge(v.cam.aspect ?? v.asp)·(1 − .0125·(S.focus || 0)). pop = S.bump || 0. T = S.t.
last = g.left < 5 and g.card <= 0 and not g.over. beat = 0 unless last; when last .5 if still, else e^(−e.beat·3.2). brim = s01(.8, 1, e.heat).
**Left window.** If g.quasar > 0:
- boom = e^(−e.blown·3). G.window(−x, SILL, HALF, TALL, FIRE, { fill: g.quasar/QUASAR, light: home·(.92 + (0 if still, else 1.6·boom))·mix(.3, 1, e.l), warm: .5, style: 5, seed: 3 }).
- If e.blown < 1.3 and not still, 34 shards, n 0..33: a = hash(n), b = hash(n + 50), c = hash(n + 90), k = e.blown. sx = −x + (a − .5)·HALF·1.6, sy = SILL + b·TALL. vx = (a − .42)·1.5 + .25, vy = (b − .3)·1.1 + c·.5. X = sx + vx·k, Y = sy + vy·k − 1.15·k². r = .012 + .02·c. t = a·6 + k·(c − .5)·14. C = cos(t)·r, D = sin(t)·r. m = .3 + .7·|cos(k·(4 + 7·b))|.
  G.pane({ q: [[X − C, Y − D], [X + D·m·.7, Y − C·m·.7], [X + C, Y + D], [X − D·m·.7, Y + C·m·.7]], n, len: r }, (x, y) => [x, y], [1.5,.1,.06] if n % 4 is not 0 else [1.6,.95,.4], home·(1 − s01(.7, 1.3, k)), { flat: true, solid: .8 }).
Otherwise: G.window(−x, SILL, HALF, TALL, RUBY, { fill: e.heat·.985 + .015, light: home·(.55 + .5·pop + brim·(.12 + (0 if still, else .16·sin(T·11))))·mix(.2, 1, e.l)·e.mend, warm: .3 + .9·pop + .45·brim, style: 0, seed: 3 }).
**Right window**, always: G.window(x, SILL, HALF, TALL, AMBER, { fill: e.time, light: home·(.4 + 1.1·beat + (.12 if last, else 0))·mix(.5 if last, else .2, 1, e.r), warm: .2 + 1.2·beat, style: 0, seed: 8 }).

## 5. Room for words
- MANY = 4. PLACES: for m of 0, -.6, .6, -1.1, 1.1 (outer) and n of 0, .6, -.6, 1.2, -1.2, 1.8, -1.8 (inner), every [m, n] except [0, 0]; then sorted (stable) ascending by hypot(m·1.6, n). Places where a score may stand beside its hit, in its own widths and heights.
- Two module-level lists of boxes [x, y, width, height] (middle and full size, screen units): `boxes`, everything already written this frame, and `pops`, only scores and v.call.
- free(x, y, w, h, all = boxes): true when for every box b: |b[0] − x| > (b[2] + w)/2 or |b[1] − y| > (b[3] + h)/2.

## 6. playWords(hud, S, v, i = 0)
home = S.home ?? 1. hud.view(v, () => { hud.x.globalAlpha *= home; then everything below }).
Inside: g, p = g.players[i], a = hud.a, u = hud.u, solo = (S.mode === 'solo'), live = (S.phase === 'play'), e = ease(S, v, i), z = clamp(a/.9, .6, 1), x = edge(a), c = hud.x. Empty both lists. If v.call (a box): push it to both.
1. If live: push to boxes [0, .8, .7·z, .4]; then if solo [−x, SILL + TALL + .1, .22, .2] and [x, same]; else [−a if i is 1, else a; 0; .16; 2].
2. If live: marks (section 7).
3. at = hud.dir(aimDir(g.cam(i), p.mx, p.my)), always.
4. If live: push to boxes [(at[0] − hud.X(0))/u, (hud.Y(0) − at[1])/u, .2, .2]; then for every o of v.objs (or none) with not (o.f > 0), type not 'boss', and projectFast(v.cam, its p, q0) true: w = 1.6·o.r / max(2, len(o.p − v.cam.E))·v.cam.focal, push [q0[0], q0[1], w, w].
5. Scores where they were won (also when not live). "Mine" = q.i === i or not solo.
   said = the pops q of S.pops that are mine and whose state f = e.off.get(q) is not `gone`. If said.length > MANY: q = the one with the fewest pts (the first of equals); if it has a state, gone = true; else e.off.set(q, { gone: true, k: 0 }).
   Then for every q of S.pops that is mine:
   1. f = e.off.get(q); born = no f. If f is gone and f.k < .02 skip this q.
   2. Skip if len(q.at − v.cam.E) < 3, or projectFast(v.cam, q.at, q0) is false, or |q0[0]| > a·1.15, or |q0[1]| > 1.15. (Skipped before anything is stored, so it is still "born" next time.)
   3. If born: f = { x: 0, y: 0, tx: 0, ty: 0, k: 1, gone: false, tail }, stored in e.off. tail: '' if q.chain > 1, or if some other pop o of S.pops (o is not q) has a state with a non-empty tail and the same Math.round(bend); else `${round(bend)}° round the hole` if bend >= 90; else `${round(bend)}° bend` if bend >= 20; else ''.
   4. k = q.t/1.15. al = s01(0, .1, q.t)·min(1, (1 − k)·2.2). h = (.046 if pts < 180, .053 if < 400, .06 if < 900, else .07)·z. s = num(q.pts). h2 = .031·z. W = max(measure(s, h·u), tail ? measure(tail, max(LEAST, h2·u)) : 0)/u + .04. H = h·1.8 + (tail ? h2·2.3 : 0) + .015. side = a − x + HALF + .03 if live and solo, else .03.
   5. roof(X) = .53 − H/2 if live and any of: (solo and |X| < .36·z + W/2); (p.perks.length and X > a − .5 − W/2); (not solo and |X − (−a if i is 1, else a)| < .16 + W/2). Otherwise .8.
      put(dx, dy): X = clamp(q0[0] + dx, −a + W/2 + side, a − W/2 − side); Y = clamp(q0[1] + .14 + .09·k + dy, −.9, roof(X)); returns [X, Y]. q0 holds this pop's place all through.
   6. ok([X, Y], more = 0) = free(X, Y, W + more, H + more, pops) and (not born, or free(X, Y, W, H)): `more` counts only against pops, and only a new one minds `boxes`.
      If f is not gone and not ok(put(f.tx, f.ty)): find the first [m, n] of PLACES with ok(put(m·W, n·H), .05). If found, f.tx = m·W, f.ty = n·H. Else if born: f.k = 0, f.gone = true. Else if not free(...put(f.tx, f.ty), W, H, pops): f.gone = true.
   7. dt = clamp(S.t − f.t, 0, .1), and 0 when that is not a number (f.t is undefined the first time). f.t = S.t. If f.gone: f.k = to(f.k, 0, 22, dt); else push [...put(f.tx, f.ty), W, H] to pops. If f.k < .02 go to the next q.
   8. f.x = f.tx if born, else to(f.x, f.tx, 24, dt); f.y the same with ty. [X, Y] = put(f.x, f.y). seen = al·f.k·clamp(1.15 − 1.6·hypot((f.x − f.tx)/W, (f.y − f.ty)/H), 0, 1).
   9. hud.say(s, X, Y + (tail ? h2·1.1 − h·.55 : −h·.6), h, { align: 'center', alpha: seen, color: '#ffeec8', bevel: false, back: .8 }). If tail: hud.say(tail, X, Y − h2·1.25 − h·.55, h2, { align: 'center', alpha: seen, color: GOLD, back: .75 }).
6. If not live, stop here (e.seen is not touched).
7. If not g.over: e.lock = clamp(e.lock + (1 if v.tr?.lock, else −1)·max(0, S.t − (e.seen ?? S.t))·14, 0, 1); then hud.cross(at, { lock: s01(0, 1, e.lock), cool: clamp((p.cool || 0)/RELOAD, 0, 1), rgb: i ? INK.two : INK.you, focus: p.focus, focusing: e.focusing, charge: p.charge, showFocus: solo, seat: solo ? -1 : i }).
8. e.seen = S.t (also when g.over).
9. Solo: section 8. Duel: section 9.

## 7. marks
room = solo ? [a − x + HALF + .06, .5, a − x + HALF + .06, .2] : [i ? .12 : .07, .28, i ? .07 : .12, .34]. find(p) = hud.at(p) || hud.toward(p).
mark(q, r, rgb, name, sub, opts), a local helper round hud.mark: X = (q[0] − hud.X(0))/u, Y = (hud.Y(0) − q[1])/u. If v.call, and (not solo or g.boss), and not free(X, Y − r/400 − .07, solo ? .3 : .4, .08, [v.call]): name = '' and sub = ''. hud.mark(q, r, rgb, name, sub, opts) (the arguments exactly as they were given: where there are fewer, pass no more). Then with r' = r/400: push to boxes [X, Y, r'·2, r'·2.6], and, if name is not empty, [X, Y − r' − .07, .34, .15].
- Duel: only mark(find(g.posOf(1 − i)), 46, i ? INK.you : INK.two, `Player ${2 - i}`, '', { frame: true, room }), and that is all.
- Solo, first: for every q of g.things with q.perk and not q.flash: mark(find(g.at(q)), 62, INK.gold, PERKS[q.perk][0], PERKS[q.perk][1], { room }). (For a perk missing from PERKS: its own name q.perk in place of both, so the options come one place earlier.)
- Stop unless g.boss and g.boss.hp > 0. k = g.boss.charge.
- If k > .45: s = s01(.45, 1, k); r = (150 − 62·s)·mix(1, .62, e.fold); c.save(); globalAlpha *= s01(.45, .52, k); mark(find(g.bossAt()), r, INK.boss, 'Charging', '', { room }); c.restore().
- The boss's bolts: me = g.posOf(0); every b of g.bolts with owner 'boss', with d = len(b.p − me), sorted by d ascending. set = []. For each: q = find(b.p); if some o in set lies nearer to q than .16·u (strictly, in canvas units), skip it. Push a copy of q to set. mark(q, 26 + 44·clamp(1 − d/13, 0, 1), INK.white, 'Shoot it down' if set now holds just this one, else '', '', { room }).

## 8. solos: the score, the powers, words round the windows, the boss's eyes
q = g.quasar > 0. still as above. pop = 0 if still, else S.bump || 0.
X(s, h, at), a label kept inside the edges: w = measure(s, max(LEAST, h·u))/u/2; clamp(at, −a + w + .022, a − w − .022).
grow(y, k, f): if k < 1.004: f(1). Else c.save(); c.translate(hud.X(0), hud.Y(y)); c.scale(k, k); c.translate(−hud.X(0), −hud.Y(y)); f(k); c.restore().
1. If q, a breath of shadow under the words: hud.stamp('shade', hud.X(0), hud.Y(.77 if p.combo > 1, else .85), .34·z·u, [-1, -.5, 1, .5], draw), draw(c): c.scale(1, .5); g = c.createRadialGradient(0, 0, 0, 0, 0, 1); for i 0..8: g.addColorStop(i/8, `rgba(8,4,10,${.45 * (1 - s01(0, 1, i / 8))})`); fillStyle g; fillRect(-1, -1, 2, 2).
2. grow(.86, 1 + pop·.12, swell => hud.say(num(S.shown), 0, .8, .084·z, { align: 'center', even: true, swell, extra: .1, color: '#ffe0a0' if q else BONE, back: .85 if q else .55 })).
3. If p.combo > 1: grow(.7, 1 + pop·.16, swell => hud.say(`Times ${+p.mult.toFixed(1)}`, 0, .67, .05·z, { align: 'center', swell, color: GOLD })); then hud.say(`${p.combo} in a row`, 0, .592, .032·z, { align: 'center' }).
4. For every power k = p.perks[j]: y = .87 − j·.092; r = max(13, .036·u); hud.sign(k, hud.X(a) − .035·u − r, hud.Y(y), r); hud.say(PERKS[k]?.[0] || k, a − .062 − 2·r/u, y − .024, .031·z, { align: 'right', color: GOLD }).
5. l = mix(.5, 1, e.l), r = mix(.5, 1, e.r), low = SILL − .105, end = g.left < 5 and g.card <= 0.
6. If q: hud.say(Math.ceil(g.quasar), X('7', .07, −x), SILL + TALL + .055, .07, { align: 'center', alpha: l, color: '#fff0c4' }) (the first argument is a number); hud.say('Quasar', X('Quasar', .038, −x), low, .038, { align: 'center', color: GOLD }); hud.say('Double score', X('Double score', .031, −x), low − .075, .031, { align: 'center' }).
   Else hud.say('Heat', X('Heat', .038, −x), low, .038, { align: 'center', alpha: .95·l }).
7. hud.say('Time', X('Time', .038, x), low, .038, { align: 'center', alpha: .95·r }).
8. The seconds: n = ceil(max(0, g.left)). h = .056·(end ? 1 + .17·(6 − max(1, n)) : 1). beat = 1 + .22·e^(−e.beat·5) if end and not still, else 1. tx = X(String(n), h·beat, x), ty = SILL + TALL + .055. c.save(); c.translate(hud.X(tx), hud.Y(ty)); c.scale(beat, beat); write(c, n, 0, 0, max(LEAST, h·u), { align: 'center', extra: .1, even: true, swell: beat, alpha: 1 if end else r, color: '#ffcf7a' if end or (g.boss and g.left < 10), else BONE }); c.restore().
9. If g.boss, for j 0..g.boss.max−1: hud.eye(hud.X((j − (g.boss.max − 1)/2)·.085), hud.Y(−.83), .0275·u, (e.eyes[j] || 0)·mix(1, .5, e.fold), s01(2.1, 1.2, g.card) if g.card > 0, else 1).

## 9. duel: a shaft of stone between the views, the clock in its head, a ledge on either side with five candles
Everything is drawn whole in each view; the view's edge cuts it in half and the halves meet.
X = hud.X(−a if i is 1, else a). dir = 1 if i is 1, else −1. w = .026·u. z = clamp(a/.8, .5, 1) (its own z). tall = max(38, .155·u·mix(.8, 1, z)). gap = tall·.5. foot = hud.Y(−.845). wide = gap·5 + tall·.3. rgb = INK.two if i is 1, else INK.you. y0 = hud.v.y, H = hud.v.h/w.
1. hud.stamp('shaft', X, y0, w, [-1, 0, 1, H], (c, px) => shaft(c, H, px)) with H taken from the current values.
2. hud.stamp('ledge' + i, X, foot, w, box, draw) with box = [0, −.3, wide/w + 1.4, 2.2] for i = 1 and [−wide/w − 1.4, −.3, 0, 2.2] for i = 0. draw(c): c.scale(dir, 1); L = wide/w + .8; G = c.createLinearGradient(0, -.2, 0, 1.6), stops 0 '#a08c6c', .16 '#6a5c48', 1 '#17120f'; fillStyle G; strokeStyle 'rgba(3,2,6,.9)'; lineWidth .16; beginPath; moveTo(.6, -.12); lineTo(L, -.12); lineTo(L, .28); quadraticCurveTo(L·.5, .5, 1, 1.9); lineTo(.6, 1.9); closePath; stroke(); fill(); fillStyle 'rgba(255,222,160,.55)'; fillRect(1, -.14, L − 1, .07).
3. Candles, nearest the stone first, n 0..4 for p = g.players[i]: since = S.t − (e.out[i][n] ?? −9); hud.candle(X + dir·(w·1.35 + gap·(n + .5)), foot − w·.1, tall, n < p.hp, rgb, 0 if still else S.t, n + i·7, 9 if still else since).
4. h = .036·mix(.85, 1, z); at = (−a if i is 1, else a) + dir·(w·1.35 + gap·2.5)/u; hud.say(`Player ${i + 1}`, at, -.945, h, { align: 'center', color: `rgb(${rgb})` }).
5. The clock: n = ceil(max(0, g.left)); end = n <= 10 and g.card <= 0; R = max(34, .098·u·mix(.8, 1, z)); y = y0 + R·1.32 + .02·u; beat = e^(−e.beat·4) if end and not still, else 0.
   hud.stamp('clock', X, y, R, [-1.3, -1.42, 1.3, 1.6], clockFace).
   If end: beginPath; arc(X, y, R·.8, 0, 7); fillStyle `rgba(255,120,30,${.16 + .34 * beat})`; fill().
   beginPath; arc(X, y, R·.86, −π/2, −π/2 + 2π·clamp(g.left/g.rules.len, 0, 1)); strokeStyle '#ffcf7a' if end else GILT; lineWidth R·.07; stroke().
   s = R·(.5 + .1·beat); write(c, n, X, y + s·.74, s, { align: 'center', swell: 1 + .2·beat, color: '#ffd890' if end else BONE, extra: .08, even: true }).

### shaft(c, H, px): cut stone. Units are half its width
1. g = createLinearGradient(-1, 0, 1, 0) with stops t : k = 0 : .02, .06 : .3, .16 : .1, .22 : .05, .3 : .26, .46 : .5, .6 : .3, .76 : .06, .82 : .05, .9 : .22, .97 : .08, 1 : .02; each stop's colour is `rgb(R,G,B)` with R = k·235, G = k·210, B = k·180 cut to whole numbers (| 0).
2. fillStyle '#050308', fillRect(-1, 0, 2, H); fillStyle g, fillRect(-1, 0, 2, H).
3. n = round(H/7) blocks. For i 0..n−1, y = H·i/n: fillStyle `rgba(${tint},${.04 + .09 * hash(i + 9)})` with tint '255,225,180' if hash(i) > .5 else '0,0,0', fillRect(-1, y, 2, H/n); fillStyle 'rgba(0,0,0,.6)', fillRect(-1, y, 2, max(1.2/px, .07)); fillStyle 'rgba(255,230,190,.16)', fillRect(-1, y + .08, 2, .05).
4. Grain: for i = 0, 1, 2 … while i < H·5: fillStyle `rgba(${tint},.12)` with tint '255,235,200' if hash(i·3) > .6 else '0,0,0'; fillRect(hash(i)·2 − 1, hash(i + 700)·H, .05 + .14·hash(i + 5), .05 + .1·hash(i + 6)).

### clockFace(c): a round of black glass in a stone rose
lineJoin 'round'; g = createLinearGradient(-1, -1, 1, 1), stops 0 '#b29a76', .5 '#5d5040', 1 '#241d18'; beginPath; moveTo(0, -1.38); quadraticCurveTo(.22, -1.08, .62, -.98); arc(0, 0, 1.14, -.99, π + .99); quadraticCurveTo(-.22, -1.08, 0, -1.38); closePath; strokeStyle 'rgba(3,2,6,.92)'; lineWidth .12; stroke(); fillStyle g; fill().
beginPath; arc(0, 0, .96, 0, 7); fillStyle '#07050b'; fill(); strokeStyle 'rgba(0,0,0,.8)'; lineWidth .06; stroke(); beginPath; arc(0, 0, .86, 0, 7); strokeStyle 'rgba(233,189,116,.2)'; lineWidth .05; stroke().
