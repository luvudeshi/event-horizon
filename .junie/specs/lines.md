# Spec: src/lines.js

Written by Claude Code from the first version of the game. Junie writes the module from this page.

Glowing lines drawn into the HDR scene, and the fast lens they (and every other drawing module) use to find where a point of curved
space appears on the screen. Imports only `lensFor` from `./physics.js`. Exports exactly: `slopeFor`, `warmLenses`, `projectFast`, `Lines`.
Results must equal the first version to 1e-9 and the GL calls must be the same calls in the same order, so follow every constant,
comparison sign, order of steps and early stop exactly. All arithmetic is in doubles except where a Float32Array is named.

## 1. The ray equation
With u = 1/r and the sweep angle as variable, light obeys u'' = bend(u), where bend(u) = (1.5·u·u if u > 0, else 0) − u.
One **ray step** of size h from (u, v), v = u', is classic Runge–Kutta:
a1 = bend(u); v2 = v + a1·h/2; a2 = bend(u + v·h/2); v3 = v + a2·h/2; a3 = bend(u + v2·h/2); v4 = v + a3·h; a4 = bend(u + v3·h);
**w** = u + (v + 2·v2 + 2·v3 + v4)·h/6 is the new u; the new v is v + (a1 + 2·a2 + 2·a3 + a4)·h/6.
After computing w and BEFORE accepting it, two tests in this order: if w > 4 the ray is swallowed; else if u < 0 and w > u (u is the old value) the ray is long gone.

## 2. The table for any camera radius (private class `Orbits`)
Constants: N = 128 rays, K = 112 sweeps, DPSI = 2π/K, SIN = sin(DPSI), COL = K + 1 columns, REACH = 7.
Fields: `u` Float32Array(N·COL), `s` Float64Array(N), `R` 0, `used` 0, `near` = 64 (N >> 1; the lower ray of the bracket found last time; it is NOT reset by build).

`build(R)` sets R, returns this. u0 = 1/R. edge = sqrt(max(0, 4/27 − u0² + u0³)), times −1 if R < 1.5, times 1 otherwise.
For ray i = 0..N−1: slope s = edge + .02·sinh(REACH·(2i/(N−1) − 1)), stored in `s[i]`. Start with u = u0, v = s, column 0 = u0. Then K ray steps of
size DPSI, each writing the next column. Swallowed: this column and all later ones of this ray are 4, stop the ray.
Long gone: this column and all later ones are 0, stop the ray. The running u stays a double; only the stored copy is 32 bit.

`slope(u, psi)`: kf = min(psi/DPSI, K − 1e-4); k = integer part of kf; x = (kf − k)·DPSI; y = DPSI − x;
A = (y − y³/6)/SIN; B = (x − x³/6)/SIN. The value of ray m is at(m) = table[m][k]·A + table[m][k+1]·B.
lo = near, hi = lo + 1. If at(lo) >= u or at(hi) < u: lo = 0, hi = N − 1, and while hi − lo > 1 take m = (lo + hi) >> 1, at(m) < u moves lo to m, otherwise hi to m; then store near = lo.
p = at(lo), q = at(hi). f = (u − p)/(q − p) if q − p > 1e-9, else .5. f is NOT limited (it extrapolates beyond the last ray). Return s[lo] + (s[hi] − s[lo])·f.
This is called tens of thousands of times a frame: no allocation beyond a closure.

A pool of 4 Orbits with a clock (starts 0) and `last` (starts as pool[0]). `orbits(R)`: if last.R === R return last (clock untouched). Otherwise walk the pool in order:
the first one whose |o.R − R| < 1e-5·R gets used = ++clock, becomes last and is returned as it is (not rebuilt). Meanwhile track the one with the smallest `used`
(start with pool[0], replace only on strictly smaller). If none matched, that one gets used = ++clock, is rebuilt for R, becomes last and is returned.

## 3. `slopeFor(R, r, psi)`, one sight line without a table
u1 = 1/r. n = max(6, ceil(psi/.09)), h = psi/n. If psi < 1e-3 return (u1 − cos(psi)/R) / max(1e-6, sin(psi)).
end(s): start u = 1/R, v = s, take n ray steps of size h; swallowed → return 4 at once; long gone → return 0 at once; otherwise the final u.
lo = −40, hi = 40/min(1, psi). Exactly 34 times: m = (lo + hi)/2; end(m) < u1 → lo = m, else hi = m. Return (lo + hi)/2.

## 4. `warmLenses()`
The first call only: `lensFor(13)`, then `orbits(12.9)`. Always returns true.

## 5. `projectFast(cam, x, y, z, out, image = 0)`
Writes the screen position (units of half the view height) into out[0], out[1] and returns true; returns false and leaves `out` untouched when hidden or behind.
Four module variables remember how the last point sat: `sweep` (angle) and `sx, sy, sz` (side), all 0 at first.
1. R = cam.R; r = sqrt(x² + y² + z²). If not (r >= 1.01) (NaN included) return false; the module variables stay as they were.
2. n = cam.E / R; divide x, y, z by r. c = n·x limited to −1..1.
3. e = (x, y, z) − n·c, l its length. If l < 1e-5: e = cam.S and l its length. If image is truthy l = −l. Divide e by l.
4. psi = acos(c), or 2π − acos(c) for an image.
5. If R >= 6 and R·4 === Math.round(R·4): use the very table aiming uses: keep the last lensFor(R) in a module variable and ask for it again only when R changes; t = lens.find(r, psi); a = −cos t; b = sin t.
   Otherwise: s = orbits(R).slope(1/r, psi)·R; b = 1/sqrt(1 + s²); a = −s·b.
6. Set sweep = psi and sx, sy, sz = e. This happens BEFORE the next test, so also when that returns false.
7. d = n·a + e·b; w = d·F. If not (w >= .08) return false.
8. k = cam.focal / w; out[0] = (d·S)·k; out[1] = (d·U)·k; return true.
No allocation here. Lengths are plain Math.sqrt of the sum of squares (this runs tens of thousands of times a frame; Math.hypot is slower and rounds differently).

## 6. The class `Lines`
Private constants STRIDE = 16 floats per segment, PX = 1/540. Two private module-level scratch arrays `a = [0, 0]`, `b = [0, 0]` for projected points.

`constructor(gl)`: `data` = Float32Array(16·4096), `n` = 0 (segments), `cur` = null, `T` = 0; if gl is given, `init(gl)`.

`init(gl)` (also after a restored context), GL calls in exactly this order: set this.gl; this.prog = createProgram(); for the vertex then the fragment shader: createShader(type), shaderSource, compileShader, attachShader;
linkProgram; getProgramParameter(prog, LINK_STATUS): if falsy and not isContextLost(), throw an Error whose message is `lines: ` + the info logs of the attached shaders (getAttachedShaders, getShaderInfoLog) joined with '\n' between them + getProgramInfoLog(prog) directly after, with no newline before it.
this.uA = getUniformLocation(prog, 'Aspect'); this.uT = getUniformLocation(prog, 'T'); this.buf = createBuffer(); this.vao = createVertexArray(); bindVertexArray(vao);
for i 0..3: enableVertexAttribArray(i), vertexAttribDivisor(i, 1); bindVertexArray(null).

`begin(T = performance.now() / 1000)`: n = 0, cur = null, this.T = T.
`view(cam, aspect = cam.aspect)`: close(); set this.cam, this.aspect; set and return this.cur = `{ first: this.n, count: 0, aspect, lines: this }`.
`close()`: if cur, cur.count = n − cur.first. (cur stays.)

`push(ax, ay, bx, by, w0, w1, s0, s1, c, halo, a0, a1, dash, kind)`: one segment. Margin m = 2·w0 if kind > 1; 6·w0 if kind is another truthy value (1); otherwise 7.6·max(w0, w1). X = aspect + m, Y = 1 + m.
Drop it (return, nothing counted) if both ends have x > X, or both x < −X, or both y > Y, or both y < −Y, or if not (a0 + a1 > 0).
Otherwise it takes slot n and n goes up by one; if the slot does not fit in data, data becomes a new Float32Array of twice the length with the old contents copied.
The 16 floats: ax, ay, bx, by, w0, w1, s0, s1, c[0], c[1], c[2], halo, a0, a1, dash, kind.

### `path(pts, rgb, { width = 2, alpha = 1, fade = 0, dash = 0, flow = 2.2, image = 0, halo = 1, near = 0, step = .035 } = {})`
A smoothed polyline through curved space. Call the option `step` "fine" inside. N = pts.length. Return if N < 2 or not (alpha > 0).
gap = .7 if dash === true or dash has a truthy `length`; otherwise +dash, or 0 if that is falsy. run = flow/gap if gap, else 0. w = width·PX. tiny = max(.004, .4·w).

Pen state, local to the call: on = false; last drawn point x, y with its running length len, alpha al, width wd (all 0); side q (3 numbers) and sweep qs of the last projected point (all 0); a held point hx, hy, hl, ha, hw with flag held = false.

flush(): if held: push(x, y, hx, hy, wd, hw, len, hl, rgb, halo, al, ha, run, 0) and held = false. The pen itself does not move.

to(X, Y, Z, k, l): k is the fraction along the path, l the running length in beads.
 1. projectFast(cam, X, Y, Z, b, image). If false: flush(), on = false, return.
 2. f = 1 − k²·fade if fade > 0; (1 + (1 − k)·fade)² if fade < 0; else 1. A = alpha·f. d = hypot(b − (x, y)) (from the last DRAWN point, whether on or not).
 3. W = w, or when near is truthy w·(1 + near·(min(7, 7/max(.3, distance from (X, Y, Z) to cam.E)) − 1)).
 4. The image may hop to the other side of the hole: if on and qs > 1.5 and sweep > 1.5 and (side·q < .2 or d > .5): flush(), on = false. (side and sweep are the module variables just set by projectFast.)
 5. Always store q = side, qs = sweep.
 6. If on and d < tiny: remember the point as held (held = true; hx, hy = b; hl = l; ha = A; hw = W) and return.
 7. If on: push(x, y, b[0], b[1], wd, W, len, l, rgb, halo, al, A, run, 0).
 8. held = false (a held point is simply forgotten), on = true, the pen becomes b, l, A, W.

Main: p = pts[0]; was = projectFast(p into `a`, image); remember ax, ay = a; l = 0; to(p, 0, 0). For i = 1..N−1: q = pts[i]; ok = projectFast(q into `a`, image); step = |q − p| in space.
 m = min(12, ceil(hypot(a − (ax, ay))/fine)) if was and ok; 8 if only one of them; 1 if neither.
 If m > 1, for j = 1..m−1 with t = j/m: the Catmull-Rom point o·c0 + p·c1 + q·c2 + e·c3, where o = pts[max(0, i−2)], e = pts[min(N−1, i+1)],
 c0 = (−t³ + 2t² − t)/2, c1 = (3t³ − 5t² + 2)/2, c2 = (−3t³ + 4t² + t)/2, c3 = (t³ − t²)/2; call to(point, (i − 1 + t)/(N − 1), (l + step·t)/(gap or 1)).
 Then l += step; to(q, i/(N − 1), l/(gap or 1)); p = q; was = ok; ax, ay = a.
At the end flush().

### Others
`dot(p, rgb, size = 5, alpha = 1, image = 0)`: if projectFast(p into `a`, image) push(a, a (the same point twice), size·PX, size·PX, 0, 0, rgb, 1, alpha, alpha, 0, 1).
`streak(p, q, rgb, width = 2, alpha = 1)`: this.dash(p…, q…, rgb, width, alpha, .6).
`dash(px, py, pz, x, y, z, rgb, width, alpha, halo)`: a straight dash from tail p to head (x, y, z). Project the head into `a`; return if false. Remember its side h and back = (sweep > 1.5).
 Project the tail into `b`; if that is false, or back and h·side(tail) < .2, set b = a (copy the numbers). w = width·PX, D = a − b, d = its length, min = 1.4·w.
 If d < min: k = min/d if d > 1e-7, else 0; b[0] = a[0] − (D.x·k if k is not 0, else min); b[1] = a[1] − D.y·k. push(b, a, .6·w, w, 0, 0, rgb, halo, .08·alpha, alpha, 0, 0).
`end()`: close(), cur = null; return if n is 0; bindBuffer(ARRAY_BUFFER, buf); bufferData(ARRAY_BUFFER, data, STREAM_DRAW, 0, n·16) (this five-argument form); bindBuffer(ARRAY_BUFFER, null).
`draw(h)`: return if h is missing or h.count is 0. In this order: useProgram(prog); uniform1f(uA, h.aspect); uniform1f(uT, this.T % 1000); bindVertexArray(vao); bindBuffer(ARRAY_BUFFER, buf);
 for i 0..3 vertexAttribPointer(i, 4, FLOAT, false, 64, (h.first·16 + i·4)·4); enable(BLEND); blendEquation(FUNC_ADD); blendFuncSeparate(ONE, ONE_MINUS_SRC_ALPHA, ZERO, ONE); drawArraysInstanced(TRIANGLE_STRIP, 0, 4, h.count);
 disable(BLEND); bindBuffer(ARRAY_BUFFER, null); bindVertexArray(null).

## 7. Vertex shader (GLSL ES 3.00, `#version 300 es` on the very first line, highp float)
Inputs vec4 at locations 0..3: P (both ends), W (w0, w1, s0, s1), C (rgb, halo), A (a0, a1, dash, kind). Uniform float Aspect. Outputs: vec2 v (smooth: position along and across the segment), flat float L, flat vec4 fW, fC, fA (copies of W, C, A).
Corner c = (gl_VertexID & 1, gl_VertexID >> 1)·2 − 1. d = P.zw − P.xy, L = length(d); d = d/L if L > 1e-6, else (1, 0); then if L < 1e-6, L = 1e-6.
w = max(W.x, W.y). pad = 1.1·w + .004 if A.w > 1.5; else 6·w if A.w > .5; else max(w·(7.6 if C.w > 0, else 1.5), .007).
v = (−pad if c.x < 0 else L + pad, c.y·pad). p = P.xy + d·v.x + (−d.y, d.x)·v.y. gl_Position = (p.x/Aspect, p.y, 0, 1).

## 8. Fragment shader (same header, uniform float T, output vec4 o, premultiplied light in rgb and cover in alpha)
smoothstep, step, fract, mix, clamp are GLSL's; smoothstep(e0, e1, x) with e0 > e1 is meant literally as ((x − e0)/(e1 − e0) limited to 0..1, then 3t² − 2t³).
Write K for the kind (fA.w).

**erf(x)** on a vec4: a = |x|; q = 1 + a(.278393 + a(.230389 + a(.000972 + a·.078108))); q to the 4th power; sign(x)·(1 − 1/q).

**K > 1.5: a solid sliver** (2 splinter of glass, 3 feather). x = v.x/L; y = v.y/fW.x; px = max(length(dFdx(v.y), dFdy(v.y)), 1e-5); g = fC.rgb; m = .97.
- Splinter (K < 2.5): h = min(x/.32, (1 − x)/.68); s = 1.25 if y > 0, else .5.
- Feather: first y −= fW.w·(x − .35)²·2.4; a = |y|. h = .07 if x < .16, else max(0, sin(3.1416·clamp((x − .16)/.84, 0, 1)^.72))^.75; then h *= 1 − .3·step(.8, fract(7x + .9a + fW.z)).
  s = (.45 + .65x)·(.82 + .3·sin((34x − 13a)·1.6)). g = mix(g, (1, .93, .8)·max(g.r, g.g, g.b), smoothstep(.13 + px/fW.x, .04, a)·.85). m = .95.
- Both: e = (h − |y|)·fW.x/px. c = clamp(e + .5, 0, 1)·min(1, 1.4·fW.x/px)·step(0, x)·step(x, 1). Discard if c <= 0.
  g = g·(s + .7·exp(−.55·max(e, 0))·step(K, 2.5)) + (1, .95, .85)·fC.w·(.25 + .75·smoothstep(0, .8, h − |y|)) (y is the curled one for a feather).
  o = (min(g·fA.x, 60)·c, c·m·min(1, 1.5·fA.x)); return.

For the rest: col = fC.rgb, M = its largest component, hot = mix(col, (M, M, M), .28).

**K > .5: a glowing point.** d = length(v)/fW.x; e = max(0, 1 − d²/36). o.rgb = min((hot·exp(−2.2d²) + col·.34·exp(−1.25d)·e²)·fA.x, 60); o.a = .75·exp(−.8d²)·min(1, fA.x). return.

**K 0: a line**, the integral of a gaussian spot swept along the segment. px = length(dFdx(v.x), dFdy(v.x)); t = clamp(v.x/L, 0, 1); w = mix(fW.x, fW.y, t); s = .425·w; c = max(s, .6·px); h = 2.5·w (from w, not from c).
E = .5·erf(.7071·(v.x/c, (v.x − L)/c, v.x/h, (v.x − L)/h)).
core = (E.x − E.y)·exp(−.5·v.y²/c²)·s/c. halo = (E.z − E.w)·exp(−.5·v.y²/h²)·fC.w·.13 if fC.w > 0, else 0. m = 1.
If fA.z > 0 (running beads): f = fract(mix(fW.z, fW.w, v.x/L) − T·fA.z) − .5 (v.x/L not limited here); m = mix(.45 + 4.2·exp(−52f²), 1.5, smoothstep(.12, .35, |fW.w − fW.z|/L·px)).
al = mix(fA.x, fA.y, t); k = max(2.1·s, px).
o.rgb = min((hot·core + col·halo)·m·al, 60). o.a = .88·(E.z − E.w)·exp(−.5·v.y²/k²)·min(1, 1.2·al).

## Notes for the writer
Keep it compact and commented like the rest of the project: say why, not what. Nothing here may touch audio, the DOM (beyond the gl it is given) or the rules.
