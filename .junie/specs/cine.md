# Spec: src/cine.js

Written by Claude Code from the first version of the game. Junie writes the module from this page.

The bullet camera: ride the winning shot round the hole. The whole move is planned in the constructor (path smoothed and resampled by length, speed curve,
camera track filtered over time), so playing it back is cheap and cannot jitter. Imports `camera, mouseFor, focalFor, add, sub, mul, dot, len, nrm, cross, clamp` from `./physics.js`
and `slopeFor` from `./lines.js`. Exports only the class `Cine`. Must equal the first version to 1e-9 in every field. Vectors are [x, y, z] arrays; add(a, b, k) is a + k·b.

## Constants and private helpers
M = 240 (path samples; arrays have M + 1 entries), J = 160 (track samples; arrays have J + 1), FLOOR = 1.7, SOFT = 2.72.
- ease(x): x limited to 0..1, then x³(x(6x − 15) + 10).
- mix(a, b, k): vectors, a + (b − a)·k.
- spline(a, b, c, d, t) = b + .5·t·(c − a + t·(2a − 5b + 4c − d + t·(3(b − c) + d − a))).
- pick(A, x): n = A.length − 1; x limited to 0..n; i = min(n − 1, integer part of x); t = x − i; a = A[max(0, i − 1)], b = A[i], c = A[i + 1], d = A[min(n, i + 2)]; a number if the entries are numbers (test on b), otherwise the spline of each of the 3 coordinates.
- smooth(A, sigma): gaussian filter that keeps both ends. n = A.length − 1, w = ceil(3·sigma). Reading beyond an end reflects through that end point: for i inside 0..n at(i) = A[i]; otherwise e = 0 if i < 0, else n; m = (2e − i) limited to 0..n; at(i) = 2·A[e] − A[m].
  Result i = sum over j = −w..w of at(i + j)·g / sum of g, g = exp(−.5·(j/sigma)²). For numbers and for vectors (for vectors multiply by 1/sum). Returns a new array.
- flat(v, n) = add(v, n, −dot(v, n)). angle(a, b) = atan2(len(cross(a, b)), dot(a, b)).
- ok3(p): p exists, p.length > 2 and p[0] + p[1] + p[2] is finite.

## constructor({ pts = [], at, bend = 0, label = '', kind = '' } = {}, up = [0, 1, 0])
Fields in order: label, kind, bend (0 if not finite); dur = 2.4 if kind === 'boss', else 1.7; fly = .84·dur; t = 0; done = impact = landed = false. Then this.route(pts, at); this.pace(); this.track(unit(up) if ok3(up) and |up| > .1, else [0, 1, 0]).
Last: trail = 48 separate [0, 0, 0] arrays.

## route(pts, at)
1. p = the entries of pts that are ok3 and not closer than .02 to the last one KEPT (the first ok3 one is always kept). The kept arrays themselves, not copies.
2. at = this.at = a copy of at if ok3(at); else a copy of the last of p; else [5, 0, 0].
3. If p is empty or |last of p − at| > 1.8, push at. Then if p.length < 2, put add(at, nrm(at if |at| > .1, else [1, 0, 0]), 3) in FRONT.
4. fine: for i = 0..p.length − 2 and j = 0..7 pick(p, i + j/8); then the last of p itself. Running length S: S[0] = 0, S[i] = S[i − 1] + |fine[i] − fine[i − 1]|. this.L = L = last of S. this.back = min(2.7, .4·L).
5. Resample: for i = 0..M, s = L·i/M; an index j that starts at 0 and only moves on: while j < S.length − 2 and S[j + 1] < s, j++; the point mix(fine[j], fine[j + 1], clamp((s − S[j])/(S[j + 1] − S[j], or 1 if that is 0), 0, 1)). this.P = smooth(those, 2).
6. Steer the end into the middle of the target: off = at − P[M] (fixed before the change), run = min(5, .6·L); every P[i] = add(P[i], off, ease(1 − (1 − i/M)·L/run)).
7. this.D[i] = nrm(P[min(M, i + 1)] − P[max(0, i − 1)]).
8. c index: the first i with the smallest |P[i]| (replace only on strictly smaller, starting with 0). this.c = index·L/M (a length). this.deep = ease((8.5 − |P[index]|)/5).
9. this.turn: turn[0] = 0, turn[i] = turn[i − 1] + angle(P[i − 1], P[i]) (M + 1 entries).
10. this.deg: running maximum: top starts 0; deg[i] = top = max(top, angle(D[0], D[i])·57.2958). When finished, with the FINAL top: if top > 1, deg[i]/top·this.bend, else this.bend·i/M.

on(A, s) = pick(A, s/this.L·M).

## pace()
need = min(L, firstIndex·L/M + back + .8), firstIndex = the first i with turn[M] − turn[i] < 2 (there always is one). by = round(.56·J).
For push = 0..11:
- speed(s) = (.5 + .5·ease(s/4)) · (1 − .9·deep·(1 − push/12)·exp(−((s − c − .7)/2)²)) · (1 + 1.1·ease((s − c)/max(1, L − c))) · (1 + .7·push·ease((need − s)/4 + .5)).
- T[0] = 0, T[i] = T[i − 1] + 1/speed((i − .5)·L/M) for i = 1..M.
- at(x): an index i that starts at 0 for this push and only moves on: while i < M − 1 and T[i + 1] < x, i++; returns (i + clamp((x − T[i])/(T[i + 1] − T[i]), 0, 1))·L/M.
- this.where[j] = at(min(1, j/J·dur/fly)·T[M]) for j = 0..J, in that order. this.vEnd = speed(L)·T[M]/fly·L/M.
- Stop (after having set both) if where[by] >= need or need >= .95·L.

## track(up0)
1. u = flat(up0, D[0]); if |u| < .1, u = flat([0, 1, 0], D[0]); if still < .1, flat([1, 0, 0], D[0]); u = nrm(u). Then local U[i] = u = nrm(flat(u, D[i])) for i = 0..M, each from the one before.
   Local bank = smooth(for each i (D[min(M, i + 6)] − D[max(0, i − 6)])·(M/L/12), 8).
2. high = min(.62, .12·L). room1 = .3·back. For j = 0..J: late = max(0, j/J·dur − fly); close = back·(1 − .34·ease((j/J − .62)/.24)); x = where[j] − close + room1·(1 − exp(−late·vEnd/room1));
   s = sc[j] = max(0, (x + sqrt(x² + .5))/2); E[j] = add(on(P, s), nrm(on(U, s)), high·ease(s/2)).
3. room = 2.5 if kind === 'boss', else 1.7. clear(p, from, a, b): d = p − from, r = |d|; if r < b: add(from, d, (a + (r/b)³·(b − a))/max(r, 1e-6)); else p unchanged.
   this.E = smooth(E, 5), each point then through clear(point, at, room, 1.5·room) and that result through clear(…, [0, 0, 0], FLOOR, SOFT).
4. For j = 0..J with k = j/J, e = this.E[j], s = sc[j]: n = nrm(e); wT = .94·ease((k − .3)/.28); near = deep·exp(−((s + .5·back − c)/2.4)²).
   f = nrm(on(P, min(L, where[j] + 1.4)) − e); if wT > 0, f = nrm(mix(f, this.sight(e, s, at), wT)); then f = nrm(add(f, n, −.6·near·(1 − .75·wT))).
   F[j] = f; B[j] = add(nrm(on(U, s)), on(bank, s), 1.1); Z[j] = 1 − .2·near + .22·ease((k − .62)/.22).
5. this.F = smooth(F, 6); this.B = smooth(B, 8); this.Z = smooth(Z, 6).
6. V[j] = |this.E[min(J, j + 1)] − this.E[max(0, j − 1)]|·J/dur/2; this.V = smooth(clamp((V[j] − 5)/26, 0, 1), 3).

## sight(e, s, at)
Where the target is seen from e, on the side of the hole the shot goes round. R = |e|, r = max(1.05, |at|), n = e·(1/R), ph = at·(1/r). left = min(6, turn[M] − pick(turn, s/L·M)).
look(side, psi): l = |side|; if l < 1e-4 return nrm(at − e); k = slopeFor(R, r, psi)·R; return nrm(add(n·(−k), side, 1/l)).
w = ease((2.95 − left)/.5). own = look(flat(on(D, s), n), left) if w < 1, else null. real = look(flat(ph, n), angle(n, ph)) if w > 0, else null. Return the one that exists, or nrm(mix(own, real, w)) if both do.

## Playing
- step(dt): impact = false; return if done and landed. If dt > 0, t = min(dur, t + dt). If t >= dur, done = true. If not landed and t >= fly: landed = impact = true.
- skip(): t = dur, done = true (landed is left, so the next step() still reports the impact).
- getters: k = t/dur. rush = clamp(pick(V, k·J), 0, 1)·ease(t/.3). s = L if t >= fly, else pick(where, k·J).
  degrees: x = s/L·M limited to 0..M, i = min(M − 1, integer part), linear between deg[i] and deg[i + 1] by x − i.

## origin(aspect)
The view the shot was fired from, kept in this.from. If this.from exists and its aspect is the same, return it. e = P[0], R = |e|, d = D[0].
If R > 9: ang = atan2(e.z, e.x), lift = asin(clamp(e.y/R, −1, 1)), [mx, my] = mouseFor(ang, lift, aspect, d), c = camera(ang, lift, mx, my, aspect, R); if dot(c.F, d) > .5 store and return c.
Otherwise store and return { E: e, F: d, U: B[0], aspect }.

## cam(aspect = 1.7)
x = k·J, o = origin(aspect), w = ease(t/(.3·dur)), late = t − fly.
E = mix(o.E, pick(E, x), w); F = nrm(mix(o.F, pick(F, x), w)); U = mix(o.U, pick(B, x), w); S = cross(F, U).
If |S| < 1e-3 replace it: S = cross(F, [0, 1, 0] if |F.y| < .9, else [1, 0, 0]).
Then ALWAYS, whether or not it was replaced: S = nrm(S), and after that U = cross(S, F). (So the returned frame is always square, even at t = 0.)
If late > 0 (the thump): a = .035·exp(−11·late); F = nrm(add(add(F, U, a·sin(62·late)), S, .7·a·sin(47·late))); S = nrm(cross(F, U)); U = cross(S, F).
R = |E|; if R < 1.36: E = (E if R > 1e-6, else [1, 0, 0])·(1.36/(R if R > 1e-6, else 1)), R = |E|.
Return { E, F, S, U, R, aspect, focal: focalFor(aspect)·(1 + (pick(Z, x) − 1)·w) }.

## bolt()
s = this.s, tail = min(7, s)·exp(−14·max(0, t − fly)), n = 47 (trail.length − 1). Write on(P, s − tail·(1 − i/n)) into the three numbers of the existing trail[i] (oldest first). Return { p: on(P, s), trail }.

## Notes for the writer
Compact, commented with reasons like the rest of the project.
