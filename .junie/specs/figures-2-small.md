# Spec: src/figures.js, page 2 of 6: the shapes of the small things

Written by Claude Code from the first version of the game. Junie writes the module from this page. Read page 1 (`figures-1-tools.md`) first for the notation and the tools.

`vec4 map(int ty, vec3 p)`: start with h = (1000, 0, 0, 0) and a float `id`; then one chain of if / else if on ty; return h. "Add (d, m, u, w)" means `take(h, vec4(d, m, u, w))`; the order of the adds matters only for ties, keep it. This page gives kinds 0 to 4. Kinds 6 and 7 and the last branch (every other number, the seraph) are on page 3.

## Kind 0, drifter: a small gilded wheel within a wheel
1. q = p. yz pair turned by rot(.3); then xz pair by rot(.72 + .24·sin(.8gPh)); then xy pair by rot(.95gPh).
2. Add (band(q, .95, .055, .1), 1, 0, 0).
3. e = petal(q.xy, 8, id). Add (length(e.x, e.y - .96, q.z) - .17, 3, 0, id).
4. q = p again. xz pair by rot(.32·sin(.7gPh)); then xy by rot(-1.1gPh); then yz by rot(.2·cos(.7gPh)).
5. Add (band(q, .7, .045, .06), 1, 0, 0).
6. r = length(q.xy). Add (max(r - .68, |q.z| - .02)·.9, 6, q.x, q.y).
7. Add (length(q) - .23, 3, .3, 20).

## Kind 1, volatile: a cracked censer of coals swinging on its chains
1. q = p. q.y -= 1. xy pair by rot(.26·sin(1.7gPh)); then yz by rot(.16·sin(1.1gPh + 1)). q.y += 1.
2. b = q - (0, -.16, 0). r = length(b·(1, 1.08, 1)). Add ((r - .74)·.9, 5, atan(b.z, b.x), b.y).
3. s = (b.x, b.z, b.y). Add (band(s - (0, 0, .1), .75, .03, .06), 1, 0, 0).
4. Add (max(length(b.xz) - .2 - .35·sat(-b.y - .74), |b.y + .84| - .11), 1, 0, 0).
5. c = length(b.xz) - .36·sat((1.02 - b.y)·1.3). Add (max(.8c, |b.y - .78| - .22), 1, 0, 0).
6. Three chains by folding: a = atan(b.z, b.x), k = TAU/3, a = (fract(a/k + .5) - .5)·k, g = (length(b.xz)·cos a, b.y, length(b.xz)·sin a). Add (cap(g, (.73, .14, 0), (.02, 1.26, 0), .035 + .018·sin²(42·b.y)), 1, 0, 0).
7. Add (torus(b - (0, 1.36, 0), .13, .045), 1, 0, 0).

## Kind 2, warden: six wings are its shield; torn away they leave stumps and a bare burning heart
o = .35 + .65gA. fl = .05·sin(2.1gPh). q = p with q.x = |q.x|.
For i = 0, 1, 2 (f = float(i)):
1. a = base + fl·(1.6 if i is 1, else .6); base = mix(.03, .04, o), mix(.3, .92, o), mix(2.72, 2.3, o) for i = 0, 1, 2.
2. sp = mix(.2, end, o), end = .52, .7, .62. L = 1.4, 1.36, 1.22.
3. w = q - (.06, y, .05 - .05f + (.1 if i is 1, else 0)), y = .1, .03, -.08.
4. xy pair of w by rot(-a); then xz pair by rot(mix(.9, .1, o)·(1 if i is 1, else .6)).
5. take(h, fan(w, L, sp, 7, .092, .24, .42, 20f)).
6. take(h, fan(w - (0, 0, .055), .52L, .96sp, 6, .085, .3, .3, 20f + 10)).

After the loop: add (length((p - (0, .02, .12))·(1.25, .9, 1)) - .23 - .14gB, 3, .1, 30).

## Kind 3, comet: a flung halo
1. Add (band(p, .74, .05, .03), 9, 0, 0).
2. q = p, xy pair by rot(1.5gPh). e = petal(q.xy, 44, id). hl = .12 + .36·hash1(id + 3)·(.5 + .5·mod(id, 2)). w = .03·(1 - sat((e.y - .78)/hl)). b = (|e.x| - w, |q.z| - .012). Add (max(max(b.x, b.y), |e.y - 1| - .24), 9, 1, 0).
3. Add (torus(p, .56, .02), 1, 0, 0) with p itself.

## Kind 4, diver: one that falls, burning, head down, two long wings swept back and torn
1. q = p. q.x *= 1 + .35gA. q.y *= 1.06 - .2gA. q.y -= .38. xz pair by rot(.3·sin(1.5gPh)).
2. v = clamp((q.y + 1.32)/1.75, 0, 1). rr = .2·v^.7·(1 - v)·2.1 + .004. Add ((length(q.x, max(|q.y + .445| - .875, 0), 1.15·q.z) - rr)·.72, 8, q.y, 0).
3. q.x = |q.x|. Then q.x += (.05·sin(7gPh - 3q.y) + .03·sin(11gPh + 5q.y))·sat(q.y + .3).
4. w = q - (.04, -.74, -.02). xy pair by rot(-.56). w.x = -w.x. w.x -= .05·w.y². xz pair by rot(-.18).
5. take(h, fan(w, 1.9, .36, 6, .085, -.03, .6, 0)). Then w.z -= .055, and take(h, fan(w, 1.05, .36, 5, .07, -.05, .5, 10)).
6. w = q - (.03, -.05, -.04). xy pair by rot(-.07). take(h, blade(w, 1.35, .07, -.03, 18)).
