# Spec: src/shaders.js

Written by Claude Code from the first version of the game. Junie writes the module from this page.

All GLSL programs of the game, as exported JavaScript strings (one is a function returning a string). WebGL 2, GLSL ES 3.00.
The pictures must equal the first version to within one step of 255, and most of them feed noise and hash functions that turn a tiny change into a different picture. So: every constant exactly as given, every formula in the order given, no "improvements", no reordering of hash inputs, no dropped terms.

## 0. Conventions of this page
- `S(a, b, x)` is GLSL `smoothstep(a, b, x)` with the edges in exactly that order. Often a > b, on purpose: the ramp then falls. Never swap them or rewrite as 1 - …
- `mix`, `step`, `fract`, `mod`, `clamp`, `floor`, `pow`, `exp`, `length`, `dot`, `cross`, `normalize`, `sign`, `reflect` are the GLSL functions. `step(edge, x)` is 1 when x >= edge.
- `sat(x)` limits x to 0..1. |x| is `abs`. x² means x·x (multiplied out, never `pow`, because `pow` of a negative number is undefined). `pow` appears only where this page writes pow or a power that is not a whole number.
- "If c then a, else b" with constant values is the ternary operator.
- `v3(a)` is a vec3 with three equal parts. A letter triple such as `.rgb` is the usual swizzle.
- Colours are linear light. Local variable names are Junie's choice. Names in `code type` for functions, uniforms, constants and globals are fixed: other modules and the comparison use them.
- GLSL ES 3.00 rules that bite here: write float literals with a dot, convert ints with `float(...)`, no implicit int to float.

- **The shape of a statement matters too.** Light that circles close to the hole magnifies the last bit of a float into a different pixel, and the graphics compiler rounds a sum differently when it is stored in a variable first, repeated, or put under another condition. Where this page says "one expression", "one variable" or gives an if / else if chain, write exactly that shape.

### Exports of the module
`VS`, `BAKE_SKY`, `BAKE_DISC`, `scene(flags)`, `DOWN`, `UP`, `STREAK`, `FINAL`. It imports `FIGURES` from `./figures.js` (a GLSL string). Nothing else is exported.

Every fragment program begins with `#version 300 es` as the very first characters of the string, then `precision highp float; precision highp int; precision highp samplerCube;`. Keep this in one shared string `HEAD`. Every fragment program has the output `out vec4 o`.

`VS` is the vertex program (also starting with `#version 300 es`): attribute `in vec2 p`, position (p, 0, 1).

Order of a frame, for the comment at the top of the file: SCENE (one curved light ray for each pixel), glowing lines from other modules, DOWN and UP (bloom pyramid), STREAK, FINAL. BAKE_SKY and BAKE_DISC run once at start and hold the expensive noise, so the ray pass only does lookups.

## 1. Shared noise
Two shared strings, `NOISE` (h3, h33, n3) and `FBM` (fbm, ridge).

- `float h3(vec3 p)`: p = fract(p · .1031). Then add to every part of p the scalar dot(p, p.zyx + 31.32). Return fract((p.x + p.y) · p.z).
- `vec3 h33(vec3 p)`: p = fract(p · (.1031, .1030, .0973)). Then add to every part the scalar dot(p, p.yxz + 33.33). Return fract((p.xxy + p.yxx) · p.zyx), part by part.
- `float n3(vec3 p)`: value noise. i = floor(p), f = fract(p), f smoothed as f·f·(3 - 2f). Take h3 at the eight corners i + (0 or 1, 0 or 1, 0 or 1), blend along x, then y, then z with f.x, f.y, f.z. Written as one nested expression, mix(mix(mix(h3, h3, f.x), mix(h3, h3, f.x), f.y), mix(mix(h3, h3, f.x), mix(h3, h3, f.x), f.y), f.z), returned directly, with no variables for the corners; the corner (0, 0, 0) is h3(i) and the corner (1, 1, 1) is h3(i + 1.).
- `float fbm(vec3 p, int n)`: weight a = .5, sum s = 0, total t = 0. n times: s += a·n3(p); t += a; a *= .53; p = p.zxy · 2.03 + (17.1, 3.7, 9.2). Return s / t.
- `float ridge(vec3 p, int n)`: the same loop with r = 1 - |2·n3(p) - 1|, s += a·r·r, t += a, a *= .5, p = p.zxy · 2.07 + (5.3, 11.9, 2.1). Return s / t.

## 2. BAKE_SKY: the deep sky, one cube face at a time
HEAD, output, uniforms `vec2 P; vec3 X, Y, Z;`, then NOISE and FBM. Output channels: r galactic band, g and b two coloured gas fields, a star density.

u = gl_FragCoord.xy · P · 2 - 1. d = normalize(Z + X·u.x + Y·u.y).

1. Warp w = (fbm(d·2.1 + 3, 5), fbm(d·2.1 + 31, 5), fbm(d·2.1 + 67, 5)) - .5. (Adding a number to a vector adds it to every part, here and below.)
2. Galactic pole G = normalize(.42, .86, -.3). lat = dot(d, G) + w.x·.22. core = pow(max(0, dot(d, normalize(cross(G, (.2, .3, 1))))), 3).
3. band = exp(-lat·lat·22). body = fbm(d·5 + w·3, 7).
4. lane = ridge(d·3.4 + w·2.6 + 9, 7). dust = S(.42, .78, lane) · exp(-lat·lat·60).
5. glow = band · (.25 + 1.5·S(.25, .8, body)) · (1 + .9·core), then multiplied by (1 - .93·dust).
6. A = S(.42, .86, fbm(d·1.7 + w·2.2 + 21, 6)) · (.35 + .95·ridge(d·4.2 + w·3, 6)), then multiplied by (1 - .6·dust).
7. B = S(.45, .85, fbm(d·1.4 + w·2.8 + 55, 6)) · (.3 + ridge(d·3.1 + w·4 + 7, 6)).
8. o = (glow, A·A·1.6, B·B·1.6, band·(1 - dust)·(.4 + body)).

## 3. BAKE_DISC: gas in (angle, radius)
HEAD, output, uniform `vec2 P`, NOISE, FBM. Channels: r long filaments, g broad clouds, b rare knots, a fine eddies. It wraps in angle because the noise is read on a cylinder: `vec3 cyl(float t, float r, float fa, float fr)` = (cos(t)·fa, sin(t)·fa, r·fr).

u = gl_FragCoord.xy · P. t = u.x · 6.2831853. r = u.y · 6.5.

1. w = fbm(cyl(t, r, 1.6, .9), 4) - .5. q = t + w·.55.
2. s = 0, a = .5, z = 0, fa = 2.2, fr = 4.2. Six times, i = 0..5: n = n3(cyl(q, r + w·.5, fa, fr) + i·13.7); s += a · mix(n, 1 - |2n - 1|, .45); z += a; a *= .62; fa *= 1.75; fr *= 1.95.
3. cloud = fbm(cyl(q, r, 2.1, 1.1) + 40, 5). knot = fbm(cyl(t, r, 5, 2.2) + 80, 3) (note t, not q). ed = ridge(cyl(q, r, 16, 5) + (0, 0, w·4), 5).
4. o = (S(.22, .84, s/z), S(.25, .75, cloud), S(.62, .8, knot), ed).

## 4. DOWN, UP, STREAK: bloom
All three: HEAD, output, `uniform sampler2D A`, u = gl_FragCoord.xy · P.

**DOWN**, uniforms `vec2 P, Q; float First;`. A helper `vec3 s(vec2 u)` reads and prepares ONE sample, and all 13 taps go through it: it reads A.rgb limited to at most 30 in each part, and, inside the helper and so for every tap, when First > 0: l = largest of the three parts; multiply the colour by (S(.25, 1.5, l)·.94 + .06); then divide it by (1 + l·.04), with the same l as before.
The 13-tap reduction, offsets in units of Q: centre weight .125; the four corners (±1, ±1) weight .125 each; the four points (±2, 0), (0, ±2) weight .0625 each; the four corners (±2, ±2) weight .03125 each. o = (sum, 1). Added up in exactly two statements: first a = centre·.125 + ((-1,-1) + (1,-1) + (-1,1) + (1,1))·.125; then a += ((-2,0) + (2,0) + (0,2) + (0,-2))·.0625 + ((-2,-2) + (2,-2) + (-2,2) + (2,2))·.03125, the taps in this order.

**UP**, uniforms `vec2 P, Q; float K;`. Tent: centre weight 4, four corners u ± Q (all sign combinations) weight 1, four sides (±Q.x, 0), (0, ±Q.y) weight 2. o = (sum / 16 · K, 1).

**STREAK**, uniforms `vec2 P; float W, Cut;`. For i = -7..7: g = exp(-|i|·.33); s = A.rgb at u + (P.x·W·i, 0); l = largest part of s; s *= mix(1, S(1.6, 4.5, l), Cut); c += s·g; z += g. o = (c/z, 1). It smears only the brightest points sideways, like an anamorphic lens.

## 5. FINAL: from light to the finished picture
HEAD, output, uniforms `sampler2D A, B, C, D; vec2 P, At, Sun, Px; vec4 Vw; float T, Hurt, Shock, Dim, Rush, Foc, White, Cut, Rays, Own; vec3 Tint;`. A is the scene (its alpha says how open the pixel is to bloom), B the bloom, C the streaks, D a small blurred copy. Vw is this player's part of the picture as (x, y, width, height) in 0..1. Px is the size of one scene pixel.

### 5.1 Helpers
- `float h(vec2 p)`: p = fract(p · (123.34, 456.21)); add to both parts dot(p, p + 45.32); return fract(p.x · p.y).
- `float igNoise()`: fract(52.9829189 · fract(dot(gl_FragCoord.xy, (.06711056, .00583715)))).
- `vec3 curve(vec3 x)`: x·(2.51x + .02) / (x·(2.43x + .59) + .14), limited to 0..1.
- `vec3 film(vec3 c)`: l = largest part + 1e-5; keep = c / l · curve(v3(l)).r; return mix(keep, curve(c), .12). Mostly by brightness, so hot colours stay colours.
- `float lum(vec3 c)`: l = dot(c, (.35, .5, .15)); return l / (.3 + l).
- `vec2 tx(vec2 v)`: from this player's frame to the shared picture: Vw.xy + clamp(v · Vw.zw, Px, Vw.zw - Px).
- `vec4 look(vec2 u, vec2 ca)`: colour fringes and an edge smoother.
  - m = A(u), all four channels. e = Px·.5. Four rgb samples: a at u - e; b at u + (e.x, -e.y); c at u + (-e.x, e.y); d at u + e. la, lb, lc, ld = lum of each; lo and hi the smallest and largest of the four.
  - Only if hi - lo > .05: g = (lc + ld - la - lb, la + lc - lb - ld). Divide g by (min(|g.x|, |g.y|) + max((la + lb + lc + ld)·.03, .008)), limit each part to -6..6, then multiply by Px. n = .5·(A(u - g·.1667) + A(u + g·.1667)). w = n·.5 + .25·(A(u - g·.5) + A(u + g·.5)). lw = lum(w.rgb). m = n if lw < lo or lw > hi, else w. (n, w have four channels.)
  - Return (A(u + ca).r + m.r - A(u).r, m.g, A(u - ca).b + m.b - A(u).b, m.a).
- `vec2 h2(vec2 p)`: (h(p + 3.1), h(p·1.3 + 7.7)).
- `vec4 leads(vec2 p)`: the picture as one leaded window of irregular cells. Returns cell id in xy, distance to the nearest lead line in z, a random number belonging to that line in w.
  - i = floor(p), f = p - i, best squared distance b = 9, nearest vector bv = 0, nearest id bi = 0.
  - First pass, y = -1..1 outer, x = -1..1 inner: g = (x, y); v = g + .15 + .7·h2(i + g) - f; d = dot(v, v); if d < b: b = d, bv = v, bi = i + g.
  - Second pass, same loops and the same v: only if dot(v - bv, v - bv) > 1e-4: d = dot(.5·(v + bv), normalize(v - bv)); if d < e (e starts at 9): e = d and n = h(|i + g + bi|·.37 + (i + g)·bi·.013 + 1), all part by part. n starts at 0.
  - Return (bi, e, n).

### 5.2 main, in this order
1. s = (gl_FragCoord.xy·P - Vw.xy) / Vw.zw. u = s. q = u - At. as = P.y / P.x · Vw.z / Vw.w (the shape of this frame). shut = 0, line = 1. c5 = (s - .5) · (as, 1).
2. **Cut** (only if Cut > 0): v = leads(c5·5.5 + 11). r = length((v.xy + .5 - 11) / 5.5). k = clamp(Cut·2.3 - r·.75 - h(v.xy)·.55, 0, 1). tilt = h2(v.xy + 5) - .5. u += tilt·.09·S(0, .25, k). shut = S(.45, 1, k). line = mix(1, S(0, .05, v.z), S(0, .12, k)).
3. q.x *= as. d = length(q). edge = length((s - .5)·(1, .9)). rip = 0. (q was taken from u before step 2 and is not changed by it.)
4. **Hurt**: crack = black, hurtE = 0. Only if Hurt > .004:
   - zig = |fract(c5.yx·(11, 9) + c5·3) - .5|. v = leads(c5·4.2 + 23 + (zig - .25)·.13).
   - m = (s - .5)·2. r = max(length(m·(.86, .9)), max(|m.x|, |m.y|)·.98). k = S(0, .5, r - 1.02 + .62·Hurt - .3·v.w·(1.3 - Hurt)).
   - wd = .026·k·(.22 + 1.5·v.w·v.w). px = 5·P.y / Vw.w.
   - tilt = h2(v.xy + 5) - .5. m2 = (v.xy + .5 - 23) / 4.2 / (as, 1) · 2. kc = S(.55, 1.15, length(m2)) · Hurt · S(0, .2, r - 1.02 + .62·Hurt - .3·(1.3 - Hurt)). u += tilt·.045·kc.
   - in1 = S(wd + px, wd - px·.2, v.z) · step(.004, k).
   - crack = (1, .012, .03) · (S(wd + px, 0, v.z)·in1·(.3 + .95k) + exp(-v.z·17)·k·.075).
   - line *= 1 - .92·S(wd·2 + .016, wd·.8 + .004, v.z)·S(0, .3, k). Then line *= 1 + (tilt.x·1.1 - .3)·kc. hurtE = k.
5. **Shock** (only if Shock > 0): w = (1 - Shock)·1.25. x = d - w. rip = sin(x·46)·exp(-x·x·70)·Shock. quad = 1 + .45·cos(2·atan(q.y, q.x)). dir = q / max(d, 1e-4), then dir.x /= as. u -= dir·rip·.02·quad·min(1, d·8).
6. u += (s - .5)·(-.035)·Foc·S(.3, .75, edge).
7. ca = (u - .5) · (.0011 + Hurt·.004·hurtE + |rip|·.012 + Foc·.0012·edge + Rush·.005) · (.3 + edge·1.6). t = tx(u). c = look(t, ca·Vw.zw).
8. **Rush** (only if Rush > .001): j = igNoise(). a = c, z = 1. For i = 1..12: k = (float(i) - 1. + j)/12. (the subtraction done in floats, as one expression); v = .5 + (u - .5)·(1 - k·.16·Rush·S(.12, .7, edge)); a += A(tx(v))·(1 - k·.5); z += 1 - k·.5. c = mix(c, a/z, min(1, Rush·1.4)·S(.1, .3, edge)).
9. open = mix(.03, 1, c.a). g = max(c.rgb, 0) + (B(t).rgb·.3 + C(t).rgb·(1, .8, .7)·.3)·open.
10. **Rays** (only if Rays > 0): a = black, j = igNoise(), z = 0. For i = 0..23: k = (i + j)/24; w = 1 - k·.75; v = mix(u, Sun, k·.8); a += min(D(tx(v)).rgb, v3(mix(3, .45, Own))) · mix(v3(1), (1.5, 1, .5), Own) · w · mix(1, S(.62, .2, length((v - Sun)·(as, 1))), Own); z += w. g += a / z · Rays · c.a · c.a.
11. **Flash**: sn = clamp(Sun, 0, 1). wide = length((s - sn)·(as, 1)). all = length(max(sn, 1 - sn)·(as, 1)). white = 1 - S(-1, 0, wide - (all + 1)·clamp((White - .32)/.66, 0, 1)). g *= 1 + 2.4·min(White, .6). g += (5, 3.1, 1.5)·white·white.
12. g *= Dim·(1 + rip·.7)·(1 - shut)·line. g *= 1 - Foc·.55·S(.25, .78, edge). g += (.003, .007, .022)·Foc·S(.3, .8, edge). g += crack·Dim.
13. x = film(g·1.05). x = pow(x, v3(1/2.2)). x = mix(x, x·x·(3 - 2x), .4). l = dot(x, (.3, .6, .1)). x += Tint·(1 - l)·l·.5.
14. x *= 1 - .5·edge·edge·1.3. x = mix(x, (1, .985, .96), S(.45, 1, white)). Grain: x += (h(gl_FragCoord.xy + fract(T)·91) - .5) · (.006 + .016·l) · (1 if l > .004 or White > 0, else .2), with l from step 13. o = (x, 1).

## 6. scene(flags): declarations and small helpers
`scene(flags)` takes an array of names and returns HEAD, then one line `#define NAME` for each flag, then the program of sections 6 to 12. The flags in use are `JETS` (the pillars of a quasar) and `NOVA` (the bursting shell). They switch on code by `#ifdef`, because code that is merely present slows every frame.

Arrays indexed inside the long march live in slow memory on graphics chips, so things a ray meets sit in numbered plain variables (o0..o5 and so on), written out six times with a JavaScript helper over the slots 0..5. No arrays except the uniforms; no loops over slots in GLSL.

Order in the program: declarations, NOISE, helpers (this section), disc glass (7), sky (8), lamp (9), FIGURES (inserted from the import), shell (10, inside `#ifdef NOVA`), march (11), putting it together (12).

FIGURES uses these names from here: `sat`, `h3`, `h33`, `n3`, `arch`, `TAU`, and the uniforms T, E, Heat, OP, OC, OA, OQ. It defines `cover(float h, float px)` = S(-px, px, h), and `void thing(int k, vec3 m, vec3 d, float px, float ghost, inout vec3 c, inout float tr)`. It also defines these global names, which must not be defined again at global level: hash1 cover gA gO gPh gB jI jIt jC jR wA wZ wP jo joc joR wS wO joints rot take torus band cap blade fan petal bell heart map eyeball thing. FBM is not included in this program.

### Declarations
- `out vec4 o`; `#define NMAX 12`.
- `uniform vec2 R, Off, Far;`
- `uniform float T, Foc, Heat, Jet, Hush, Wave, Nova, Pal, Eyes, Quiet, Near, Lit, Vault, Drain;`
- `uniform vec3 E, F, U, S;` (camera place, forward, up, side)
- `uniform int NO; uniform vec4 OP[NMAX], OC[NMAX], OA[NMAX]; uniform vec3 OQ[NMAX];` OP place and size, OC colour and flash, OA type, parameter, reach, open; OQ direction towards the player.
- `uniform vec4 PL;` (planet: place, size) `uniform sampler2D Gas; uniform samplerCube Sky;`
- Constants `IN` 2.3, `OUT` 8.8 (edges of the disc), `TAU` 6.2831853.
- Glass colours (vec3): `GOLD` (1, .62, .16), `RUBY` (1, .012, .035), `COBALT` (.03, .12, 1), `EMERALD` (0, .72, .26), `VIOLET` (.34, .03, .9).
- Globals `vec2 aN;` (which way the nearest edge of the last arch or circle faces) and `float gEdge = 0.;`.

Note that a uniform is named `S` and another `U`, `E`, `F`, `R`, `T`: smoothstep must be written out as `smoothstep` in the code, and locals may shadow uniforms only where the uniform is not needed.

### Helpers
- `sat(x)`. `float erf(float x)` = tanh(1.2028·x).
- `vec3 pal3(vec3 a, vec3 b, vec3 c)`: if Pal < 1 mix(a, b, Pal), else mix(b, c, Pal - 1).
- `vec3 glow(float t)`, the colour of glowing gas. Start: mix((.55, .035, .004), (1, .17, .02), S(0, .38, t)). Then in turn mix towards (1, .44, .1) by S(.34, .66, t); towards (1, .74, .38) by S(.62, .98, t); towards (1, .93, .82) by S(.95, 1.4, t); towards (.6, .79, 1) by S(1.35, 1.95, t).
- `float arch(float x, float y, float w, float h, float t)`: a pointed arch standing on y = 0. w half width, h height, t height of the pointed part. Returns the distance inside its edge and sets aN.
  - R = (w² + t²)/(2w), s = h - t, x = |x|, q = (x + R - w, y - s).
  - If y < s: D = w - x, aN = (1, 0). Else l = length(q), D = R - l, aN = q / l.
  - Then if y < D: D = y, aN = (0, 1). Return D.
- `float disk(vec2 p, float r)`: l = length(p), aN = p / max(l, 1e-4), return r - l.
- `float clear(float d, float h, float px)`: the share of a pixel of width px clear of a line of half width h at distance d: 1 - (sat((d + h)/px + .5) - sat((d - h)/px + .5)).
- `vec3 drain(vec3 c)`: while the player holds time still, colour drains out of the world. If Drain <= 0 return c. l = dot(c, (.42, .42, .16)). g = mix((.3, .5, 1.2), (1.75, 1, .4), S(.012, .22, l))·l. Return mix(c, g, Drain·(.62 + .38·gEdge)).

## 7. The disc: a rose window with fire behind it
`vec4 gas(float a, float an, float lod)` reads the baked gas at radius a and angle an, winding with the orbit. Two overlapping generations fade in and out so the winding never runs away.
- n = zero vec4, wsum = 0, om = 3.6/(a·sqrt(a)), v = (a - IN)/(OUT - IN).
- For k = 0, 1: ph = T/9 + k·.5; f = fract(ph); id = mod(floor(ph), 64)·.3819 + k·.271; w = 1 - |2f - 1|; x = (an - (f·9 + 2.2)·om)/TAU + id; s = textureLod(Gas, (x, v·.92 + .04), lod); s.a = mix(s.a, textureLod(Gas, (x·4, v·2.7 + id), lod + 1.6).a, .5); n += s·w; wsum += w·w.
- Return (n - .45)/sqrt(wsum) + .45.

`vec4 disc(vec3 x, vec3 d, vec2 f)`: x where the light met the disc, d its unit direction, f the size of a pixel there across (f.x) and along (f.y) the radius. Returns colour and cover. Do these steps in order.

**7.1 Setting out.** a = length(x). an = atan(x.z, x.x). fm = max(f.x, f.y). lod = clamp(log2(sqrt(f.x·f.y)/.0127) + .4, 0, 8). hq = Quiet·(1 - .5·Jet·S(3.6, 3, a)) (a quasar wakes the innermost wheel only; the rest stays quiet, or targets drown in it). n = gas(a, an, lod). fil = S(.1, .95, n.r·.7 + n.a·.36). cloud = S(.05, .8, n.g). gem = v3(1 - .65·hq·Jet·sat(2 - Pal)).

**7.2 The glass of each act** (pal3 of three colours each):

| name | act 1 | act 2 | act 3 |
|---|---|---|---|
| cRim | (1, .66, .22) | (1, .7, .34) | (1, .3, .055) |
| cFoot | (1, .36, .03) | (1, .34, .1) | (1, .13, .015) |
| cPet | mix(RUBY, (1, .13, .012), .55·hq) | (.62, .03, .86) | RUBY |
| cField | COBALT | (0, .5, .3) | (.42, .008, .02) |
| cTall | COBALT | (.2, .045, .9) | (.5, .01, .03) |
| cGem | EMERALD | (0, .85, .36) | (1, .1, .02) |
| cGem2 | RUBY | (0, .6, .42) | RUBY |

**7.3 Five wheels.** Each has a count of panes N, a turning speed om, an inner radius r0 and a height h.

| k | when | N | om | r0 | h |
|---|---|---|---|---|---|
| 0 | a < 3.02 | 56 | .40 | 2.42 | .58 |
| 1 | else a < 5.12 | 24 | .2 | 3.06 | 2.02 |
| 2 | else a < 6 | 48 | .2 | 5.56 | .4 |
| 3 | else a < 7.74 | 48 | .085 | 6.04 | 1.66 |
| 4 | else | 96 | .085 | 7.78 | .9 |

q = (an - T·om)/TAU·N. id = floor(q). u = q - id - .5. w = TAU·a/N. X = u·w. y = a - r0. sub = 1. v = clamp(y/h, 0, 1). Then id = mod(id, N) (after u was taken). hs = h3((id, k·7 + 3, 1.7)). eye = 0. s2 = step(0, X). hush = 1. Unset so far: D (distance inside the pane), px (pixel size across its edge), g (its glass), mean (the wheel's average glass).
Two shorthands used below, best as macros: PX(n) = max(length(n·f), 1e-4) for a vec2 n; FILL(d, p) = S(-.5, 1, d/p). Every call of arch or disk overwrites aN, so a PX(aN) belongs to the call just before it.

**Wheel 0**: hush = .8. D = arch(X, y, w·.5 - .022, h, .3); px = PX(aN). mean = cRim. g = mix(cRim·(1, 1.15, 1.7), cRim, .4 + .6v).

**Wheel 1**, great petals: two lancets side by side and a round light above them under one point.
- W = w·.5 - .045. hush = mix(.62, .32, S(0, .9, v)). D = arch(X, y, W, h, 1); px = PX(aN). mean = mix(cFoot, cPet, S(0, .3, v)).
- oc = disk((X, y - 1.4), .24); po = PX(aN). la = arch(|X| - W·.47, y + .02, W·.47 - .02, 1.3, .5); pl = PX(aN).
- row = y·2.6 + hs·.5 + s2·.37 (with the hs from the wheel set-out). bar = |fract(row) - .5|/2.6. Then hs = h3((id·2 + s2, 5, floor(row))).
- If oc > 0: g = mix(GOLD, cPet, .25); sub = FILL(oc - .014, po)·clear(oc - .14, .01, po); then g = mix(cRim·(1, 1.2, 1.9), g, step(oc, .14)); hs = .6.
- Else if la > 0: g = mix(cFoot, cPet, S(.02, .34, v + .1·hs)); g = mix(g, cPet·(.7, 1, 1), S(.4, .62, v)); sub = FILL(la - .012, pl)·clear(bar, .012, f.y).
- Else: g = cField; sub = FILL(min(-la, -oc) - .012, max(pl, po)); hs *= .7.

**Wheel 2**, roundels, some of which open as eyes:
- hush = .27. mean = cField. D = disk((X, y), .345); px = PX(aN). rr = .345 - D (the distance from the middle).
- If D < 0 (between roundels): X2 = (|u| - .5)·w; D = disk((X2, |y| - .24), .085); px = PX(aN); g = GOLD; hs = .3.
- Else: m3 = mod(id, 3), m6 = mod(id, 6). g = if m3 < .5 then mix(cGem2, cField, hq·step(.5, m6)), else cField. sub = clear(rr - .17, .015, px). If rr < .17: g = if m3 < .5 then mix(GOLD, cGem2, .6·hq), else mix(mix(cGem·gem, VIOLET·.8, .5·hq), cField, .7·hq).
  - Still inside this else, and only if Eyes > 0:
    - to = normalize(E.xz - x.xz). lo = (dot(to, (-sin an, cos an)), dot(to, (cos an, sin an)))·.11. o = sat(Eyes·2.4 - h3((id, 9, 4))·1.4). lid = .36·o·(1 - b²), with b = sat(|sin(T·.37 + id·2.1)|·40 - 39) (a blink). e = length((X, y) - lo·o). s = .012 + px.
    - eye = S(-s, s, lid - |y| - X·X·1.1·o)·o. ir = S(.2 + s, .2 - s, e). pu = S(.1 + s, .1 - s, e). rim = S(.05, 0, |e - .205|).
    - white of the eye = (.95, .62, .34)·(1 - .62·Quiet)·(1 - .6·S(.2, .36, |X|)). iris = mix((1, .02, .02), (1, .5, .06), S(.2, .11, e)). ball = mix(white, iris, ir)·(1 - .8·rim), then mix(ball, black, pu). g = mix(g, that, eye).
    - sub = mix(sub·(1 - .75·o), 1, eye). D = mix(D, max(D, .1), eye).

**Wheel 3**, tall lights, each with one jewel:
- hush = .42. mean = cTall. row = y·2.2 + hs. bar = |fract(row) - .5|/2.2. jp = (X, (y - .86)·.8). jw = disk(jp, .2); pj = PX(aN). m4 = mod(id, 4). D = arch(X, y, w·.5 - .032, h, .62); px = PX(aN). hs = h3((id, 7, floor(row) + s2·9)). g = mix(cTall, mix(cTall, VIOLET, .6), step(.86, hs)).
- If jw > 0 and (m4 < .5 or hq < .999): keep = 1 if m4 < .5, else 1 - hq. hush = .27. g = mix(cTall, (cGem if m4 < .5, else cGem2)·gem, keep). sub = mix(1, FILL(jw - .01, pj), keep). hs = mix(hs, .75, keep).
- Else: sub = clear(bar, .012, f.y) · (clear(X, .01, f.x) if |y - .86| > .55, else 1) · mix(1, FILL(-jw - .006, pj), 1 if m4 < .5, else 1 - hq).

**Wheel 4**: hush = .32. mean = cTall. D = arch(X, y, w·.5 - .024, h, .36); px = PX(aN). g = mix(cTall·(.8, .6, .8), mix(cTall, VIOLET, .7)·.7, step(.5, hs)·.5).

**7.4 Too far to tell pane from pane.** rag = S(8.78, 7.6, a). far = max(S(.4, 1.1, max(f.x/w, f.y/h)), .75·S(.75, .1, rag)). g = mix(g, mean, far). hs = mix(hs, .55, far·(1 - eye)). pane = mix(FILL(D, px)·sub, .62, far).

**7.5 The fire behind the glass.**
- g1 = sqrt(1 - 1/a). be = sqrt(.42/(a - .9)). mu = dot((-x.z, 0, x.x)/a, -d). dop = sqrt(1 - be·be)/(1 - be·mu). in1 = S(IN, IN + .2, a). near = S(.016, .004, fm).
- wv = 0. If Wave < 2.2: wr = IN + Wave·4.6; wv = (exp(-p²) + .35·exp(-r²))·exp(-Wave·1.1), where p = (a - wr)·1.9 and r = (a - wr + 1.1)·1.2. If Nova > 0: wv += 1.6·exp(-m²), m = (a - Nova·30)·.8.
- rnd = mix(.2 + 1.7·pow(fract(hs·3.7), 1.6), .5 + .35·fract(hs·3.7), .8·hq). streak = .75 + .5·n3((X·16 + id, y·5, id)).
- fire = mix((.13 + 1.8·fil·fil + .9·n.b)·(.14 + 1.5·cloud·cloud), .42·(.5 + .7·cloud), .65·hq).
- back = (.42 + .75·Heat + .35·Jet)·pow(3.1/a, 1.15)·fire·pow(dop, 1.9)·g1. Then back = back·rnd·streak + wv·(.7 + fil)·.9 + .035. Then back *= Lit · (a brightness that Pal blends like pal3 from 1 over .86 to .9 for wheel 0 or .8 for the others).
- lum = back·2.6, then lum = lum/(1 + lum·.2).
- thick = pow(g + .004, v3(1 + .55·(1 - sat(back·1.6)))) (thin light leaves only the glass's own deep colour).
- c = thick·lum·(1 + .35·S(0, .3, D)) + mix(g, (1, .9, .7), .5)·lum·lum·.03. Then c = mix(c, (g·.75 + .02)·(.5 + 1.2·Lit)·(1 + wv), eye).
- c *= mix(1, hush, hq·(1 - .75·eye)). If k > 1: c = mix(c, dot(c, (.3, .5, .2))·(.8, .85, 1.3), .3·hq·(1 - eye)).

**7.6 The lead between the panes.** lead = black (a colour, vec3).
- Only if near > 0 (close enough to touch: reamy hand-made glass with bubbles, and lead with a round worn back): ry = y·7 + n3((X·9, y·3, id))·2.5. ream = n3((X·55 + ry, ry, hs·30)). bc = (X, y)·17 + hs·40. bi = floor(bc). br = h33((bi, 3)). bd = length((fract(bc) - .3 - .4·br.xy)·(1, .6)). bub = if br.z > .72 then S(.13, .1, bd)·(.35 + S(.05, .11, bd)), else 0. c *= 1 + near·((ream - .5)·.55 + bub·.55 - .45·S(.05, 0, D)). t = sat(-D/.03). lead = (1, .72, .42)·near·(.05 + .16·back)·pow(sat(1 - |t - .55|·2.2), 3)·(.6 + .8·n3((x.xz·38, 1))).
- edge = S(.026 + px, 0, |D + .03|)·(1 - far). lead += (1, .7, .36)·edge·(.035 + .22·back)·pow(dop, 1.2)·(1 - .75·near)·mix(1, .55, hq) + mean·back·.06·hq.
- c = mix(lead, c, pane)·in1.

**7.7 The gilt hoop at the inner edge.** hoop = exp(-m²)·S(0, .012 + f.y·1.5, a - IN), m = (a - IN - .05)·16. Only if near > 0 it is a string of beads: bp = ((fract((an - T·.4)/TAU·168) - .5)·TAU/168·a, a - IN - .062); bl = length(bp)/.04; hoop *= mix(1, .16 + 1.1·S(1, .75, bl)·(.35 + .65·sat(1 - length(bp/.04 - (-.3, .35)))), near). Then always c += mix((1, .72, .4), cRim, .35)·hoop·1.1·pow(dop, 1.5)·(.35 + .65·Lit)·(.6 + .6·fil).

**7.8 Edges.** c *= mix(.1, 1, rag·rag). al = mix(.93, mix(.6 + .3·sat(back), .92, hq), pane)·in1·mix(.2, 1, rag)·S(OUT, OUT - .08, a). Return (drain(c·S(OUT, OUT - .05, a)), al).

## 8. The sky: a vault, and stars
`float rib(float x, float fp, float w)` = S(w + fp, w·.2, |x|)·min(1, 2w/(fp + w)). fp is the size of a pixel in radians.

`vec3 vault(vec3 d, float fp, vec4 n)`: faint ribs spring from a ring of tall windows and cross overhead. d the direction, n the baked sky there.
1. N = 14. la = asin(clamp(d.y, -1, 1)). lo = atan(d.z, d.x) + .2. al = |la|. cl = max(cos(la), .02). u = fract(lo/TAU·N) - .5. id = floor(lo/TAU·N). bay = TAU/N. c = 0 (a number). sp = .2. up = max(la - sp, 0). gone = S(1.5, 1.2, al). deep = S(-1.15, -.1, la).
2. Piers: pier = (.5 - |u|)·bay·cl. c += (rib(pier, fp, .0022) + .6·rib(pier - .018, fp, .0014))·S(sp + .1, sp - .02, la)·1.1·deep.
3. Ribs, for i = 0, 1: k = .92 for i = 0, 1.9 for i = 1. s = k·(1 - exp(-up·1.9)) + up·up·.25·k. ds = k·1.9·exp(-up·1.9) + .5·up·k. a1 = fract(lo/TAU·N - s) - .5, a2 = fract(lo/TAU·N + s) - .5; each becomes (.5 - |a|)·bay·cl. sl = 1/sqrt(1 + ds·ds·bay·bay·cl·cl). c += (rib(a1·sl, fp, .0026) + rib(a2·sl, fp, .0026))·(1 for i = 0, .55 for i = 1)·step(sp, la)·gone.
4. Three rings at la = .62, .98, 1.27: c += rib(la - ring, fp, .0015)·.5 each.
5. Windows: X = |u|·bay·cl. W = bay·.5·cl - .045. D = arch(X, la + 2, W, 2.44, .34). win = S(0, .012 + fp, D)·S(-1.1, -.1, la). fr = (rib(D, fp, .0022) + .6·rib(D - .014, fp, .0012))·deep. m = arch(X - W·.5, la + 2, W·.5, 2.18, .2). oc = length((X, la - .23)) - .075. fr += .7·rib(m, fp, .0013)·step(la, .2)·win + .7·rib(oc, fp, .0013)·win.
6. Candles go out act by act: h = h3((mod(id, N), 3, 8)). on = S(-.12, .12, p - h3((mod(id, N), 5, 2))) where p blends like pal3 from .86 over .5 to .1.
7. Glass g = pal3 of: act 1: (.02, .1, .95) if h < .62, else (.34, .02, .75) if h < .8, else (.75, .4, .1); act 2: (.3, .03, .8) if h < .6, else (0, .42, .3); act 3: (.6, .01, .03).
8. Diamond panes: qr = (la·1.1 + X, la·1.1 - X)/.075. qf = .5 - |fract(qr) - .5|. lat = clear(qf.x, .022, fp/.05)·clear(qf.y, .022, fp/.05). qh = h3((floor(qr), id)) with id not wrapped.
9. haze = (.1 + 1.8·n.g·n.g + 1.2·n.b·n.b + .5·n.r)·(.35 + .65·S(-.45, .4, la)).
10. Return pal3((1, .74, .42), (.86, .78, .6), (1, .5, .3))·(c + fr)·(.012 + .05·n.r + .06·n.g)·1.15 + g·win·haze·(.03 + .1·on·(.55 + .9·qh)·lat).

`float starLayer(vec3 d, float N, float keep, float fp, out float tint)`: one star at most in each cell of a cube map grid.
- a = |d|, m the largest part. If m equals a.x: uv = d.yz/d.x, f = 0 if d.x > 0, else 1. Else if m equals a.y: uv = d.xz/d.y, f = 2 if d.y > 0, else 3. Else uv = d.xy/d.z, f = 4 if d.z > 0, else 5.
- g = uv·N·.5, id = floor(g), r = h33((id, f + N)). tint = fract(r.z·37.7). If r.z > keep return 0.
- px = fp·N·.5, w = max(.012, px·.58). q = length(fract(g) - .25 - r.xy·.5)·m. b = 1 - r.z/keep.
- Return exp(-q·q/(w·w))·min(3, (.0015·.0015)/(fp·fp + 2e-7))·(.06 + b⁵·2.6)·S(.5, .16, w), with b⁵ multiplied out.

`vec3 sky(vec3 d, float fp)`: n = textureLod(Sky, d, log2(max(fp·330, 1))). c = vault(d, fp, n)·Vault. s = starLayer(d, 34, .22, fp, t): c += mix((1, .72, .42), (.6, .74, 1), step(.45, t))·s·4. s = starLayer(d, 110, .08 + .2·n.a, fp, t): c += mix((1, .8, .6), (.55, .7, 1), t)·s·1.6. Return c.

## 9. The great lamp (the "planet")
Constant `vec3 HOOP` = (.79, .27, .55), which way its hoops face (not normalised).

`vec3 lampBody(vec3 n, vec3 d, float px)`: a lantern of tall pointed lights from pole to pole with a belt of roundels. n the surface normal, d the direction of the ray.
- ax = normalize(.12, 1, .06), t1 = normalize(cross(ax, (0, 0, 1))), t2 = cross(ax, t1). sl = dot(n, ax). la = asin(clamp(sl, -1, 1)). cl = max(cos(la), .05). lo = atan(dot(n, t2), dot(n, t1)) + T·.07. nv = sat(-dot(n, d)).
- M = 14. q = lo/TAU·M. id = floor(q). w = TAU/M·cl. X = (q - id - .5)·w. al = |la|. be = disk((X, la), .13). Then px /= max(nv, .25).
- D = max(arch(X, al - .2, w·.5 - .028, 1.12, .6), be). pane = S(-px, px, D)·mix(clear(|al - .72|, .012, px)·clear(X, .01, px), 1, step(0, be)). hs = h3((mod(id, M), step(0, la), 6)).
- g: if be > 0 pal3(RUBY if mod(id, 2) < .5 else COBALT, EMERALD if mod(id, 2) < .5 else VIOLET, RUBY); else if al > .72 pal3(COBALT, (.24, .05, .85), (.6, .01, .02)); else pal3((1, .44, .08), (1, .42, .14), (1, .14, .03)).
- flame = pow(nv, 4)·(.85 + .15·sin(T·3.1)). c = g·(.05 + .12·hs + flame)·pane + (1, .7, .3)·flame·flame·.5·pane.
- gilt = S(.03 + px, .03, |al - .17|) + (1 - pane)·.22. shine = pow(sat(dot(reflect(d, n), normalize(.2, .9, .1))), 6). Return (c + (1, .6, .22)·gilt·(.05 + .22·pow(nv, .5) + .5·shine))·(.25 + .75·Lit).

`vec4 lampRing(vec3 h, float px, vec3 light)`: its two gilt hoops set with stones. h the point in the plane of the hoops, in planet radii.
- a = length(h). ax = normalize(HOOP), t1 = normalize(cross(ax, (0, 0, 1))), t2 = cross(ax, t1). o = atan(dot(h, t2), dot(h, t1)) - T·.05. w1 = .09 - |a - 1.42|, w2 = .13 - |a - 2.02|, D = max(w1, w2). If w1 > w2: M = 24, e = a - 1.42; else M = 36, e = a - 2.02. q = o/TAU·M. X = (fract(q) - .5)·TAU/M·a.
- al = S(-px, px, D). st = length((X, e)). gem = S(.055 + px, .055 - px, st). cu = clear(st - .062, .008, px)·clear(D - .022, .006, px). g = if mod(floor(q), 3) < .5 then pal3(RUBY, EMERALD, RUBY), else pal3(COBALT, VIOLET, (1, .3, .04)).
- metal = (1, .55, .17) · (.018 + .13·exp(-(a - 1)·2) + .5·pow(.5 + .5·sin(o·2 + 1), 7) + .16·pow(.5 + .5·sin(o·3 - 2), 14)) · (.45 + .9·S(0, .05, D)·S(.13, .03, D)) · light·.7·cu.
- stone = g·(.25 + 1.6·S(.06, 0, length((X, e) - (.012, .016)))).
- Return (mix(metal, stone, gem)·(.25 + .75·Lit), al).

## 10. The bursting shell (inside `#ifdef NOVA`)
`vec4 shell(vec3 g, vec3 d, float s)`: a rose of glass as wide as the sky, burst. g the unit direction from the hole to the point on the shell, d the unit direction of the light there, s the distance along the ray. No arrays here.
- q = g·7, i = floor(q), f = q - i. v1 = 0, id = 0 (vec3), b1 = 9, b = 9.
- First pass, z, y, x = -1..1 (z outermost, x innermost): o = (x, y, z); v = o + h33(i + o) - f; l = dot(v, v); if l < b1: b1 = l, v1 = v, id = i + o.
- Second pass, same loops and v: e = v - v1; l = dot(e, e); if l > 1e-4: b = min(b, dot(.5·(v + v1), e)/sqrt(l)).
- h = h33(id + 3.7). cl = RUBY if h.x < .3, else (1, .45, .07) if h.x < .55, else COBALT·1.4 if h.x < .75, else VIOLET if h.x < .88, else EMERALD.
- gap = .02 + .27·pow(Nova, .7). fade = 1 - S(.45, .95, Nova). px = .02 + .004·s. ed = b - gap. in1 = S(-px·.5, px·.5, ed)·sat((h.y + .5 - Nova·1.5)·5). ca = |dot(g, d)|.
- fl = pow(|sin(h.y·6.3 + Nova·(9 + 22·h.z))|, 10). hot = exp(-Nova·11).
- body = cl·(.07 + 1.1·hot + .34·h.z·h.z) + mix(cl, (1, .8, .5), .1)·fl·1.3 + (1, .62, .24)·S(.03 + px, 0, ed)·(.16 + .5·hot).
- leak = exp(-max(b, 0)·9)·(1 - in1). li = (1, .62, .26)·(leak·(.012 + .7·hot) + .05·hot/(.25 + ca)). far = sat((s - 1.2)·.35).
- Return ((body·in1 + li)·fade·far, in1·.5·fade·far).

## 11. The march: one curved light ray for each pixel
Two helpers first (outside any #ifdef):
- `vec2 foot(vec3 x, vec3 a, vec3 b, float w, float most)`: the size of a pixel where it meets the disc. a, b are the screen slopes of x. r = normalize(x), t = (-r.z, 0, r.x). Return clamp((length((dot(a, t), dot(b, t))), length((dot(a, r), dot(b, r)))), w·.12, w·most).
- `float stepAt(float r)`: if r < 2.6 mix(.045, .21, sat((r - 1)/1.6)), else clamp(r·.11 - .07, .2, 1.5 if r < 13 else 3).

### 11.1 Setting out (main begins)
- u = ((gl_FragCoord.xy - Off)·2 - R)/R.y. v0 = normalize(F·Foc + S·u.x + U·u.y). Ln = normalize(cross(E, v0) + 1e-7). pxa = 2/(R.y·Foc) (a pixel in radians). r = length(E), r0 = r.
- The ray never leaves the plane through the hole that it starts in, so the march is two-dimensional. Axes X = E/r, Y = cross(Ln, X). p = (r, 0). v = (dot(v0, X), dot(v0, Y)). hy = (X.y, Y.y) (heights of the axes above the disc). h2 = (r·v.y)².
- Macros `PLANE(a)` = (dot(a, X), dot(a, Y)) for a vec3; `SPACE(a)` = X·a.x + Y·a.y for a vec2.
- Things are gathered in six slots j = 0..5, each with plain variables: vec4 o = 0, vec2 m = 0, vec2 b = v, float s = 1e9, float ap = 0, int i = 0. na = 0 counts those in use.
- The closest distance to the hole is known in advance: E0 = 1 - h2/(r·r·r). bb = sqrt(h2/max(E0, 1e-4)). rmin = if r > 1.5 and v.x < 0 and bb > 2.6 then 1.1547·bb·cos(acos(-2.598/bb)/3) - .15, else 0.
- For k = 0 while k < NO and na < 6: z = OP[k].w·OA[k].z. off = dot(OP[k].xyz, Ln). c = PLANE(OP[k].xyz). If |off| < z and length(c) + z > rmin: fill slot number na: o = (c, z·z - off·off, OP[k].w·OP[k].w - off·off), i = k, ap = dot(p - c, v); then na++. The choice of slot is a full chain, `if (na==0) {…} else if (na==1) {…} … else if (na==5) {…}`: the last one has its condition too.
- plOn = PL.w > 0 and |dot(PL.xyz, Ln)| < PL.w·2.4. jetOn = Jet > .001 and |Ln.y| < .42.
- rax = normalize(HOOP). pc = PLANE(PL.xyz). ra = PLANE(rax). pm = (1e3, 1e3), pd = v, rh = (1e3, 1e3). Disc meetings x0 = x1 = x2 = p, d0 = d1 = d2 = v. Jet sums js = (0, 0), jw = (1e-5, 1e-5), and colours jt0 = jt1 = black. rc = dot(PL.xyz, rax). app = dot(p - pc, v). pmin = 1e6.
- Shell meetings n0 = n1 = (1, 0), y0v = y1v = v, z0 = z1 = 1e9. nd = 0 (disc meetings so far), nv = 0, declared in this order, nd first. fell = false. s = 0 (length travelled). e0 = e1 = e2 = ep = er = 1e9. novaR = Nova·30. far = max(Far.y if plOn else Far.x, 19 if jetOn else 0). dp = 0.

### 11.2 The loop, at most 150 steps
Each step, in this order:
1. If r < 1: fell = true, stop. If r > far and dot(p, v) > 0: stop.
2. r2 = r·r. dt = stepAt(r). v -= .75·h2·p/(r2·r2·r)·(dt + dp). dp = dt. (Each kick covers half the step behind and half the step ahead, true leapfrog.) w = v·dt, q = p + w, rq = length(q), y0 = dot(p, hy), y1 = dot(q, hy), iw = 1/dot(w, w).
3. **Disc**: if y0·y1 < 0 and nd < 3: f = y0/(y0 - y1), x = p + w·f, a = dot(x, x). If a > IN² and a < OUT²: first turn f itself into the distance, f = s + dt·f, once, in one statement; then remember meeting number nd: its place x, its direction v, its distance f (into x0/d0/e0, x1/d1/e1 or x2/d2/e2); then nd++.
4. **Things**: the nearest point is where the ray stops approaching. For slot 0, if na > 0; inside that block slot 1, if na > 1; and so on, nested six deep, so that a pixel with few things tests little. For slot j: e = q - o.xy. g = dot(e, w). If g > 0 and ap <= 0: f = sat(1 - g·iw); e -= w·(1 - f); d = dot(e, e); l = m; if d < o.z and (s_j > 1e8 or (d < dot(l, l) and dot(l, l) > o.w)): m = e, b = v, s_j = s + dt·f. After that, in every case, ap = g.
5. **Lamp**, if plOn: a0 = dot(p, ra) - rc, a1 = dot(q, ra) - rc; if a0·a1 < 0: g = a0/(a0 - a1), h = p + w·g; if length(h - pc) < PL.w·2.4: rh = h, er = s + dt·g. Then e = q - pc, g = dot(e, w); if g > 0 and app <= 0: f = sat(1 - g·iw), e -= w·(1 - f), d = dot(e, e); if d < pmin: pmin = d, pm = e, pd = v, ep = s + dt·f. Then app = g.
6. **Jets** (inside `#ifdef JETS`), section 11.3.
7. **Shell** (inside `#ifdef NOVA`): if Nova > 0 and nv < 2 and (r - novaR)·(rq - novaR) < 0: f = (novaR - r)/(rq - r), x = p + w·f; meeting 0 sets n0 = x, z0 = s + dt·f, y0v = v; meeting 1 sets n1, z1, y1v the same way; nv++.
8. p = q, r = rq, s += dt.

### 11.3 The pillars of a quasar
Let ay = max(|y0|, |y1|). Only if jetOn and ay > 1.02 and sqrt(max(r2 - y0·y0, 0)) < .75 + .19·ay + dt. The glow of a soft cone is integrated exactly along the step, so steps can be long without banding.
- P3 = SPACE(p), W3 = SPACE(w). A = dot(W3.xz, W3.xz) + 1e-7. tc = -dot(P3.xz, W3.xz)/A. tm = sat(tc). g = P3 + W3·tm. y = |g.y|. Go on only if y > 1.02 and y < 18.
- cl = P3.xz + W3.xz·tc. rm = dot(cl, cl). w2 = .3 + .075·y. hd = sign(g.y). Go on only if rm < w2·w2·6.
- lead = S(18, 11, y)·S(1.02, 1.9, y). ds = length(w). bm = pow(1/(1 + .45·hd·W3.y/ds), 1.3). sA = sqrt(A). kn = textureLod(Gas, (y·.03 - T·.17, .3 + .2·hd), 3).r. kn2 = textureLod(Gas, (y·.04 - T·.22, .5 + .12·g.x/(1 + y·.12) + .3·hd + .12·g.z/(1 + y·.12)), 2).r. kp = S(.2, .9, kn).
- A spine of white fire inside a wide golden flame: w1 = .07 + .016·y + .05·kp. For a width W, I(W) = exp(-min(rm/(W·W), 40))·W·(erf((1 - tc)·sA/W) - erf(-tc·sA/W)). I1 = I(w1), I2 = I(w2).
- flame colour fc = mix((1, .55, .16), pal3((1, .2, .03), (.7, .16, .4), (1, .05, .03)), sat(y·.09)).
- g1 = ((1, .8, .48)·I1·(.55 + 1.1·kp)·6/(1 + y·.08) + fc·I2·(.1 + 2·kn2·kn2)·.5/(1 + y·.1))·(ds/sA)·.886·lead·bm·Jet.
- **The shaft of coloured panes** round it is a cone surface, met exactly: ka = .42, kb = .115·hd. ry = ka + kb·P3.y. qa = dot(W3.xz, W3.xz) - kb·kb·W3.y·W3.y. qb = dot(P3.xz, W3.xz) - ry·kb·W3.y. qc = dot(P3.xz, P3.xz) - ry·ry. qd = qb·qb - qa·qc. If qd > 0 and |qa| > 1e-7: qd = sqrt(qd), and for j = 0, 1:
  - t = (-qb + (-qd for j = 0, +qd for j = 1))/qa. Skip this j if t < 0 or t >= 1. z = P3 + W3·t. yy = |z.y|. R1 = ka + .115·yy. Skip if yy < 1.02 or z.y·hd < 0.
  - vv = log(R1)·4.5 - T·.6. uu = atan(z.z, z.x)/TAU·7 + hd·T·.08. a1 = uu + vv, a2 = uu - vv, i1 = floor(a1), i2 = floor(a2). hh = h3((mod(i1 + i2, 7), mod(i1 - i2, 64), 7 + hd)). pz = pxa·(s + dt·t). gr = min(sqrt(A)·R1/max(|dot(z.xz, W3.xz)|, 1e-4), 1.8).
  - ed = .5 - max(|a1 - i1 - .5|, |a2 - i2 - .5|). ln = S(.05 - pz/R1, .075 + pz/R1·1.5, ed).
  - gl = (1, .4, .03) if hh < .22; else pal3((.02, .1, 1), (.34, .02, 1), (1, .02, .02)) if hh < .6; else pal3((1, .01, .03), (0, .8, .26), (1, .16, .01)) if hh < .85; else (1, .7, .3).
  - g1 += gl·ln·(1 - .88·exp(-rm/(w2·w2·.45)))·(.1 + .9·fr²)·gr·.75·S(1.02, 2.2, yy)·S(17, 7, yy)·Jet, where fr = fract(hh·7.3).
- wl = dot(g1, v3(1)). sw = (1, 0) if nd == 0, else (0, 1) (before or behind the first disc meeting; nd already counts this step's). jt0 += g1·sw.x. jt1 += g1·sw.y. js += sw·wl·(s + dt·tm). jw += sw·wl.

### 11.4 After the loop
- If not fell and r < 1.8: fell = true. That is the whole condition.
- Then, as a statement of its own and for every ray without any condition, finish the last half kick: v -= .75·h2·p/(r·r·r·r·r)·dp.
- d = normalize(SPACE(v)). ddx, ddy = dFdx(d), dFdy(d). c = black. fp = sqrt(max(dot(ddx, ddx), dot(ddy, ddy)) + 1e-10). tr = 1 (what still shines through).
- For each slot j, if s_j < 1e8: O = OP[i_j], off = dot(O.xyz, Ln); s_j = 1e9 if s_j < .02, else s_j - sqrt(max(0, O.w·O.w - off·off - dot(m_j, m_j))).
- X0, X1, X2 = SPACE of x0, x1, x2. Slopes A0 = dFdx(X0), B0 = dFdy(X0), A1 = dFdx(X1), B1 = dFdy(X1). fw = fwidth(length(rh - pc))/max(PL.w, .01). These must be taken here, unconditionally, where every pixel passes. gEdge = S(.35, 1.25, length(u/(max(R.x/R.y, .6), 1))).
- po = dot(PL.xyz, Ln). If plOn: pmin += po·po; if pmin > PL.w·PL.w·2.25, ep = 1e9, else ep -= sqrt(max(0, PL.w·PL.w - pmin)).
- t0 = t1 = 1e9 (distances of the two jet sums). If jetOn: if jw.x > 1e-4, t0 = js.x/jw.x; if jw.y > 1e-4, t1 = js.y/jw.y; thin = 1 - Hush·max(.86·S(.26, .74, u.y), .9·S(-1, -.78, u.y)·S(-.3, -.46, u.y)); jt0 and jt1 both *= thin.
- light = glow(.62 + .6·Heat)·(1.2 + 1.1·Heat).

## 12. Putting it together
**12.1 Shade the disc and lamp first**, outside the ordering loop, so neighbouring pixels do the same work at the same time.
- E3: towards = dot(v0, X) < 0 when r0 > 1.5, otherwise dot(v0, X) > 0. E3 = 1 - h2/(r0·r0·r0) if towards, else 0. bi = sqrt(h2/E3) - 2.594 if E3 > 0, else .5. mag = 1 + .12/(|bi| + .004).
- f0 = foot(X0, A0, B0, pxa·max(e0, .05), 12). f1 = foot(X1, A1, B1, pxa·e1, 30).
- g0 = g1 = g2 = gr = gp = zero vec4. Near > 0 switches the disc OFF: `if (Near > 0) nd = 0;` comes first, as a statement of its own. The normal case is Near = 0, and then the disc is shaded: if nd > 0: g0 = disc(X0, normalize(SPACE(d0)), f0). If nd > 1: g1 = disc(X1, normalize(SPACE(d1)), f1). If nd > 2: g2 = disc(X2, normalize(SPACE(d2)), vec2(pxa·e2·10·mag)) (both parts equal).
- h0 = h1 = zero vec4. Inside `#ifdef NOVA`: if z0 < 1e8: h0 = shell(normalize(SPACE(n0)), normalize(SPACE(y0v)), z0); if z1 < 1e8: h1 = shell(normalize(SPACE(n1)), normalize(SPACE(y1v)), z1).
- Lamp body: glowL = 0 (a number, float). If ep < 1e8: e = normalize(SPACE(pd)); m = (SPACE(pm) - Ln·po)/PL.w; m -= e·dot(m, e); x = length(m); pl = pxa·ep/PL.w; al = cover(1 - x, pl); pn = normalize(m - e·sqrt(max(0, 1 - x·x))); gp = (drain(lampBody(pn, e, pl))·al, al); glowL = (1 - al)·exp(-max(x - 1, 0)·4)·sat((1.5 - x)·3)·.1·(.25 + .75·Lit).
- Hoops: rp = (SPACE(rh) - PL.xyz)/max(PL.w, .01). If er < 1e8: gr = lampRing(rp, min(fw·.7, .2), light); gr.rgb = drain(gr.rgb)·gr.a.
- Photon ring: ring = 0, trR = 1. If E3 > 0: wd = pxa·r0; y = bi/max(wd, .007); ring = exp(-y·y·.55)·min(1, .03/wd + .35); g2 *= S(1.5, 4, |y|) (all four channels). It takes the place of the third image of the disc, which is thinner than a pixel.
- If nd > 0 and e0 < r0: trR = 1 - g0.a (only gas in front of the hole can cover the ring).

**12.2 Front to back.** Fifteen numbered meetings with their distances, in four vec4: q0 = (e0, e1, e2, s_0), q1 = (s_1, s_2, s_3, s_4), q2 = (s_5, ep, er, t0), q3 = (t1, z0, z1, 1e9). So numbers 0..2 are the disc, 3..8 the slots, 9 the lamp, 10 its hoops, 11 and 12 the jets, 13 and 14 the shell. Plain vec4 variables, not arrays.
At most 15 times: bs = the smallest of all sixteen numbers, found as a vec4 a = min(min(q0, q1), min(q2, q3)) and then bs = min(min(a.x, a.y), min(a.z, a.w)). If bs >= 1e8 stop. Then `int b;` (no starting value) and a chain of four branches, each of which finds b AND blanks that entry in its own vec4 only, with I = ivec4(0, 1, 2, 3):
  - if any(equal(q0, vec4(bs))): b = 0, 1, 2 or 3 by a nested ternary on q0.x, q0.y, q0.z equal to bs, else the last; q0 = mix(q0, vec4(1e9), equal(I, ivec4(b))).
  - else if any(equal(q1, vec4(bs))): the same with q1, b = 4..7, equal(I + 4, ivec4(b)).
  - else if any(equal(q2, vec4(bs))): the same with q2, b = 8..11, equal(I + 8, ivec4(b)).
  - else: b = 12 if q3.x is bs, 13 if q3.y is, else 14; q3 with equal(I + 12, ivec4(b)).
  Do not stop early behind thick gas: a target must never vanish. Then:
- b < 3: g = g0, g1 or g2. c += tr·g.rgb; tr *= 1 - g.a.
- b < 9: `int k; vec2 nm, dn;` without starting values, then k, nm, dn = i, m, b of slot b - 3, by a chain `if (b==3) {…} else if (b==4) {…} … else if (b==8) {…}`. Remember tb = tr. e = normalize(SPACE(dn)). m = (SPACE(nm) - Ln·dot(OP[k].xyz, Ln))/OP[k].w; m -= e·dot(m, e). hp = PLANE(OP[k].xyz) + nm. ghost = 0 if OA[k].x > 6.5, else S(0, .2, -hp.y/length(hp)) (light that came the long way round shows a thing a second time). thing(k, m, e, min(.35, pxa·bs/OP[k].w·.9), ghost, c, tr). If bs < r0 - 1: trR *= tr/max(tb, 1e-4).
- b == 9: c += tr·(gp.rgb + (1, .55, .2)·glowL); tr *= 1 - gp.a.
- b == 10: c += tr·gr.rgb; tr *= 1 - gr.a.
- b < 13: j = jt0 for 11, jt1 for 12. c += max(tr, .05)·drain(j/(1 + .14·max(j.r, j.b))). tr stays.
- else: g = h0 for 13, h1 for 14. c += tr·g.rgb; tr *= 1 - g.a.

**12.3 Last.**
- If E3 > 0: c += trR·ring·drain(mix(pal3((1, .62, .24), (1, .66, .36), (1, .34, .1)), (1, .9, .7), Heat·.8 + .2·Jet))·(.35 + .65·Lit)·(.9 + .9·Heat)·pow(1 + .55·Ln.y, 2).
- open = 0 if fell, else max(tr, .2). If not fell and tr > .01 and Near <= 0: c += tr·drain(sky(d, fp)).
- lit = largest part of c. o = (min(max(c, 0), v3(40)), max(open, sat(lit·2.5))). Alpha near 0 marks the hole and dark solid things, where bloom must not spill.
