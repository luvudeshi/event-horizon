# Spec: src/physics.js

Written by Claude Code from the first version of the game. Junie writes the module from this page.

Curved-space maths shared by the rules, the drawing code and the bots. Pure functions, no browser code, no imports.
The black hole sits at the origin and its horizon has radius 1. Vectors are plain `[x, y, z]` arrays. World up is `[0, 1, 0]`.
Results must match the first version to about 1e-9, so follow the constants, the order of steps and the loop limits exactly.

## Constants
`CAM_R` 13, `FOCAL` 1.55, `SPEED` 16, `STEP` 1/240.

## Vector helpers (all exported)
`add(a, b, k = 1)` is a + k·b. `sub`, `mul(a, k)`, `dot`, `len`, `cross` as usual. `nrm(a)` is the unit vector, and the zero vector stays zero. `clamp(x, lo, hi)`.

## Camera
- `focalFor(aspect)`: FOCAL · clamp(aspect / 1.25, .55, 1). Only the ratio is limited, not the product, so an aspect of 1.25 or more gives exactly FOCAL (1.55).
- `camera(ang, lift, mx = 0, my = 0, aspect = 1.7, R = CAM_R)` returns `{ E, F, S, U, R, aspect, focal }`.
  - E is on the sphere of radius R: x = cos(ang)cos(lift)R, y = sin(lift)R, z = sin(ang)cos(lift)R.
  - Base frame: f0 points from E to the origin, s0 = unit(f0 × up), u0 = s0 × f0.
  - F = unit(f0 + s0 · mx · .5 · min(aspect, 1.8) + u0 · my · .42). S = unit(F × up). U = S × F.
- `aimDir(cam, mx, my)`: unit(F·focal + S·mx·aspect + U·my).
- `mouseFor(ang, lift, aspect, d)` inverts aimDir and returns `[mx, my]`. Start at 0, 0 and repeat 24 times: build the camera for the present mx, my; z = max(.15, d·F); move mx by .55 of the way toward (d·S / z · focal / aspect) and my by .55 of the way toward (d·U / z · focal), limiting each to -1..1.

## Flying a shot
- `stepBolt(b, bend, h = STEP)` advances `b = { p, v }` in place and returns r, the distance from the origin BEFORE the step.
  - dt = h · sqrt(max(.05, 1 - 1/r)).
  - Acceleration is -1.5 · bend · |p × v|² / r⁵ · p. Update v first, then p with the new v (semi-implicit Euler). Avoid allocating: this is the hottest function in the game.
- A flight ends when r (as returned) is under 1, or over 26 while p·v > 0.
- `closest(from, dir, bend, posAt, tmax = 2.6)`: fly from `from` at SPEED along dir. For t = 0, STEP, 2·STEP… (adding STEP each time) while t < tmax: step, stop if the flight ended, then compare with posAt(t). Returns `{ dist, t, miss }` of the nearest approach, miss = target minus bolt. Starts as dist Infinity, t 0, miss [0,0,0]; only a strictly smaller distance replaces it.
- `contact(from, dir, bend, posAt, rad, tmax = 2.6)`: the same flight counted n = 1, 2, 3… while n·STEP < tmax, target taken at posAt(n·STEP). Returns `{ t, p, v }` at the first moment the distance is under rad, else null (also null when the flight ends).
- `headOn(v, at, to)`: minus the dot product of unit(v) and unit(to - at). 1 is head-on, -1 from behind.

## Finding a shot
- `refine(from, dir, bend, posAt, iters = 6, goal = .15)` returns `{ dir, dist, t, miss }`. Start with best = closest(dir) and gain 1. Up to iters times, while best.dist > goal: travelled = max(2, best.t · SPEED); side = best.miss with its part along best.dir removed; try unit(best.dir + side · gain / travelled); keep it if strictly nearer, otherwise gain *= .45.
- `solve(from, bend, posAt, spin = 0)`: n = unit(-from), a = unit(n × up), b = a × n. First refine (8 iterations) the direct direction to posAt(.8). Then, only while best.dist > .3, go through rings 0..2 and i 0..7: angle th = spin + i·π/4, width w = .26 + ring·.11, direction unit(n + a·cos(th)·w + b·sin(th)·w), refined with 8 iterations; keep the strictly nearest.
- `solveRound(from, bend, posAt, spin = 0)`: same n, a, b. For i = 0..2: th = spin + i·2.1, width .34, refine with 8 iterations, return the first with dist < .3. Otherwise return solve(...) with the same spin.
- `solveBehind(from, bend, posAt, rad, to, limit = .342, da = .006)`: every path lies in the plane of shooter, hole and target. n = unit(-from), p = posAt(.9), e = unit part of p at right angles to n (if shorter than 1e-3 use n × up, then unit).
  For side -1 then 1, scan a from .16 while a < .62, adding da: dir = n·cos(a) + e·sin(a)·side; c = contact(dir). It is usable when c exists and headOn(c.v, posAt(c.t), to(c.t)) <= limit. Collect neighbouring usable angles into runs; a run ends at an unusable angle or at the end of a side. The width of a run is its count · da. Return the middle entry (index floor(count/2)) of the widest run as `{ dir, t, width }`; the earlier run wins a tie; null when there is none.

## Inverse lens: where does a point appear on screen?
A light ray stays in one plane, so one 2D fan of rays from the camera answers it for all of 3D.
- `buildLens(R, N = 300, K = 220)`: a Float32Array table of N rows by K+1 columns holding 1/radius of ray i after sweeping the angle k·dpsi around the hole, dpsi = 2π/K. Launch angles A (Float32Array): π·(i/(N-1))^1.7.
  - Ray i starts at x = R, y = 0, velocity (-cos a, sin a), h2 = (R·sin a)². Column 0 is 1/R. psi starts at 0, k at 1.
  - Up to 3000 steps while k <= K: dt = r·.035 limited to .01..1.2, from the r before the step; add -1.5·h2/r⁵·dt times (x, y) to the velocity; then move; then the new r; psi grows by the signed angle from old to new position (atan2 of cross and dot).
  - After each step fill every column whose angle k·dpsi <= psi, interpolating 1/r linearly in psi between the old and new point (divide by 1 if psi did not change).
  - Stop when r < 1, remaining columns get 2. Stop when r > 90 and moving outward, remaining columns get 0. If neither happens the rest get 2, except the last ray (i = N-1), which gets 0.
  - Return `{ R, find(r, psi) }`. find: u = 1/r; kf = psi/dpsi limited to 0..K-1e-4; read rows by linear interpolation between columns; binary search lo = 0, hi = N-1 while hi - lo > 1 (middle value > u moves lo, otherwise hi); then interpolate A between lo and hi by (a-u)/(a-b), limited to 0..1, dividing by 1 if a equals b.
- `lensFor(R)`: cached buildLens for R rounded to the nearest quarter. When the cache already holds more than 80, clear it before adding.
- `seenDir(cam, p, image = 0)`: null if |p| < 1.01. n = E/R, ph = p/|p|, c = n·ph limited to -1..1, psi = acos(c). e = unit(ph - n·c), using cam.S if that is shorter than 1e-5; for image 1 negate e and use 2π - psi. a = lensFor(cam.R).find(|p|, psi). Result: -n·cos(a) + e·sin(a).
- `project(cam, p, image = 0)`: null if seenDir is null or its part along F is under .08; else [d·S/z·focal, d·U/z·focal].
