# Spec: src/glass.js

Written by Claude Code from the first version of the game. Junie writes the module from this page.

Flat pieces of glass drawn straight into the HDR picture, so that they bloom with everything else. Two kinds: panes that letters are cut from, and tall windows with their tracery.
One export: the class `Glass`. One import: `projectFast` from `./lines.js` (signature `projectFast(cam, x, y, z, out, image = 0)`, writes out[0], out[1] and returns true, or returns false).
The buffer contents, the order of WebGL calls and the pixels must equal the first version. Every number below matters.

## Notation for the shader formulas
Plain mathematics; all values are GLSL highp floats. `S(e0, e1, x)` is GLSL smoothstep with exactly those edges in that order. Often e0 > e1: keep that order, it makes a falling step. `mix`, `step`, `clamp`, `fract`, `floor`, `mod`, `atan(y, x)`, `length`, `exp`, `pow`, `fwidth` are the GLSL functions. Triples in brackets are colours. Products are written with ·.

## One vertex: 14 floats
| attribute location | floats | meaning |
|---|---|---|
| 0 | 2 | place on the screen, x and y in half view heights |
| 1 | 4 | e: coordinates inside the piece |
| 2 | 4 | c: colour and light |
| 3 | 4 | k: constants of the piece |

Vertex program (`#version 300 es`, highp float): one uniform float `Aspect`; position = (x / Aspect, y, 0, 1); e and c go on smoothly interpolated, k goes on `flat`.

## Fragment program
`#version 300 es`, highp float, uniform float `T` (seconds), one vec4 output. Colour is premultiplied light, alpha is how much is covered. Do not name anything with a reserved word. Compute `fwidth` before any discard, where it is used below.

Helpers:
- h(p), hash of a vec2: p = fract(p · (123.34, 456.21)) by component; then p = p + dot(p, p + 45.32) (the scalar is added to both); result fract(p.x · p.y).
- n2(p), smooth noise: i = floor(p), f = fract(p), f = f·f·(3 - 2f); mix(mix(h(i), h(i+(1,0)), f.x), mix(h(i+(0,1)), h(i+(1,1)), f.x), f.y).
- arch(x, y, w, H, t), distance inside a pointed arch standing on y = 0, half width w, height H, pointed part t high: R = (w² + t²)/(2w), s = H - t, x = |x|; d = w - x if y < s, else R - length(x + R - w, y - s); result min(d, y).

### Kind 0 (k.x < .5): a pane cut like a chisel stroke
e holds the distances to its four edges. k.y is the angle of the cut, k.z how solid it is, k.w its seed.
1. a = min(e.x, e.y); b = min(e.z, e.w); px = max(fwidth(e.x) + fwidth(e.z), 1e-4)·.6; D = min(a, b - .006); cov = S(0, 1.4px, D). Discard if cov <= 0.
2. side = S(-2px, 2px, e.x - e.y); up = cos(k.y); s = mix(.5 + .5up, .5 - .5up, side).
3. rim = S(.022 + px, 0, a). st = .8 + .4·h(k.w, 3) + .25·(n2(e.z·9, k.w) - .5).
4. g = c.rgb · mix([.42, .13, .04], [1.5, 1.6, 1.7], s²) · st · (.85 + .5·S(0, .09, a)) + [1, .85, .6]·rim·.25·dot(c.rgb, [.34, .34, .34]).
5. Output rgb = g·cov·c.a, alpha = cov·min(c.a·1.2, 1)·k.z. Finished.

### Any other kind: a window
x = e.x (glass stands in -1..1), y = e.y (0 at the foot), H = e.z the height, e.w the lit share 0..1 from the foot up. k.y style, k.z seed, k.w warmth. A = c.rgb is the glass colour, c.a the light.

px = max(fwidth(y), 1e-4); D = arch(x, y, 1, H, 1.45). Discard if D < -.55.

**The threshold, when y < 0** (two worn steps with the window's light on them):
a1 = min(1.2 - |x|, min(y + .17, -y)); a2 = min(1.42 - |x|, min(y + .4, -.17 - y)); q = max(a1, a2); top = -y if a1 > a2, else -.17 - y; in0 = S(0, 1.5px, q). Discard if in0 <= 0.
s = [1, .66, .3]·(.02 + .05·n2(x·5 + k.z, y·22)) + (A + [.25, .16, .06])·(1.1·S(.05 + px, 0, top) + .28·e^(-9top))·(1.15 - .6|x|).
Output rgb = s·c.a·in0, alpha = in0·clamp(c.a·3, 0, 1). Finished.

**The tracery.** M = .13 is the moulding, I = 1 - M = .87, y1 = y - M, rh = .62. Start with: gi (distance inside the present light) = D - M, bars = 1, id = 0, hs = 0 (a hash per pane), cs = 0 (a colour shift), dk = 1 (darkening), open = 0.

"Outer light" below means arch(x, y1, I - .02, H - M·m, 1.35), with m given each time.

- **Style 0 (k.y < .5), diamond panes.** gi = outer light with m = 2. q = (y1 + 1.05x, y1 - 1.05x)/1.9. f = |fract(q) - .5| by component. hs = h(floor(q) + k.z). bars = S(0, 1.5px + .02, (.5 - max(f.x, f.y))·1.3 - .035). cs = .7·h(floor(q.yx) + 7) (components swapped).
- **Style 5 (k.y > 4.5), blown open.** gi = outer light with m = 2. s = 1.9·y1 + (0 if x < 0, else 7.3). t = 1 - 2·|fract(s) - .5|. open = S(0, .03 + px, gi - .03 - (.1 + .42·h(floor(s), k.z))·t). hs = .6·h(floor(s), 2). bars stays 1.
- **Every other style** picks gi and id from one of three forms, then all three share the cross bars.
  - *Style 4 (k.y > 3.5), names: a plain field, above it twin heads and a round.* yt = 1.5. If y1 < yt: gi = min(min(I - .03 - |x|, y1), yt - y1 - .03), id = 4. Else: y2 = y1 - yt; h2 = H - M - yt; i2 = arch(|x| - I·.5, y2, I·.5 - .035, h2 - .42, .62); oc = .21 - length(x, y2 - h2 + .44); id = (1 if x < 0 else 2) when i2 > oc, otherwise 3; gi = max(i2, oc). In both cases then gi = min(gi, outer light with m = 1.6).
  - *Style 3 (k.y > 2.5), the great door: three lights under a rose of six petals.* r = (x, y - (H - 1.16)) (uses y, not y1). an = atan(r.y, r.x) + .5236; s = floor(an/1.0472 + .5)·1.0472; ro = length(r); p = ro·(cos(an - s), sin(an - s)); pe = .155 - length((p - (.3, 0))·(.82, 1)); ce = .1 - ro; sx = 0 if |x| < .29, else sign(x). i2 = arch(x - .58sx, y1, .258, H - (1.86 if sx is 0, else 1.72), .5), then i2 = min(i2, ro - .5). oc = max(pe, ce). id = sx + 2 when i2 > oc; else 9 when ce > pe; else 5 + mod(2s, 4). gi = max(i2, oc). cs = .5 if id > 4, else 0.
  - *Styles 1 and 2, two lancets and a round.* in2 = arch(|x| - I·.5, y1, I·.5 - .035, H - 1.18, .75); oc = .3 - length(x, y - (H - 1)); id = (1 if x < 0 else 2) when in2 > oc, otherwise 3; gi = max(in2, oc).
  - *Shared.* sl = h(id, k.z); y3 = y1/rh + .6·sl + x·(sl - .5)·.5; row = floor(y3); yb = (.5 - |fract(y3) - .5|)·rh; bars = S(0, 1.5px + .012, yb - .016); hs = h(row + 13·id, k.z). Then, if id > 2.5 or k.y > 3.5: bars = 1, and additionally if id is between 3.5 and 4.5 (both strict): hs = .62.

**The glass between the lights**, only when .5 < k.y < 4.5: g2 = min(outer light with m = 1.6, -gi - .035). If g2 > 0: gi = g2, bars = 1, hs = .3, cs = .95 for style 3 (2.5 < k.y < 3.5) and .35 otherwise, dk = .42 if k.y > 2.5, else .55.

**Light through it.**
1. in1 = S(0, 1.6px, gi - .012)·bars. fy = clamp(y/H, 0, 1). lit = S(-.012 - px, .012 + px, e.w - fy).
2. fl = .6·n2(2x + 7k.z, 1.4y - .6T) + .4·n2(6x, 4y - 1.3T + k.z). streak = .7 + .6·n2(14x + 3k.z, 1.1y).
3. A = mix(A, A·[1.15, .55, .5] + [.02, 0, .03], (hs - .5)·.7·step(.5, hs) + .6·cs). The mix amount is not limited. From here on A is this new colour.
4. deep = A·A·1.1. g = mix(deep, A, clamp(1.5·fl, 0, 1)) · (.5 + .9hs) · (.72 + .45·S(0, .22, gi)) · streak · (.55 + 1.1fl).
5. g += mix(A, [1, .8, .5], .35)·k.w·(1 - fy)^1.5·(.35 + .8fl).
6. One factor first, then g once: k6 = (mix(.045, 1, lit)·c.a)·dk is a single float, multiplied together from left to right before g is touched; then g = g·k6. In GLSL this is the compound assignment `*=` with the whole product on its right side. Multiplying g by the three factors one after another rounds differently and moves a few pixels by one level.
7. The bright line at the height it is lit to: g += A·S(.06, 0, |e.w - fy|)·step(fy, e.w + .001)·c.a·.8·step(.002, e.w)·step(e.w, .995).
8. Only when k.y > 4.5: f = .65·n2(3x + k.z, 1.1y - 2.6T) + .35·n2(9x, 3y - 5T); fire = mix([1, .36, .06], [1, .8, .42], S(.25, .75, f + .25(1 - |x|)))·(.55 + 1.1f); g = mix(g·.55, fire·c.a·mix(.07, 1, lit), open).

**The moulding and the output.**
- inside = S(0, 1.6px, D). mould = S(0, .04, D)·S(M + .02, M - .03, D).
- gilt = [1, .66, .28]·(.05 + .5·S(.03, .07, D)·S(.1, .07, D)·(.35 + .65·S(.2H, H, y))·c.a).
- col = (g·in1 + gilt·mould·(1 - in1))·min(1, 7c.a). outer = e^(-7·max(-D, 0))·(1 - inside).
- Output rgb = col·inside + A·outer·.09·c.a·lit·step(.02, y); alpha = inside·mix(.94, .86, in1)·clamp(3c.a, 0, 1).

## Class Glass
State: `data` Float32Array of 14 · 65536, `n` the number of vertices written this frame, `gl`, `p` the program, `uA` and `uT` the uniform locations of `Aspect` and `T`, `b` the buffer, `vao`, `T`, `open` (the view being filled, or null), `cam`, `aspect`.
One module-level two-element array is shared as the output of projectFast.

- `constructor(gl)`: make data, n = 0, then call `init(gl)`.
- `init(gl)` (also called again after a lost context), calls in this order: createProgram; for the vertex then the fragment program: createShader, shaderSource, compileShader, attachShader; linkProgram; getProgramParameter LINK_STATUS, and when it failed throw an Error whose message is `glass: ` followed by the info logs of the attached shaders joined with newlines; getUniformLocation `Aspect`, then `T`; createBuffer; createVertexArray; bindVertexArray(vao); bindBuffer(ARRAY_BUFFER, b); for each attribute 0..3 in turn enableVertexAttribArray(i), then vertexAttribPointer(i, size, FLOAT, false, 56, byte offset) with sizes 2, 4, 4, 4 and byte offsets 0, 8, 24, 40; bindVertexArray(null); bindBuffer(ARRAY_BUFFER, null).
- `begin(T)`: n = 0, remember T, open = null.
- `view(cam, aspect)`: call shut(); remember cam and aspect; open = a new handle `{ first: n, count: 0, aspect, draw }`, where `draw()` takes no arguments and calls this glass's draw with the handle. Return the handle.
- `shut()`: if a handle is open, its count = n - its first. Then open = null.
- `v(p, e, c, k)`: append one vertex: p[0], p[1], then the four numbers each of e, c and k. If it would not fit (index + 14 > data.length) first replace data by an array twice as long holding the same contents.
- `end()`: shut(); bindBuffer(ARRAY_BUFFER, b); bufferData(ARRAY_BUFFER, data, STREAM_DRAW, 0, n·14) (the WebGL 2 form with offset and length); bindBuffer(ARRAY_BUFFER, null).
- `draw(h)`: nothing at all when h.count is 0. Otherwise in this order: useProgram(p); uniform1f(uA, h.aspect); uniform1f(uT, T); bindVertexArray(vao); enable(BLEND); blendEquation(FUNC_ADD); blendFuncSeparate(ONE, ONE_MINUS_SRC_ALPHA, ZERO, ONE); drawArrays(TRIANGLES, h.first, h.count); disable(BLEND); bindVertexArray(null).

### pane(P, place, col, alpha, { flat = false, image = 0, solid = 1, cut = 3 } = {})
One letter pane. P has `q` = [a, b, c, d] (four corners, each [x, y]), `len` and `n` (its seed). `place(x, y)` gives a point `[x, y, z]` in space, or with flat a point on the screen. `col` is a colour `[r, g, b]` or a function (x, y) → colour.

1. Rows: nu = 1 if flat, else max(1, ceil(P.len · cut · 2.4)). nv = 1 if flat, else 2 if cut > 2, else 1.
2. For i = 0..nu and, inside it, j = 0..nv: u = i/nu, v = j/nv. The point X, for each of its two coordinates: (a(1 - v) + b·v)(1 - u) + (d(1 - v) + c·v)·u. (So u runs from the edge a-b to the edge d-c.) Call place(X.x, X.y) once. Unless flat, send the result through projectFast(this.cam, x, y, z, shared, image): copy the two numbers, or note the grid point as missing if it returned false.
   For a grid point that is not missing keep: its screen place; its colour `[...col(X.x, X.y), alpha]` if col is a function (called after place, only for points not missing); and e = [|dist(a, d)|, |dist(b, c)|, |dist(a, b)|, |dist(d, c)|], where dist(p, q) = ((q.x - p.x)(X.y - p.y) - (q.y - p.y)(X.x - p.x)) / L and L = hypot(q - p), or 1 when that is 0.
3. k = [0, atan2(d.y - a.y, d.x - a.x) - .7, solid, P.n]. For a plain colour c = [r, g, b, alpha].
4. big = .12 if not flat and cut > 2, else .5. Two places are "far" apart when they differ by more than big in x or in y: a pane torn apart by the lens is left out, never stretched into a slab.
5. For i = 0..nu-1, j = 0..nv-1: A = point (i, j), B = (i, j+1), D = (i+1, j), E = (i+1, j+1). Skip the cell if any is missing, or if A-E, B-D or A-B are far. Otherwise append six vertices in the order A, B, D, B, E, D, each with its own place and e, the plain colour or the point's own, and k.

### window(x, y, w, h, col, { fill = 1, light = 1, style = 1, seed = 1, warm = 0, place = null } = {})
A window on the screen (units of half view heights) standing on (x, y), half width w, height h.
Return at once if light < .004. H = h/w, m = .5, k = [1, style, seed, warm], c = [...col, light].
A corner (u, v) is the screen place (x + u·w, y + v·w) with e = [u, v, H, fill]. When `place` is given, the place is instead place(that x, that y) = [X, Y, Z] sent through projectFast(this.cam, X, Y, Z, shared) (no image argument), or [9, 9] if that returns false.
Strips: n = 8 with `place`, else 1. For i = 0..n-1: lo = -m + (H + 2m)·i/n, hi = -m + (H + 2m)·(i+1)/n; append the corners (-1-m, lo), (1+m, lo), (-1-m, hi), (1+m, lo), (1+m, hi), (-1-m, hi), in that order.
