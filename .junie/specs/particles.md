# Spec: src/particles.js

Written by Claude Code from the first version of the game. Junie writes the module from this page.

Broken glass, embers and feathers. They burst freely, then the hole drags them into orbit, they spiral in, redden and go out.
Flat arrays and a ring buffer, nothing allocated while playing. Imports only `projectFast` from `./lines.js`. Exports only the class `Sparks`.
Must equal the first version to 1e-9, so the ORDER in which random numbers are drawn matters as much as the formulas.

## Constants
TAU = 2π. F = 8 floats per spark in `q`: position x y z, velocity x y z, age, life. G = 11 floats per spark in `c`: colour r g b (0–2), size (3), swirl (4), kind (5), phase (6), spin (7), two angles of its axis (8, 9), how far it dims once thrown (10).
Kinds: EMBER 0, SHARD 1, FEATHER 2. WHITE = [1, .93, .78]. Two scratch points `at`, `to` = [0, 0].
Every point and direction handed in or out is an ARRAY [x, y, z] (screen points [x, y]); where this page writes at.x, at.y, at.z it means at[0], at[1], at[2]. There are no { x, y } objects.
fadeIn(d): t = (d − 2.5)/3.5 limited to 0..1; t²(3 − 2t).
rnd(): private generator for looks only: module variable seed starts at 1; seed = (seed·16807) % 2147483647; returns seed/2147483647. One seed is shared by all Sparks and never reset (not by clear either).

## Class Sparks
`constructor(max = 1600)`: `max`, `q` = Float32Array(max·8), `c` = Float32Array(max·11), `head` 0, `count` 0, `rgb` = [0, 0, 0] (scratch colour used by draw).
`clear()`: q filled with 0, head = count = 0.

`add(x, y, z, vx, vy, vz, life, c, size, swirl, kind = EMBER, spin = 0, fade = 0)`: take slot head; head = (slot + 1) % max; count = min(max, count + 1) (when full the oldest go first).
q gets x, y, z, vx, vy, vz, 0, life. c gets c[0], c[1], c[2], size, swirl, kind, rnd()·TAU (phase), spin, rnd()·TAU, rnd()·TAU, fade: three random numbers, drawn in the order of slots 6, 8, 9.

`burst(at, color, n = 60, speed = 6, { swirl = 1 } = {})`: great = n > 300. For k = 0..n−1, drawing random numbers in exactly this order:
 1. u = 2·rnd() − 1. 2. a = rnd()·TAU. 3. f = rnd(). 4. big = rnd(). (With s = sqrt(1 − u²), glass = (k % 5 < 3), dx = cos(a)·s, dz = sin(a)·s, v = speed·(.12 + 1.5·f³ + .5·f)·(.72 if glass, else 1).)
 5. life: great → 1.6 + rnd()·rnd()·3.6, otherwise .9 + rnd()·rnd()·1.8 (two draws).
 6. size: glass → .1 + .3·big³ (no draw), otherwise 1 + 1.7·rnd()·rnd() (two draws).
 7. swirl of the piece = swirl·(.7 + .6·rnd()) (one draw).
 8. spin = (−1 if rnd() < .5, else 1)·(3 + 9·rnd()) (two draws, the sign first).
 Then add at (at.x + .3·dx, at.y + .3·u, at.z + .3·dz) with velocity (dx·v, u·v, dz·v), that life, colour WHITE if glass and k % 9 is 0, else color; that size, swirl; kind SHARD if glass, else EMBER; that spin; fade 0 if great, else .55. (add then draws its own three.)

`shell(at, color, n = 60)`: turn = rnd()·TAU once. For k = 0..n−1: u = 1 − 2(k + .5)/n, a = turn + k·2.39996, s = sqrt(1 − u²), dx = cos(a)·s, dz = sin(a)·s; add at `at` + .5·(dx, u, dz), velocity 13·(dx, u, dz), life .55 + .3·rnd(), color, size 1.25, swirl .35, and the defaults for the rest.

`feathers(at, color, n = 16)`: for k = 0..n−1 in this order: u = 1.6·rnd() − .7; a = (k + rnd())/n·TAU; s = sqrt(max(0, 1 − u²)); v = 2.4 + 3.4·rnd(); dx = cos(a)·s, dz = sin(a)·s; life = 2.6 + 1.8·rnd(); size = .55 + .4·rnd(); swirl = .22 + .14·rnd(); spin = (−1 if rnd() < .5, else 1)·(1.1 + 1.2·rnd()).
 Add at `at` + .7·(dx, u, dz), velocity (dx·v, u·v + .8, dz·v), color, kind FEATHER, fade left at its default.

`step(dt)`: return unless dt > 0. dt = min(dt, .1). While dt > 0: tick(min(dt, .02)), then dt −= .02 (plain floating subtraction: a tiny positive remainder does get its own tick).

`tick(h)`: for each storage slot n = 0, 1, 2 … count − 1, that is q[n·8 + …] and c[n·11 + …]. Plain storage order: `head` plays no part here, neither in draw:
- life = q[7]; skip if life <= 0. age = q[6] + h, stored in q[6]; use the unrounded double sum as `age` below. If age >= life: q[7] = 0, next. r = |position|; if r < 1.06: q[7] = 0 (swallowed), next.
- w = swirl; d = sqrt(x² + z²) + .05; v = 10.5/sqrt(r); fall = −(.45 + 2.6/r); slow = sqrt(1 − 1/r).
- grip = min(1, w·h·5.5·min(1, 1.4·age)); air = 1 − h·(2.6 for FEATHER, else 1.1); g = −5·w/r³·h.
- Wind: fx = −z/d·v + x/r·fall; fy = y/r·fall − .9·y; fz = x/d·v + z/r·fall.
- Velocity: V = old velocity·air + position·g (doubles, from the stored 32 bit values); then V += (f − V)·grip, each axis; store it.
- position += V·(h·slow), with the unrounded V; store it.

`draw(L, near = 0)`: near 1 means seen from a seat. cam = L.cam, E = cam.E, foc = cam.focal, o = this.rgb. For each storage slot n = 0 … count − 1 in plain storage order (not starting at head; n, the storage slot number itself, appears in formulas):
- skip if life <= 0. x, y, z, age from q; t = age/life; r = |position|; skip if r < 1.03.
- hot = max(0, 1 − 7·age); cool = t³; g = sqrt(1 − 1/r); g3 = g³; peak = largest of the colour's three; w = .6·hot; end = min(1, 2.2·(1 − t)).
- lit = for an EMBER 2.7·(1 + 1.2·hot)·end·(.75 + .25·sin(7.3·n + 23·age)); for the others 1.05 + 1.6·hot (without end).
- burn = cool·peak. dim = 1 − C[10]·min(1, 3.5·max(0, age − .3)).
- With mixed(c) = (c + (peak − c)·w)·(1 − cool): o.r = (mixed(r) + burn)·lit·(g·dim); o.g = (mixed(g) + .26·burn)·lit·(g3·dim); o.b = (mixed(b) + .05·burn)·lit·(g3·dim)·g·g.
- EMBER: L.dash(position − velocity·(.075·g), position, o, size·(1 − .4·t), 1, .7); next slot. (Argument order of dash: tail x y z, head x y z, rgb, width, alpha, halo.)
- SHARD and FEATHER: D = position − E, d = |D|; skip if d < 1.2. feather = (kind is FEATHER).
  turn = phase + spin·age; rock = .7·sin(turn) for a feather, else turn; a = C[8]; b = C[9] + rock.
  size' = min(size·(1 for a feather, else 1 − .35·t), (.1 for a feather, else .24)·d/foc). Half axis H = (cos b·cos a, sin b, cos b·sin a)·size'.
  Project the position into `at` with projectFast(cam, …); skip if false.
  If r < 4.5: project position + H into `to`; skip if false; skip if |to.x − at.x| + |to.y − at.y| > .3.
  Otherwise to = at + (H·S, H·U)·(foc/d) (S and U of cam), no lens.
  face = cos(1.31·turn + n); fa = |face|; px = size'·foc/d; wide = px·(.15 for a feather, else .06 + .2·fa).
  al = end·(1 − near·(1 − fadeIn(d)))·(.95 for a feather, else .9 + .5·fa). shine = 25·(fa − .96) if fa > .96, else 0.
  Short ones: e = to − at, l its length, short = .3·px. If l < short: m = short/l if l > 1e-5, else 0; to.x = at.x + (e.x·m if m is not 0, else short); to.y = at.y + e.y·m.
  L.push(at.x, at.y, to.x, to.y, wide, wide, C[8], S1, o, S2, al, al, 0, K) with S1 = sin(C[9]) + .5·sin(.7·turn) for a feather, else 0; S2 = .3·shine for a feather, else shine·(1.4 + 2·peak); K = 3 for a feather, else 2.

## Notes for the writer
Compact, commented with reasons like the rest of the project. projectFast returns false when the point is hidden. The same `o` array is passed every time; the receiver copies it.
