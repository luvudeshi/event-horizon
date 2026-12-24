# Spec: src/end.js

Written by Claude Code from the first version of the game. Junie writes the module from this page.

The end screen: the same front as the opening, now holding what was flown (the paths of the shots as a sculpture of light) and what it was worth (the windows of today's best).
The new module must give the same numbers and the same drawing calls, in the same order, as the first version. Constants, limits, defaults and order below are exact. Field and method names are used by `main.js` and the dev pages: keep them all.

# Part 1: imports, constants, choose()

## Imports
- `mul, add, nrm, cross, clamp` from `./physics.js`; `projectFast, Lines` from `./lines.js`; `measure` from `./font.js`; `lozenge` from `./title.js`; `named` from `./board.js`.
- from `./cards.js`: `mix, s01, soft, hash, look, sun, calm, seat, warmth, tell, wide, touch, PANE, TONE, $` (leave out what you do not need).

Shared helpers: `add(a, b, k = 1)` = a + k·b. `mix(a, b, k)` = a + (b - a)·k, k NOT limited. `s01(a, b, t)` = smoothstep of t from a to b, limited to 0..1; `soft(a, b, t)` the quintic version, same argument order (from, to, value). `wide(text, h)` = width of the text at x-height h. `calm()` reduced motion, `touch()` telephone. `$` = querySelector or null.

## Exports
`function choose(paths, cam, y0 = .47, max = 7)` and `class End`.

## Constants and small helpers (private)
- num(n) = Math.round(n).toLocaleString('en-US')
- R0 = 20.4; OUT = .8; CLEAN = the global regular expression matching every character that is not A-Z or 0-9
- GOLD [1.75, 1.05, .4]; RED [2.7, .03, .03]; BLUE [.34, .62, 2.5]
- FAINT = { hit [1, .6, .24], miss [.16, .34, 1.1], boss [1, .1, .09] }
- SIDES = [.7, 1.4, 2.4, 3.1, -2.4, -1.5, -.7]
- CANDLE = [1, .8, .5]
- wrap(a) = atan2(sin a, cos a)
- nearest(pts): index of the point with the smallest x² + y² + z²; start with index 0 and smallest 1e9, only a strictly smaller value replaces.
- poster(asp, az, t, k, dip), the camera: ang = az + .1·sin(.11·t); lift = .33 + .015·sin(.17·t); E = (cos ang·cos lift, sin lift, sin ang·cos lift)·R0; f0 = nrm(-E); u0 = cross(nrm(cross(f0, [0,1,0])), f0); returns look(E, E + f0 + u0·(-dip·k), asp, 1.55·clamp(asp/1.35, .62, 1)·exp(2.85·(1 - k))).

## choose(paths, cam, y0, max)
Which shots stand out: those that sweep widely round the hole in one clean curve, spread evenly about it.
hole = 2.5 / cam.R · cam.focal. For each path f with index i: skip it when f.owner is 'boss' or f.pts.length < 4. Start turn, worst, d0, ok, lost, long, px, py, sx, sy at 0, last = null, on = false.

For every point p of (f.fine if present, else f.pts):
1. projectFast(cam, p[0], p[1], p[2], q). If it returns false: if on, worst += .5; then on = false; next point.
2. If not on (first point, or first after a gap): if ok is 0, then sx = q[0], sy = q[1]. Then on = true, ok += 1, px = q[0], py = q[1], last = null; next point.
3. dx = q[0] - px, dy = q[1] - py, l = hypot(dx, dy).
4. If q[1] > 1.05 or |q[0]| > cam.aspect: lost += 1. If hypot(q[0], q[1] - y0) < hole: lost += 1.5. (Both may happen.)
5. If l > .5: worst += .7.
6. If l < .012: next point (px, py stay, ok is not counted).
7. px = q[0], py = q[1], ok += 1, long += l, h = atan2(dy, dx).
8. If last is not null: d = wrap(h - last); turn += d; if d·d0 < 0 and |d| > .02 then worst += 2.2·|d|; then if |d| > .05, d0 = d; then if |d| > .2 and |d| > 8·l, worst += 1.5·|d|.
9. last = h.
(d0 is not reset by a gap.)

If ok > 4, collect { i, own: f.owner, score, a: atan2(py - y0, px), s: atan2(sy - y0, sx) } with
score = min(|turn|, 3.6) + .5·min(long, 2) - 2·worst - 2.2·lost/ok - 3·clamp(y0 - .42 - min(py, sy), 0, .5) + (f.hit ? .4 : 0).

Sort by score, highest first (stable sort). Then out = []; for gap in .42, .2, 0, and inside it for every collected c in order: stop this inner pass when out.length >= max; skip c when it is already in out, or when gap < .3 and out.length >= 4, or when c.score < .3; add it when for every o in out |wrap(o.a - c.a)| + .5·|wrap(o.s - c.s)| > gap.

Returns { hero: a Map from path index i to its place j in out, best: out[0].i or -1, sum: the sum of the scores in out }.

# Part 2: End, state and words for the page

## constructor(S, board)
S = { g: the game, mode, art: the kept paths }. g = S.g, p = g.players[0]. Set in this order: S, board, t 0, out -1, done null, hot [0, 0], duel = (S.mode is 'duel'), score = p.score, flare 0, ini '', saved null, shot false,
rank = duel ? 0 : board.rank(p.score); wantsInitials = not duel and p.score > 0 and rank <= 10;
paths = for each q, i of S.art (or []): all = g.paths?.[i]; if all exists, all.owner is q.owner and all.pts.length > q.pts.length, a copy of q with an added `fine: all.pts`, else q itself; then keep only those with pts.length > 3.
held = [].
base: if there are no paths, g.angAt?.(0, g.t) or 0. Otherwise x and z = sums of pts[0][0] and pts[0][2] over the paths whose owner is 0; base = atan2(z, x), or 0 when both sums are 0.
Then call tops(), facts(), dom().

## tops(): today's windows
top = board.top() mapped to { name, score, at: i + 1, me: something was saved and e.id is saved.id }. If wantsInitials: insert { name: null, score: this.score, me: true } at place rank - 1, cut the list to at most 10, and renumber every `at` as i + 1.
count = top.length. five = the first five; mine = the entry with me (if any). Fill five with null up to length 5. If not duel and score > 0 and mine is not in five, append mine, or when there is none { name: 'You', score: this.score, at: 0, me: true }. row = five (a new array each time). tenth = top[9]?.score or 0.

## facts()
n(k, one, many = one + 's') = `k one` when k is 1, else `k many`.
- Duel: head = 'A draw' when g.winner < 0, else `Player ${g.winner + 1} wins`; stats = []; done.
- Solo: b = g.boss; hits = min(p.hits, p.shots). stats = four pairs:
  - 'Shots that hit' → `${hits} of ${p.shots}`, or 'none fired' when shots is 0
  - 'Best run' → n(p.best, 'hit')
  - 'Sharpest bend' → n(round(p.bent), 'degree')
  - 'The seraph' → 'never met' when there is no boss; 'destroyed' when b.hp <= 0; 'unhurt' when b.hp is b.max; else n(b.hp, 'eye') + ' left'

## line (a getter)
1. duel: 'First to five hits'
2. score <= 0: count ? 'The light got away. Try again.' : 'Nobody is up here yet. Try again.'
3. wantsInitials and not shot:
   - fewer than 3 letters in ini: `Number ${rank} today. ` followed by: when not touch() 'Type your initials.'; on touch, '' if ini has letters, else 'Tap your window to sign it.' The whole string is trimmed.
   - otherwise touch() ? 'Press Done to keep it.' : 'Press Enter to keep it.'
4. rank <= 10: `Number ${rank} today`
5. `${num(max(1, tenth - score + 1))} more for the ten best today`

## dom()
this.box = $('#ini'); f = $('#who') is only a local variable, not a field; this.el = [$('#again'), $('#pic')]. If box: value = '', oninput → this.set(box.value), disabled = not wantsInitials. If f: onsubmit → preventDefault, save(). If el[0]: onclick → leave(). (Nothing is attached to #pic here.) Then list(). Then, if #stats exists, replace its children with, for every stat, a dt (first word) and a dd (second), using textContent; all of them are handed to ONE replaceChildren call. Last
tell(first, second): duel → head, and for each player `Player ${number}: ${hits}` with the bare number and no word after it, joined with '. ' (example: `Player 1: 5. Player 2: 4`); solo → `Your score is ${num(score)}` and this.line.

## list()
`#board ol`, if present: ONE replaceChildren call with one li per non-null row entry, text `${named(e.name, e.me) || 'You'} ${num(e.score)}`.

## set(v)
Nothing unless wantsInitials. was = ini.length; ini = String(v) in capitals, CLEAN characters removed, first 3. If it grew, tick = 1. Always blink = 0. If box exists and its value differs from ini, set it.

## type(key) → true when the key was used
false unless wantsInitials and out < 0. 'Enter': save(), true. 'Backspace': set(ini without its last letter), true. One letter or digit (any case): if ini has fewer than 3, set(ini + key); true either way. Else false.

## save()
If not wantsInitials, return saved. saved = board.add(ini || 'YOU', score); wantsInitials = false; flare = 1; tops(); list(); if box: blur(), disabled = true; tell(`Saved as ${named(saved.name, true)}`, this.line); return saved.

## leave()
Nothing if out >= 0. save(); out = 0.

## step(dt)
t += dt; blink = (blink || 0) + dt; flare *= exp(-2.2·dt); tick = (tick || 0)·exp(-9·dt); for i 0, 1: hot[i] += ((warmth(el[i]) ? 1 : 0) - hot[i])·(1 - exp(-11·dt)). If out >= 0 and not done: out = min(1, out + dt/(calm() ? .4 : OUT)); at 1, done = 'again'.

# Part 3: End, layout, camera and the sculpture

## plan(asp)
Return the kept this.pl when its asp is this asp and its `of` is this.row (same array). Otherwise work out (`?:` nesting matters):
- tall = asp < 1.5; squat = tall and asp > 1; thin = asp < .72
- row = when thin and this.row.length > 5: the first four and this.row[5]; else this.row
- n = duel ? 2 : row.length; six = n > 5 ? .16 : 0
- room = tall ? 1.92·asp : min(six ? 2 : 2.1, 1.18·asp)
- w = min( duel ? (tall ? .13 : .2) : squat ? .132 : .172 , room / ((n - 1 + six)·2.42 + 2.84) )
- gap = w·2.42·(duel ? 1.25 : 1); h = w·2.72
- foot = tall ? (thin ? -.4 : squat ? -.57 : -.52) : -.905
- x0 = -(n - 1 + six)·gap/2; xs = n numbers, xs[i] = x0 + gap·(i + (i > 4 ? six : 0)); top = foot + h
- big = min( duel ? .16 : .185 , (tall ? 1.55 : 1.9)·asp / wide(duel ? head : num(max(score, 1)), 1) , squat ? .125 : tall ? .15 : 1 )
- lineY = top + (tall ? .06 : .035); lineH = min(.04, asp·1.8 / wide(this.line, 1)); scoreY = lineY + (duel ? .19 : .155) + (tall ? .02 : 0)
- doors, two { x, y, w, h }:
  - thin: (-.46·asp, -.86, .062, .175) and (.46·asp, -.86, .054, .152)
  - else tall: (asp - .53, -.86, .066, .19) and (asp - .17, -.86, .054, .155)
  - else: (asp - .54, -.81, .078, .225) and (asp - .165, -.81, .062, .18)
- hide = scoreY + 1.5·big; hole = clamp(hide + .3, .452, .7)
Keep in this.pl and return { asp, of: this.row, row, tall, nameY: thin ? 1.04 : .86, w, gap, h, xs, foot, big, lineY, lineH, scoreY, doors, hole, dip: hole / (1.55·clamp(asp/1.35, .62, 1)), hide, stats: thin ? [-.285, -.505, .053] : tall ? [-asp + .05, -.7, .058] : [-asp + .07, -.68, .058] }.

## frame(asp): from which side the sculpture is seen, one side weighed a frame while the picture is still black
P = plan(asp). If this.asp is not asp: this.asp = asp; todo = this.rk exists ? [this.side] : this.az !== undefined ? [this.az] : a copy of SIDES; then rk = null, held = [], kept = [].
While todo is not empty: take the first, o; r = choose(paths, poster(asp, base + o, 0, 1, P.dip), P.hole, 6); if there is no rk yet or r.sum > rk.sum: rk = r, side = o. Then, if t < .15 and not calm(), leave the loop (so one side per call); otherwise go on.

## view(asp)
frame(asp) first. P = plan(asp). k = this.k = calm() ? 1 : soft(.05, 1.7, t). out = max(0, this.out). cam = this.cam = poster(asp, base + side, t, k, P.dip). hole = sun(cam). this.hx = (hole[0]·2 - 1)·asp; this.hy = hole[1]·2 - 1; this.rh = 2.72/R0·cam.focal.
Returns { cam, T: 200 + t, objs: [], world: { heat: .3, lit: s01(0, .5, t)·.5, vault: s01(.4, 1.6, t), quiet: .45 }, fx: { dim: s01(0, calm() ? .5 : .12, t)·(calm() ? 1 - out : 1), cut: calm() ? 0 : out, at: hole, rays: .14·k } }.

## veil(x, y)
h = this.pl.hide. s01(h - .02, h + .3, y) · s01(.94, 1.16, hypot(x - hx, y - hy)/rh) · (1 - s01(.8·asp, .99·asp, |x|)) · (1 - .97·s01(.62, 1, y)).

## lines(L)
L is a `Lines`: L.data (Float32Array, 16 numbers a stroke), L.n strokes used, L.push(ax, ay, bx, by, w0, w1, s0, s1, c, halo, a0, a1, dash, kind).
hero = rk.hero; n = paths.length; grown = t > .9 + .4 + 1.6 + 1.2 (add them in this order); this.turn = ((this.turn || 0) + 1) % 3.
While this method runs, L.push is replaced by an own property that calls the original `Lines.prototype.push` on L with the same arguments except a0·veil(ax, ay) and a1·veil(bx, by); it is deleted again in a `finally`.
The faint crowd is kept as finished strokes in three parts once grown, and one part is redrawn each frame. For q = 0, 1, 2:
- old = grown and kept[q]. If old exists and q is not this.turn: enlarge L.data by doubling while its length < (L.n + old.n)·16 (copying what it holds), copy the old strokes to position L.n·16, L.n += old.n, next q.
- from = L.n. For i = q, q + 3, … < n: skip heroes; when n > 110 also skip i unless floor(i·110/n) differs from floor((i - 1)·110/n); otherwise stroke(L, i, false).
- if grown: m = L.n - from; kept[q] = { d: Float32Array, n } (made empty the first time; when d is shorter than m·16 replace it by a new one of m·20); copy the m strokes into d; set n = m.
Then for every hero index in the Map's order: stroke(L, i, true).

## stroke(L, i, H)
f = paths[i], n = paths.length, top = (i is rk.best and not duel).
j = H ? rk.hero.get(i)·.15 : .4 + i·min(.022, 1.6/n). since = (t - .9 - j)·.9. k = clamp(since, 0, 1); return if k <= 0. two = owner is 1; boss = owner is 'boss'.
Colour: top → RED; else H → two ? BLUE : GOLD; else boss → FAINT.boss; else duel → two ? FAINT.miss : FAINT.hit; else f.hit ? FAINT.hit : FAINT.miss.

A hero (H): pts = f.fine or f.pts; e = pts.length; a = max(2, ceil(e·k)); from = L.n; grown = s01(.75, 1.7, since). L.path(a < e ? the first a points : pts, colour, { width: top ? 3 : 2.3, step: .06, halo: .9 }); taper(L, from, grown); if grown < 1: L.dot(pts[a - 1], colour·2, 5, 1 - s01(.9, 1.3, since)). Done.

A faint one: options o = { width: .75, alpha: .15·min(1, sqrt(45/n)), step: .14, halo: .2, fade: k < 1 ? 0 : 1 }.
h = held[i]; when missing: pts = f.pts, e = its length, a = max(1, ceil(e·k)), m = min(nearest(pts), a - 2) (nearest over ALL points of pts); h = [ m > 0 ? the points 0..m inclusive, reversed : null, the points from max(0, m) up to but not including a ]; keep it in held[i] only when k >= 1.
If h[0]: L.path(h[0], colour, o with fade: 1). Then L.path(h[1], colour, o).

## taper(L, from, grown)
A bright path has no ends: it swells out of the dark and sinks back into it. It changes the strokes from `from` to L.n in place. d = L.data, S = 16, H = .44, n = L.n - from; return if n < 1. For a stroke at number offset q: 0,1 = start x, y; 2,3 = end x, y; 4,5 = widths; 12,13 = lights.
- E = this.env: reuse when its length >= 2n + 2, else a new Float32Array(3n + 3). It must be a Float32Array (its rounding is part of the result).
- long(q) = hypot(end - start). seen(q) = s01(.9, 1.2, hypot(d[q] - hx, d[q+1] - hy)/rh) (called with q + 2 it looks at the end). apart(q) = |d[q] - d[q - 16 + 2]| + |d[q+1] - d[q - 16 + 3]| > .004: this stroke does not begin where the last one ended. ease(v) = v limited to 0..1, then v²(3 - 2v).
- all = sum of long over the strokes. F = clamp(.46·all, .12, .95).
- First pass, e = 0, h = 1, run = 0; E[0] = 0; E[n + 1] = 1. For i = 0 .. n-1, q = (from + i)·16: if i > 0 and apart(q): h = 0 and E[n + 1 + i] = 0; when it is not apart, leave E[n + 1 + i] ALONE: it holds the h the previous stroke wrote there (as its E[n + 2 + (i - 1)]), and the second pass needs it. run += long(q). e = min(run/F, mix(1, (all - run)/F, grown), 1). h = min(h + long(q)/H, 1, seen(q + 2)). E[i + 1] = e; E[n + 2 + i] = h.
- Second pass, h = 1, for i = n-1 down to 0, q as above: h = min(h, E[n + 2 + i]); B = ease(E[i + 1])·ease(h). Then h = min(h + long(q)/H, 1, seen(q)). A = ease(E[i])·ease(min(h, E[n + 1 + i])) (h itself is not lowered by this min). Then if i > 0 and apart(q), h = 0. Finally d[q+12] *= A; d[q+13] *= B; d[q+4] *= .35 + .65·A; d[q+5] *= .35 + .65·B.

# Part 4: End, glass and words

## glass(G)
t; P = plan(this.asp); g = S.g; hue = [PANE.ruby, PANE.cobalt, PANE.emerald, PANE.violet].
Duel, for each player i: k = soft(1.6 + .2i, 2.7 + .2i, t); won = g.winner is i, or g.winner < 0. G.window(P.xs[i], P.foot, P.w, P.h, i ? PANE.cobalt : PANE.amber, { light: k·(won ? 1.05 + .08·sin(1.2·t) : .3), warm: won ? .8 : .1, style: 4, seed: 11 + i }).
Solo, a counter h = 0, for each entry e (may be null) of P.row: k = soft(1.5 + .12i, 2.5 + .12i, t); me = e?.me; colour = PANE.amber when me, otherwise hue[h % 4] and then h += 1 (h counts only those that are not me, nulls included); ask = me and wantsInitials ? .12·sin(3·t) : 0. G.window(P.xs[i], P.foot, P.w, P.h - i·P.w·.07, colour, { light: k·( no entry: .075; me: 1.05 + ask + 1.5·flare + .06·sin(1.3·t); other: .3 + .02·sin(.7·t + 2i) ), warm: me ? .9 + 2·flare : .1, style: 4, seed: 11 + i }).
Then, unless this.shot, the doors, for d, i: k = s01(2.1 + .15i, 2.8 + .15i, t); h = hot[i]. G.window(d.x, d.y, d.w·(1 + .04h), d.h·(1 + .04h), i ? PANE.violet : CANDLE, { light: k·((i ? .5 : .85) + .05·sin(1.1·t + i) + .7h), warm: .2 + h, style: i ? 2 : 3, seed: 4 + i }).

## words(hud)
P = plan(this.asp); u = hud.u; off = 1 - s01(0, .45, this.out); k = s01(1, 1.6, t)·off; z = P.w.
First seat both controls: for i 0, 1: seat(el[i], P.doors[i].x, P.doors[i].y - .11, .135, P.doors[i].h + .13).
ink(me, extra) = text options: me → { align 'center', color '#1a0d05', back 0, bevel false, shade 0 }, else { align 'center', color '#fbf1dd', bevel false, shade .06 }, with extra added over them.

Duel:
- hud.say(head, 0, P.scoreY, P.big, { align 'center', alpha k, extra .06, nib .235, glow u·.02, color: g.winner is 1 ? '#dfe7ff' : '#fff0d2' })
- for each player p, i: q = s01(2.2 + .2i, 2.8 + .2i, t)·off; won = (i is 0 and g.winner is not 1). x = P.xs[i]:
  - say(String(p.hits), x, P.foot + .86z, .45z, ink(won, { alpha q, nib .23 }))
  - say(p.hits is 1 ? 'hit' : 'hits', x, P.foot + .4z, .25z, ink(won, { alpha q }))
  - say(`Player ${i + 1}`, x, P.foot + P.h + .035, .042, { align 'center', alpha q, color: i ? TONE.cobalt : TONE.gold })

Solo:
- say(num(score·soft(1, 2.4, t)), 0, P.scoreY, P.big, { align 'center', alpha k, extra .06, nib .235, glow u·.02, color '#fff0d2' })
- say(this.line, 0, P.lineY, min(P.lineH, this.asp·1.8 / wide(this.line, 1)), { align 'center', alpha s01(1.7, 2.3, t)·off, color '#ffd38a' })
- for each entry e, i of P.row, skipping null: q = s01(2 + .12i, 2.5 + .12i, t)·off; x = P.xs[i]; me = e.me; h = P.h - .07·i·z.
  - if e.at is not 0 and .16·z·u >= 9: say(String(e.at), x, P.foot + h - .565z, .16z, ink(me, { alpha q, nib .22 }))
  - the name: if me and wantsInitials and not shot: this.write(hud, x, P, q). Else s = named(e.name || ini, me) || 'You'; say(s, x, P.foot + P.nameY·z, min(.37z, 1.5z / wide(s, 1)), ink(me, { alpha q, nib .21 }))
  - say(num(e.score), x, P.foot + .3z, min(.27z, 1.55z / wide(num(e.score), 1)), ink(me, { alpha q, extra .1 }))
- the facts, [sx, sy, gap] = P.stats; for [a, b], i of stats: q = .85·s01(2.4 + .12i, 3 + .12i, t)·off; y = sy - i·gap; say(a, sx, y, .024, { alpha q, color '#c9b795' }); say(b, sx + .315, y, .024, { alpha q }).

Both: if box exists: seat(box, X, P.foot + .7z, .85z, .75z), X = P.xs[max(0, index in P.row of the first entry with me)] or 0 (P.row is never empty; when P.row were empty, 0).
Then, if this.shot: say('Event Horizon', this.asp - .07, -.9, .046, { align 'right', color '#ffd38a' }). Otherwise for each door d, i:
q = s01(2.3 + .15i, 2.9 + .15i, t)·off; h = hot[i]; s = i ? 'Save picture' : 'Next player'; size = min(i ? .029 : .034, P.tall ? .82·this.asp / wide(s, 1) : 1); y = d.y - .105.
say(s, d.x, y, size, { align 'center', alpha: q·(i ? .9 : 1), color: h > .5 ? '#ffffff' : i ? '#e3d2ff' : '#fff0d2' }). If h > .02, for e = -1 then 1: lozenge(hud, d.x + e·(wide(s, size)/2 + .022), y + .5·size, .008, q·h, '#ffc766').

## write(hud, x, P, q): three places in the player's own pane
z = P.w; u = hud.u; h = max(.37z, 9/u); y = P.foot + P.nameY·z; c = hud.x; s = named(ini, true); W(text) = measure(text, h·u)/u, or 0 for ''; cell = .42z; whole = W(s); left = x - (whole + (3 - s.length)·cell)/2; pop = 1 + .35·(this.tick) (tick may be undefined before the first step; that gives NaN and is harmless).
Letters, i = 0 .. s.length - 1: w = W(s[i]); m = pop for the last letter, else 1. hud.say(s[i], left + W(s.slice(0, i + 1)) - w/2, y, h·m, { color '#1a0d05', back 0, bevel false, shade 0, alpha q, nib .21, align 'center', swell m }).
Empty places, i = s.length .. 2: now = (i is s.length); w = .17·z·u; r = (now ? .1 : .05)·z·u; X = hud.X(left + whole + (i - s.length + .5)·cell + (s ? .05z : 0)); Y = hud.Y(y). Calls: save; globalAlpha *= q·(now ? (blink % 1 < .6 ? 1 : .2) : .55); fillStyle '#1a0d05'; beginPath; moveTo(X - w, Y); lineTo(X - w + r, Y - r); lineTo(X + w, Y - r); lineTo(X + w - r, Y); closePath; fill; restore.

## capture(gl, ov)
Makes a canvas of gl's size, draws gl at 0, 0, then ov at 0, 0 stretched to that size, and returns a Promise of its PNG blob (toBlob, 'image/png').
