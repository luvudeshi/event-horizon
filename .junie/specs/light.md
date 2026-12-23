# Spec: src/light.js

Written by Claude Code from the first version of the game. Junie writes the module from this page.

Moving light: molten gold thread. Shots, the aiming trace, the ways seen from above, the bullet ride and the closing sculpture. Every line goes through one pipeline:
points in curved space → the screen, broken where the image hops round the hole → evenly spaced and eased → inked in short gaussian strokes through `Lines.push`.
Imports `projectFast` from `./lines.js` and `nrm, cross, dot, mul, sub, clamp` from `./physics.js`. Exports exactly `drawBolts, clearBolts, drawTrace, drawWay, drawRide, sculpture`.
Every push must come out equal to the first version (1e-9) and in the same order. "Return" and "skip" are meant literally.

`L` is a Lines: it has `cam` (E, F, S, U, R, focal), `aspect`, `T` (time) and `push(ax, ay, bx, by, w0, w1, s0, s1, rgb, halo, a0, a1, dash, kind)`, which copies the numbers at once. projectFast(cam, x, y, z, out) writes the screen point into out[0] and out[1] and returns false when hidden.
Every point, on the screen or in space, is an ARRAY; where this page writes A.x, A.y or tip.x it means A[0], A[1], tip[0]. There are no { x, y } objects.

## 1. Constants, colours, small helpers
PX = 1/540, CAP = 6000 samples, GAP = .01, JOIN = 3.7, SPEED = 16, RUNS = 64, F = 5 floats a sample.
s01(a, b, x): t = clamp((x − a)/(b − a), 0, 1); t²(3 − 2t). Often called with a > b, which makes it fall: keep the formula as it is. mix(a, b, k) = a + (b − a)·k (numbers).

| palette | low | mid | hot | tip |
|---|---|---|---|---|
| GOLD | 1.6, .84, .16 | 2.7, 1.62, .46 | 4.3, 3.3, 1.8 | 3.6, 3, 2.1 |
| COBALT | .1, .32, 1.9 | .55, 1.15, 3.3 | 2.9, 3.5, 4.9 | 2.4, 2.9, 3.9 |
| RUBY | .9, 0, .015 | 1.3, .006, .02 | 1.7, .015, .03 | 3.4, .5, .3 |

DARK = [0, 0, 0]; BONE = [1.7, 1.75, 1.9]. of(owner): RUBY for 'boss', COBALT for the number 1, otherwise GOLD.
warm(P, h): h < .5: low→mid at 2h; otherwise mid→hot at 2h − 1, per channel, written into one shared array `ink`, which is returned.

## 2. The pipeline (module-level, reused arrays; nothing allocated per sample)
A sample is x, y (screen), s (length flown so far), w (width factor), r (distance from the hole). `raw`, `out`: Float32Array(CAP·5). `runs`: Int32Array(RUNS·2) pairs start, end (sample numbers, end excluded). Counters n (samples), first (start of the open run), nr (closed runs), total. Everything read back from raw is the 32 bit value.
- reset(): all four counters 0.
- cut(): if n − first > 1 and nr < RUNS, record the run [first, n) and nr++; otherwise n = first (throw those samples away). Then first = n.
- put(x, y, s, w, r): nothing if n >= CAP; else store and n++.
- Pen state: side b (3 numbers), back (boolean), pen (boolean).

**dab(cam, x, y, z, s, close)**: project into a scratch point; if false: cut() if pen; pen = false; return.
r = |(x, y, z)|; c = ((x, y, z)·E)/R; e = (x, y, z) − E·(c/R), l = |e| (1 if zero); far = c < .07·r.
If pen: d = distance on screen to the last sample (n − 1); if (far and back and (e·b)/l < .2) or d > .5: cut().
Then b = e/l, back = far, pen = true. put(screen x, y, s, W, r) with W = clamp(close/max(.3, distance to E), 1, 9) if close is not 0, else 1.

**lay(cam, P, tip, { from = 0, fine = .03, close = 0 } = {})**: lays path P (array of points) plus, if tip is given, one more point tip. m = P.length + (1 if tip). at(i) = P[0] for i < 0, P[i] while i < P.length, beyond that tip, or the last of P if there is no tip.
s = 0, pen = false, first = n. p = at(0), was = projectFast(p), remember its screen point (ax, ay). If from <= 0, dab(p, 0, close).
For i = 1..m − 1: q = at(i), d = |q − p|, ok = projectFast(q), its screen point X, Y (copy them, dab reuses the scratch point).
 If s + d >= from and d > 1e-6: k = clamp(ceil(hypot(X − ax, Y − ay)/fine), 1, 14) if was and ok; 8 if only one; 1 if neither. o = at(i − 2), e = at(i + 1). For j = 1..k: t = j/k; skip this j if s + d·t < from; if j = k: dab(q, s + d, close) and stop the j loop;
 otherwise dab(Catmull-Rom point, s + d·t, close): o·c0 + p·c1 + q·c2 + e·c3 with the four weights worked out first, once: c0 = (−t³ + 2t² − t)/2, c1 = (3t³ − 5t² + 2)/2, c2 = (−3t³ + 4t² + t)/2, c3 = (t³ − t²)/2.
 In every case then s += d, p = q, was = ok, (ax, ay) = (X, Y).
Finally cut(), total = s, return s.

**pour(soft = .1)**: space each run evenly, ease the corners, replace raw. half = round(soft/GAP). o = 0 counts samples written to `out` (never beyond CAP).
First pass, for each run [a, b): start = o; copy sample a (all 5 fields); left = GAP; for i = a + 1..b − 1: l = screen distance between samples i − 1 and i; u = left; while u <= l and o < CAP: write all 5 fields mixed between i − 1 and i at t = u/l, o++, u += GAP; then left = u − l. Then copy sample b − 1 (so the exact end is always there). The run becomes [start, o).
Second pass, after all runs, from out back to raw, for each run [a, b) and i in it: h = min(half, i − a, b − 1 − i). If h < 1 copy the 5 fields. Otherwise x and y are the weighted means over j = −h..h of out sample i + j with weight (1 − (j/(h + 1))²)²; the other three fields are copied from out sample i.
At the end n = o.

**strokes(fn, longest = 6)**: for each run [a, b): i = a; while i < b − 1: j = i + 1; D = sample i + 1 − sample i on screen, l = |D| (1 if zero). D and l are taken ONCE per stroke, from its first step, and stay fixed while j moves on, so a stroke ends when the line has turned away from its first direction;
while j < b − 1 and j − i < longest: E = sample j + 1 − sample j; stop if |D.x·E.y − D.y·E.x|/l/(|E| or 1) > .05; else j++. Then fn(i·5, j·5) (offsets into raw), i = j.

In the rest p, q, i, j passed to fn are such offsets; raw.s, raw.w, raw.r mean fields 2, 3, 4 at that offset.
**seg(L, i, j, w0, w1, c, halo, a0, a1)** = L.push(x_i, y_i, x_j, y_j, w0·PX·raw.w(i), w1·PX·raw.w(j), 0, 0, c, halo, a0, a1, 0, 0).
**spot(L, x, y, size, c, a)** = L.push(x, y, x, y, size·PX, size·PX, 0, 0, c, 1, a, a, 0, 1).

## 3. The first stretch of your own shot
You stand at the camera, so the light climbs from the foot of the picture in one plain quadratic into the true path. Module scratch points A and B.
- hole(c): z = max(.1, −(E·F)); B = (−(E·S)/z·focal, −(E·U)/z·focal); returns B (the middle of the hole on the screen).
- foot(cam, a, s0, s1, wide): project the space point a into A; if false return false (nothing changed). mx = .3·A.x, my = −1.14, D = hypot(A.x − mx, A.y − my) (1 if zero), d = (A − (mx, my))/D. hole(cam); T = B − A, l = |T| (1 if zero), T = T/l.
  turn = .9·s01(.05, .4, l)·s01(−.95, −.2, d·T). Control point c = A − mix(d, T, turn)·D·.36 (per axis). first = n. For i = 0..30: s = mix(s0, s1, i/30), q = clamp(s/JOIN, 0, 1), p = 1 − q; put(p²·mx + 2pq·c.x + q²·A.x, p²·my + 2pq·c.y + q²·A.y, s, 1 + wide·p², 13). Return true. (No cut.)
- point(P, s, tip, v): the point at length s along P: walk the segments of P (l = 0; for i = 1..: d = length; if l + d >= s return the mix of the two ends at (s − l)/d; l += d). If P is too short: d = |tip − last of P|, k = (s − l − d)/SPEED, return tip + v·k.

flight(cam, b, tip, mine): reset(). If not mine: return lay(cam, b.path, tip, { close: 6 if b.owner is 'boss', else 0 }).
Mine: len = length of b.path plus from its last point to tip; 0 if b.path is empty. If len < 1e-4: total = 0, return 0. v = b.v, or b.sim?.v, or [0, 0, 0]. a = point(b.path, JOIN, tip, v). end = min(len, JOIN). If b.t < .7: foot(cam, a, 0, end, 2.4).
If len > JOIN: joined = n; lay(cam, b.path, tip, { from: JOIN }); then if joined and nr and runs[0] === joined: runs[0] = 0 (the climb and the first run become one); else if joined and nr is 0: first = 0, cut(). If len <= JOIN: first = 0, cut(). total = len, return len.

## 4. A shot
life(r, long) = .24 + long·s01(8, 3.4, r).
shot(L, cam, b, tip, own, gone, fade = 1): mine = (b.owner === own); P = of(b.owner); len = flight(...); return if nr is 0; pour(.04 for 'boss', else .1).
v = b.v or b.sim?.v; r = |tip|; away = v exists and tip·v > 0. out = (away ? (mine ? 1 − s01(11, 17, r) : 1 − s01(15, 22, r)) : 1)·(1 for 'boss', else fade). For 'boss': dread(L, cam, b, tip, len, gone, out) and return.
big = 1 if b.heavy, else 0; bent = s01(25, 110, b.bent or 0); long = .42 + .4·big + .55·bent; w = 2 + 1.5·big + .8·bent; burn = gone·SPEED·1.5; young = mine ? 1 − s01(.22, .5 + .2·big, b.t + gone) : 1.
k(i) = clamp(1 − (len − raw.s + burn)/SPEED/life(raw.r, long), 0, 1). al(i) = min(1, 1.9·k(i))·out·(young·mix(.45, 1, raw.s/JOIN) if mine and raw.s < JOIN, else 1).
1. strokes, longest 10: a = al(i), c = al(j); if a + c > .02: seg(w·2.7, w·2.7, DARK, 0, .5a, .5c).
2. strokes (6): skip if a + c < .01; h = k(i), g = k(j): seg(w·(.55 + .6h), w·(.55 + .6g), warm(P, min(1, h²·(.85 + .3·big))), .35, a, c), then seg(2.6w, 2.6w, P.low, 0, .34a, .34c).
3. If big, strokes (6): only if g = k(j) > .3: seg(.42w, .42w, P.hot, 0, al(i)·s01(.3, .7, h)·1.3, al(j)·s01(.3, .7, g)·1.3).
4. Return if gone > 0. i = offset of the last sample of the last run; return if |raw.s − len| > .02. still = 1 − .55·s01(.7, 1.2, b.t) if mine and not big and bent < .3, else 1. size = (6.6 if big, else 4.4)·(1 + 1.4·(1 − raw.s/JOIN) if raw.s < JOIN, else 1).
   spot(x, y, size·(.6 + .4·still), P.tip, out·still).

dread(L, cam, b, tip, len, gone, out), the seraph's shot: burn = gone·SPEED·1.6; k(i) = clamp(1 − (len − raw.s + burn)/9, 0, 1); cap(i) = min(raw.w, 4)/raw.w. With a = k(i), c = k(j):
1. strokes (10): if c > 0: seg(15·cap(i), 15·cap(j), DARK, 0, .55·a·out, .55·c·out).
2. strokes (6): if c > 0: seg((2.5 + 4.5a)·cap(i), (2.5 + 4.5c)·cap(j), RUBY.hot if a > .4, else RUBY.mid; halo .8, a·out, c·out).
3. strokes (6): if c > .2: seg((.6 + 2.4a)·cap(i), (.6 + 2.4c)·cap(j), DARK, 0, a·out, c·out).
4. Return if gone > 0 or tip does not project (into A). z = clamp(8/max(.8, |tip − E|), .95, 3.4); R = 10·z·PX; (x, y) = A; turn = 4·b.t. spot(x, y, 30z, DARK, .9·out).
5. For i = 0..11: a = turn + i·π/6; far = 2.1 if i % 3 is not 0, else 3.9; a2 = a − .5; w = (1.9 if i % 3, else 3)·z·PX; push(x + cos a·R·.95, y + sin a·R·.95, x + cos a2·R·far, y + sin a2·R·far, w, w, 0, 0, RUBY.mid if i % 3 else RUBY.hot, 0, out, out, 0, 2).
6. For i = 0..5: a = .5·turn + i·π/3; (c, s) = (cos a, sin a)·R·1.35; push(x − .64c, y − .64s, x + c, y + s, .72R, .72R, 0, 0, DARK, 0, out, out, 0, 2).

## 5. `drawBolts(L, bolts, own = -1, cam = L.cam, fade = 1)` and `clearBolts(L)`
Bolts leave the game at once; their light burns out over LINGER = .8 s. A WeakMap keyed by L holds M = { T, live: [], gone: [] }. If there is none, or L.T < M.T − 1e-6 (a new game): a new one with T = L.T.
If L.T !== M.T or bolts.length !== M.live.length: every b of live that is not in bolts goes to gone as { b, t: L.T } (in order); live becomes the present bolts; gone (if not empty) keeps only those with L.T − t < LINGER; M.T = L.T.
Then for each g of gone, if fade > .01 or its owner is 'boss': shot(L, cam, g.b, g.b.p, own, L.T − g.t + 1e-6, fade). Then for each bolt under the same condition: shot(L, cam, b, b.p, own, 0, fade).
clearBolts deletes the WeakMap entry.

## 6. `drawTrace(L, tr, i = 0, { focus = 0, alpha = 1 } = {})`
tr = { pts, lock, hit }. Return if alpha < .01, no tr, or fewer than 3 pts. P = COBALT if i, else GOLD; lock = !!tr.lock; T = L.T; bright = 1 + .5·focus. reset().
v = nrm(pts[1] − pts[0]); a = point(pts, JOIN, last of pts, v); return if foot(cam, a, 0, JOIN, 1.2) is false. (x0, y0) = the last sample put (the join). cut(). lay(cam, pts, null, { from: JOIN }).
If nr > 1 and runs[2] === runs[1]: merge the first two runs (runs[1] = runs[3]), move the later ones down one place, nr--. pour(.04).
len = total. hit = max(JOIN + .3, min(1, tr.hit/pts.length)·len) if lock and tr.hit > 0, else 0.
al(q), with g = hypot(sample − (x0, y0)): if raw.s < JOIN: alpha·(.62 if lock, else .46)·s01(.1, .75, raw.s/JOIN)·s01(.05, .11, g). Otherwise alpha·s01(.008, .022, g)·E, E = (0 if raw.s > hit, else 1) when there is a hit, else 1 − .75·s01(.7, 1, raw.s/len).
1. strokes (10), p = al(a), q = al(b), if p + q > .02: seg(8, 8, DARK, 0, .7p, .7q).
2. strokes (10), same test: width 1.5 if lock, else .9 (both ends); colour P.mid if lock, else P.low; halo 1 if lock, else .5; alphas p·.5·bright, q·.5·bright.
3. Seeds, evenly strung on the screen across all runs: step = .038; flow = (T·(.3 if lock, else .1)) % step; l = .015; w = 4.2 if lock, else 3.5; c = P.hot if lock, else P.tip; d = step − flow; end = 0.
   For each run and each sample u from its second to its last, D = this − previous sample, h = |D|: if there is no hit, or raw.s(u) <= hit: end = u (offset). d += h; skip if d < step or h < 1e-6. d −= step (once). a = al(u); skip if a < .02.
   m = d/h; (x, y) = sample u − D·m; push(x − D.x/h·l, y − D.y/h·l, x, y, .3·w·PX, w·PX, 0, 0, c, .9, a·.3·bright, a·bright, 0, 0).
4. Return if end is 0. A lozenge at sample end: z = .034 + .004·sin(9T) with a hit, else .011; e = alpha·(1 with a hit, else .8); ww = (2.2 with a hit, else 1.7)·PX.
   Two rounds: (width 3.4·ww, DARK, strength .7, halo 0), then (width ww, P.hot with a hit else P.tip, strength 1, halo .8). In each for k = 0..3: a0 = k·π/2, a1 = a0 + π/2; g = .2 with a hit, else 0; (X, Y) = (cos a0, sin a0)·z, (U, V) = (cos a1, sin a1)·z;
   push(x + mix(X, U, g), y + mix(Y, V, g), x + mix(U, X, g), y + mix(V, Y, g), width, width, 0, 0, colour, halo, strength·e, strength·e, 0, 0).

## 7. `drawWay(L, pts, i = 0, dotted = false, a = 1)`
Return if fewer than 2 pts. reset(); lay(L.cam, pts, null); return if nr is 0; pour(.04). P by i as above, len = total. al(q) = a·s01(0, .6, raw.s)·(1 − s01(.6, 1, raw.s/len)).
strokes (10), if x + y > .02: seg(12, 12, DARK, 0, .6x, .6y). If not dotted: strokes (10), same test: seg(2.8, 2.8, P.mid, .8, .8x, .8y); done.
Dotted: d = .03; for each run, each sample from the second: d += screen distance to the previous; skip if d < .042; d = 0; x = al(it); if x > .02: spot(at it, 3.6, BONE, x).

## 8. `drawRide(L, cine, i = 0)`
b = cine.bolt() if cine.bolt is a function and not cine.landed; null if it is a function and landed; otherwise cine.bolt itself. Return unless b?.p. Q = b.trail, m = its length (0 if none); P by i; s0 = cine.s, or L.T·SPEED if that is null or undefined; E = cam.E.
If m > 3:
- step = |Q[m−1] − Q[m−2]|, len = step·(m − 1). reset(); lay(cam, Q, null, { close: 2.4, fine: .05 }); pour(.03).
  f(q) = clamp(raw.s/max(.1, len), 0, 1); cap(q) = min(raw.w, 5)/raw.w; by(q) = 1 − s01(1.9, 4.2, raw.w).
- strokes (10): a = f(p), c = f(q): seg(30·cap(p), 30·cap(q), DARK, 0, .85·a·by(p), .85·c·by(q)). No threshold here or below.
- strokes (10): a = f(p)^1.5, c = f(q)^1.5: seg((4 + 5a)·cap(p), (4 + 5c)·cap(q), P.low, 1.3, .45·a·by(p), .45·c·by(q)).
- A reused module array of points (48 at first) is brought to exactly m points. For strand k = 0..5, fill it: for j = 0..m − 1, c = Q[j]:
  tangent = (Q[min(m − 1, j + 1)] − Q[max(0, j − 1)]) divided by its length (1 if zero); o = E − c; N = o − tangent·(o·tangent), divided by its length (1 if zero); second normal = cross(tangent, N).
  u = j/(m − 1); s = s0 − (1 − u)·len; ang = 2.0944·k + s·(2.6 if k < 3, else −1.7) + (1 if k > 2, else 0);
  rad = (.045 if k < 3, else .085)·(1 − u⁶)·(.55 + .45·sin(1.3·s + 2k)) + .004. Point = c + N·(cos(ang)·rad) + cross·(sin(ang)·rad).
  All this in plain numbers and reused arrays, dividing by the lengths (not multiplying by 1/length): it runs 288 times a frame and must not allocate.
  Then reset(); lay(cam, that array, null, { close: 2.4, fine: .05 }); pour(.02). thin = k > 2; w = .75 if thin, else 1.7. (f still uses the len from Q.)
  strokes (6): a = f(p), c = f(q); glim(x) = .55 + .45·sin((s0 − len + raw.s(x))·5.3 + 1.7·k); seg(w·cap(p), w·cap(q), warm(P, clamp(a^2.4·.95 − (.2 if thin, else 0), 0, 1)), .5 if thin else 1, a·glim(p)·by(p)·(.7 if thin, else 1), c·glim(q)·by(q)·(.7 if thin, else 1)).
Then, whatever m was: project b.p into A, return if hidden. z = clamp(2.4/max(.4, |b.p − E|), .35, 1.3); (x, y) = A. spot(42z, DARK, .85); spot(26z, P.low, .7); spot(13z, P.tip, 1.3).
For k = 0..11: a = .5236·k + .16·s0; r0 = 15·z·PX; r1 = r0 + (11 if k % 3, else 30)·z·PX·(.75 + .25·sin(2.3·s0 + 2.4·k)); push(x + cos a·r0, y + sin a·r0, x + cos a·r1, y + sin a·r1, 1.5·z·PX, .3·z·PX, 0, 0, P.mid, .6, .8, 0, 0, 0).

## 9. `sculpture(L, paths, t, cam = L.cam, { floor } = {})`
paths: array of { pts, owner, hit, heavy }. Return if paths is null, undefined or empty.

**rank(paths, cam)**: judged once per paths array (WeakMap), from the first camera seen; returns { hero, near }. The eye is a plain camera on the ray of cam.E at R = 20.5: E = nrm(cam.E)·20.5, F = nrm(−E), S = nrm(cross(F, [0, 1, 0])), U = cross(S, F), focal 1.55, aspect 1.78.
For each path i: near = index of the first point with the smallest |q| (strictly smaller, starting from 99, index 0). N = pts.length − 1. way(a, b) = nrm(pts[b] − pts[a]). bent = acos(clamp(way(0, 2)·way(N − 2, N), −1, 1)) if N > 3, else 0.
turn = 0, bad = 0, sign = 0, last = null. reset(); lay(eye, pts, null, { fine: .05 }). If nr is not 1: bad = 2 (and no pour). Else pour(.04); for j = 6, 12, 18… while j < n: h = atan2 of the screen step from sample j − 6 to sample j; if last is not null: d = h − last wrapped by atan2(sin, cos); turn += d; if d·sign < 0 and |d| > .03, bad += |d|; if |d| > .05, sign = d; bad += max(0, |d| − .5). Then last = h.
e = the last sample (n − 1; offset 0 if n is 0). score = min(|turn|, 3.6) − 2.5·bad + (.7 if hit) + (.3 if heavy). a = atan2(y, x) of sample e.
near is a list by path number. Then sort the entries by score, highest first (stable). hero = Map from path number to rank, empty; angles = [].
For gap of .5, .25, 0, for each entry q in that order: stop this inner loop once hero.size >= min(5, paths.length). Skip q if already a hero; if bent < .7; if score < .25 and hero.size > 2; if its owner is 'boss' and more than one hero is already 'boss'. If every angle a in angles is at least gap away from q.a (|wrapped difference| >= gap): hero.set(i, hero.size), angles gets q.a.

**Drawing**: (hx, hy) = hole(cam) (copy). Rh = 2.72/cam.R·cam.focal. lim: if floor is undefined, [hy − .5, hy − .12] when hy > .2, else null; otherwise floor, or null if falsy. asp = L.aspect.
veil(q) = mix(own, 1, s01(.94, 1.16, hypot(sample − (hx, hy))/Rh))·(s01(lim[0], lim[1], y) if lim, else 1)·(1 − s01(.84·asp, asp, |x|))·(1 − .9·s01(.5, 1, y)).
Two passes over all paths in order; pass 0 draws the ones that are not heroes, pass 1 the heroes. h = hero rank, H = is a hero.
- k = clamp((t − (H ? .1 + .2·h : .4 + i/paths.length·2.4))·.8, 0, 1). Skip if k <= 0 or fewer than 2 pts.
- best = (h is 0). own = .4 if best, .1 for another hero, else 0. P = of(owner). N = pts.length − 1. reset(); full = lay(cam, pts, null, { fine: .03 if H, else .06 }); mid = full·near[i]/N; end = full·(1 − (1 − k)²). Skip if nr is 0.
- If H: pour(.06), and for every sample m of every run [a, b): tips[m] = s01(0, .34, min(m − a, b − 1 − m)·GAP), tips a module Float32Array(CAP).
- al(q): d = (mid − raw.s)/max(1, mid) if raw.s < mid, else (raw.s − mid)/max(1, full − mid); al = (1 − d)^(.8 if H, else .6)·veil(q)·s01(end + .01, end − .6, raw.s)·(tips of the sample if H, else 1).
- w = 2.5 best, 1.6 other hero, 1 heavy, else .75. a0 = 1 if H, else (.2 if hit, else .11)·min(1, sqrt(30/paths.length)).
  c = for the best P.mid; another hero a COPY of warm(P, .3); a hit P.low; otherwise [P.low[0]·.7, P.low[1]·.8, P.low[2] + .3].
- If H: strokes (10), x = al(a), y = al(b), if x + y > .02: seg(2.6w, 2.6w, DARK, 0, .45x, .45y).
- strokes (6 if H, else 2), x = al(a)·a0, y = al(b)·a0, if x + y > .004: widths w·(.35 + .65·min(1, 1.6x)) and the same with y if H, else w; seg(…, c, 1 if H else .2, x, y).
- If H and k < 1 and nr is 1: from the last sample of the run down to sample 1, the first with raw.s <= end: spot(there, 5, P.tip, veil(there)), once.

## Notes for the writer
Compact, commented with reasons like the rest of the project, doc comments on the exports. pow with a negative base cannot happen in al except by rounding; write the formula plainly.
