# Spec: the second version of the world (src/shaders.js, src/render.js)

Written by Claude Code. The numbers come from trials outside the game. Junie writes the code from this page.

This page CHANGES the two modules described in shaders.md and render.md. Everything not named here stays exactly as it is, to the letter, because light close to the hole magnifies rounding. The conventions of shaders.md section 0 hold (S(a, b, x) = smoothstep with the edges in that order, sat = clamp 0..1, |x| = abs, `pow` only where written; float literals with a dot; no implicit int to float).

What is new: a real cathedral of stained glass stands round the hole (baked once into a picture, `Panes`), its 176 windows are lit one at a time (a tiny texture, `Burn`), rings can run out through it (`Waves`), the hole can change its mass (`Big`), and a separate program draws two holes at once (`TWIN`).

# Part A. src/shaders.js

## A1. BAKE_GLASS, a new exported string
HEAD, NOISE, then this program. Uniform `vec2 P` (one over the size). It paints FOUR bays side by side, each from straight down (bottom of the picture) to straight up (top). Output: r, g, b = how much of glass colour A, B, C a pane has (the act decides the real colours later; three equal parts mean bone-white glass), a = light on the stone. In glass a = 0, in lead everything is 0.

Constants: HALF = 0.19635 (half a bay in angle: there are 16), K = 0.742. Globals `float px, L; vec3 C`: size of a pixel, lead mask, colour. Colours KA = (1,0,0), KB = (0,1,0), KC = (0,0,1), BONE = vec3(0.75).

### Helpers (distances are positive INSIDE a shape)
- `arch(x, y, w, h, t)`: pointed arch standing on y = 0, half width w, height h, its head t high. rad = (w² + t²)/(2w); x = |x|; s = h - t; D = w - x if y < s, else rad - length(x + rad - w, y - s). Returns min(D, y).
- `disk(p, r)` = r - length(p). `box(p, b)`: q = b - |p|, returns min(q.x, q.y). `rot(a)` = mat2(c, -s, s, c).
- `foil(p, n, r, c)`: a flower of n leaves. a = atan(p.x, p.y); k = 2π/n; a = mod(a + k/2, k) - k/2; q = length(p)·(sin a, cos a). Returns max(disk(q - (0, c), r), disk(p, c)).
- `tone(s)`: h = h3(vec3(s, 3.1, 7.7)); returns 0.34 + 0.9h² + 0.12h. Every pane gets its own strength from it.
- `put(d, k, w)`: lays one piece of glass over what is there, with a lead line of half width w along its edge. m = S(-px/2, px/2, d); C = mix(C, k, m); L = mix(L, 1, m) · S(w - 0.4px, w + 0.6px, |d|).
- `line(d, w)`: L *= S(w - 0.4px, w + 0.6px, |d|).
- `edge(t)` = 0.5 - |fract(t) - 0.5|: distance to the nearest whole number. (Used below.)
- `show(D, g, stone)` (g and stone inout): cuts the painted glass out of the wall. m = S(-px/2, px/2, D); g = mix(g, C·L, m); stone = mix(stone, 0, m).
- `mould(d, w)`: a round moulding. t = d/w; if |t| < 1: sqrt(1 - t²)·(0.55 + 0.45t), else 0.

### saint(p, W, H, s): one tall light with a figure of plain shapes
p from the middle of the sill; s = seed. h1 = h3(vec3(s,1,2)), h2 = h3(vec3(s,4,9)), h4 = h3(vec3(s,8,5)). D = arch(p.x, p.y, W, H, 0.15). Painted in this order, back to front:
1. Lattice: q = vec2(p.x + 0.62 p.y, p.x - 0.62 p.y)/0.034, i = floor(q), f = |fract(q) - 0.5|. C = KA·tone(dot(i, (7.3, 3.7)) + s), L = 1; line((0.5 - max(f.x, f.y))·0.026, 0.0011).
2. Rays behind the head: hd = p - (0, 0.565); an = atan(hd.x, hd.y)/2π·24; rw = edge(an)/24·6.28·length(hd). put(min(rw, disk(hd, 0.082 + 0.012·mod(floor(an), 2))), even floor(an): KB·0.8, odd: KA·1.1, 0.0012).
3. Wings, only if h1 > 0.4, six feathers j = 0..5: w = vec2(|p.x|, p.y) - (0.066 - 0.004j, 0.535 - 0.016j); w = rot(0.10 - 0.05j)·w; d = 0.0145 - length(w.x, w.y - clamp(w.y, -0.215 + 0.034j, 0)). put(min(d, D - 0.0125), colour·tone(j + s + 9·step(0, p.x))·1.2, 0.0014), colour KC for j = 5, KB for the other even j, BONE·0.55 for the other odd j. If d > 0: line(w.x, 0.0007).
4. Robe: y = (p.y - 0.175)/0.36. bell = 0.030 + 0.030·pow(1 - sat(y), 1.6) + 0.014·sin(3.14·sat(y)), then bell *= 0.35·S(1.02, 0.86, y) + 0.65. body = min(min(bell - |p.x|, p.y - 0.175), 0.535 - p.y). sway = 0.012·sin(5y + 6·h2). u = (p.x + sway·(1 - sat(y)))/bell. fold = 3.2u + 0.35·sin(7y + s). side = floor(fold). cut = 5y + 0.37·side + 1.2u. Colour = (h4 < 0.55 ? KB : 0.55KA + 0.45KB)·tone(3·side + 5·floor(cut) + s). put(body, colour·(0.65 + 0.7·(1 - |2·fract(fold) - 1|)), 0.0022). If body > 0: line(edge(fold)·bell/3.2, 0.0011) and line(edge(cut)·0.36/5, 0.0011).
5. Hem: put(min(body, 0.0052 - | |bell - |p.x|| - 0.0062 |), KC·(0.6 + 0.5·tone(floor(26y) + s)), 0.0010).
6. Tunic: tn = min(0.008 + 0.014·(1 - sat(y)) - |p.x + 0.7·sway·(1 - sat(y))|, min(p.y - 0.19, 0.50 - p.y)). put(tn, mix(BONE, KC, h1 < 0.6 ? 0 : 0.5)·(0.34 + 0.45·tone(floor(7y) + s)), 0.0016). If tn > 0: line(edge(7y)·0.36/7, 0.0009).
7. Arms: ar = (|p.x|, p.y), a0 = (0.036, 0.475), a1 = (0.012, 0.405), ab = a1 - a0. ad = 0.0125 - length(ar - a0 - ab·sat(dot(ar - a0, ab)/dot(ab, ab))). put(ad, (h4 < 0.55 ? KA : KB)·0.95, 0.0016). Hands: put(disk(ar - a1, 0.0085), BONE·1.1, 0.0012).
8. Halo: put(disk(hd, 0.043), KC·1.15, 0.0022); line(length(hd) - 0.034, 0.0009); if length(hd) lies between 0.034 and 0.043: line(edge(an)/24·0.24, 0.0008).
9. Neck: put(box(hd + (0, 0.032), (0.008, 0.012)), BONE, 0.0012). Face: fc = 0.0205 - length(hd·(1.22, 0.9) + (0, 0.001)); put(fc, BONE·1.35, 0.0018). If fc > 0: the nose line(max(|hd.x| - 0.0004, |hd.y + 0.002| - 0.0075), 0.0006) and two closed eyes line(max(|length(|hd.x| - 0.0082, hd.y - 0.002) - 0.0042|, hd.y - 0.0008), 0.0006).
10. If h2 > 0.5 a crown: put(min(box(hd - (0, 0.026), (0.018, 0.011)), 0.034 + 0.012·|fract(82·hd.x) - 0.5| - hd.y), KC·1.3, 0.0014). Else hair: put(min(fc, hd.y - 0.006), KB·0.7, 0.0012).
11. What the hands hold: g = p - (0, 0.405), w = floor(5·h3(vec3(s, 6, 6))).
   - w = 0, a flower: put(disk(g, 0.027), KA·0.9, 0.0018); put(foil(g, 6, 0.0085, 0.0165), KC·1.3, 0.0012).
   - w = 1, a black hole in gold: put(disk(g, 0.030), KC·1.2, 0.0018); put(disk(g, 0.016), vec3(0.02), 0.0018).
   - w = 2, a gem: put(box(rot(0.785)·g, vec2(0.022)), BONE·1.3, 0.0018); put(box(rot(0.785)·g, vec2(0.010)), KB·1.2, 0.0014).
   - w = 3, a star: put(disk(g, 0.028), KA·0.8, 0.0018); a8 = |fract(atan(g.x, g.y)/2π·8 + 0.5) - 0.5|; put((0.027 - 0.034·a8 - length(g))·0.7, KC·1.4, 0.0012).
   - else, a small window: put(arch(g.x, g.y + 0.028, 0.021, 0.060, 0.026), KC, 0.0018); put(arch(g.x, g.y + 0.018, 0.011, 0.040, 0.018), KA·1.3, 0.0012).
12. Foot: m = p - (0, 0.092). put(min(0.168 - p.y, D - 0.001), KB·0.55·tone(floor(2.55·atan(m.y, m.x)) + s), 0.0022). If p.y < 0.168: line(edge(atan(m.y, m.x)/2π·8)/8·6.28·length(m), 0.0011). Then put(disk(m, 0.060), KA·0.9, 0.0020); put(foil(m, h2 < 0.5 ? 4 : 6, 0.024, 0.030), KC·(0.8 + 0.3·h1), 0.0015); put(disk(m, 0.018), KB·1.2, 0.0015).
13. Canopy: c = 0.660 + 0.10·(1 - |p.x|/W) - p.y; t = |p.x|/0.07; cn = min(c, p.y - 0.632 - 0.030·(1 - t²)). put(min(cn, D - 0.001), KC·(0.45 + 0.45·tone(floor(44·p.x) + s)), 0.0020). If cn > 0: line(edge(44·p.x)/44, 0.0010). put(foil(p - (0, 0.704), 3, 0.011, 0.012), KA·1.2, 0.0012).
14. Beaded border: e = floor(p.y/0.026), but above p.y = H - 0.16 it is floor(6·atan(p.x, p.y - H + 0.16)). put(0.0125 - D, (even e: KB, odd: KC)·(0.7 + 0.4·tone(e + s)), 0.0016). If D < 0.0125 and p.y < H - 0.16: line(edge(p.y/0.026)·0.026, 0.0011).
15. The light burns brightest round the head: C *= 0.52 + 0.75·exp(-dot(hd, hd·(30, 9))) + 0.25·exp(-200·dot(m, m)).

### rose(p, r, n, s): a round window
k = atan(p.x, p.y)/2π·n. C = KA·tone(floor(k + 0.5) + s), L = 1. put(foil(p, n, 0.30r, 0.66r), even floor(k + 0.5): KB, odd: 0.8KB + 0.25KC, 0.0016); put(foil(p, n, 0.13r, 0.68r), KC·1.1, 0.0011); put(disk(p, 0.36r), KA·1.1, 0.0018); put(foil(p, n, 0.10r, 0.22r), KC, 0.0011); put(disk(p, 0.13r), KB·1.3, 0.0011).

### main
u = gl_FragCoord.xy·P. bay = floor(4·u.x). ph = (fract(4·u.x) - 0.5)·2·HALF. la = (u.y - 0.5)·π. xr = tan(ph), yr = tan(la)/cos(ph): the spot on a flat wall one unit away. x = xr/K, y = yr/K + 0.22: the same spot on the drawing. px = π·P.y·(1 + 0.8·yr²)/K. g = vec3(0), st = 0 (stone), ax = |x|. grain = 0.7 + n3(vec3(60x, 60y, bay))·n3(vec3(14x, 9y, bay + 7)).

**Wall, when -1.2 < y < 0.78:**
- Courses: row = floor(y/0.055), cx = x/0.13 + 0.5·mod(row, 2), j = vec2(edge(cx)·0.13, edge(y/0.055)·0.055). st = 0.26·(0.8 + 0.4·h3(vec3(row, floor(cx), bay)))·S(0, 0.004, min(j.x, j.y)); st *= 1 - 0.75·S(0.10, 0.045, 0.268 - ax).
- The great window, O = arch(x, y + 0.50, 0.205, 1.17, 0.36): st = max(st·S(0.028, 0.040, -O), 0.62·mould(-O - 0.019, 0.009)); st = max(st, 0.45·mould(-O - 0.006, 0.005)); if O > -0.001: st = 0.30 + 0.35·S(0.02, 0, O).
- If O > 0: p = (ax - 0.101, y + 0.49), D = arch(p.x, p.y, 0.090, 0.86, 0.15) (two lights, mirrored); o = (x, y - 0.475), R = disk(o, 0.092); M = min(min(O - 0.012, -D - 0.011), -R - 0.011).
  If y > 0.2: C = KA·0.9·tone(floor(21y) + 3·step(0, x)), L = 1, put(M - 0.009, KB·0.9, 0.0013), show(M, g, st).
  Then st = max(st, 0.75·mould(-D - 0.0055, 0.005)·step(D, 0)) and the same with R.
  If D > -px: saint(vec2(x > 0 ? p.x : -p.x, p.y), 0.090, 0.86, 2·bay + step(0, x) + 3), show(D, g, st). If R > -px: rose(o, 0.092, even bay ? 8 : 6, bay), show(R, g, st).
- Gallery, when -0.665 < y < -0.525: c = clamp(floor(x/0.104 + 0.5), -2, 2), p = (x - 0.104c, y + 0.595), D = foil(p, 4, 0.0215, 0.0215), but -1 if |c| > 1.5. st = 0.30 + 0.5·mould(-D - 0.007, 0.006)·step(D, 0) + 0.5·mould(|p.y| - 0.061, 0.006). even = mod(c, 2) < 0.5. C = even ? KB : KA, L = 1; put(disk(p, 0.021), KC, 0.0014); put(foil(p, 4, 0.006, 0.010), even ? KA·1.2 : KB·1.2, 0.0011); show(D, g, st).
- Lower windows, when y < -0.675: c = clamp(floor(x/0.137 + 0.5), -1, 1), p = (x - 0.137c, y + 1.12), D = arch(p.x, p.y, 0.054, 0.415, 0.09). st = max(st, 0.65·mould(-D - 0.008, 0.0065)·step(D, 0)). r = floor(p.y/0.098), s = 3·bay + c + 5r, m = (p.x, p.y - 0.098·(r + 0.5)). Lattice q = vec2(p.x + p.y, p.x - p.y)/0.030, i = floor(q), f = |fract(q) - 0.5|. The middle window (c = 0) uses first = KB, second = KA; the others first = KA, second = KB. C = first·tone(dot(i, (7.3, 3.7)) + s), L = 1; line((0.5 - max(f.x, f.y))·0.021, 0.0011); put(disk(m, 0.041), second·0.95, 0.0020); put(foil(m, mod(r + c, 2) == 0 ? 4 : 5, 0.0145, 0.0190), KC·1.05, 0.0014); put(disk(m, 0.010), first·1.2, 0.0012); show(D, g, st).
- Piers, last, over everything: t = 0.26795 - ax. If t < 0.060: g = 0, st = 0; cap = S(0.016, 0, |y - 0.60|) + S(0.02, 0, |y + 1.17|) + 0.6·S(0.008, 0, |y + 0.595|). Three shafts, first that fits: a = t/0.0235 < 1: st = sqrt(1 - a²)·(0.35 + 0.65a)·0.9; |b| < 1 with b = (t - 0.034)/0.0115: st = sqrt(1 - b²)·(0.55 + 0.45b)·0.85; |d| < 1 with d = (t - 0.052)/0.0075: st = sqrt(1 - d²)·(0.6 + 0.4d)·0.7. Then st = mix(st, 0.55 + 0.4·sat(1 - t/0.06), 0.75·sat(cap)).

**Floor, when y <= -1.2**, a wheel of glass under the hole: r = -1.42·K/yr (1 at the wall, 0 straight below), p = (xr·r, r), w = 0.1989·r, px = π·P.y·(1.05 + r²/1.05), st = 0.25.
- r > 0.585: D1 = arch(p.x, r - 0.60, w - 0.012, 0.36, 0.20). C = KA·tone(floor(p.x/0.055) + 3·floor(18r) + bay), L = 1; line(edge(18r)/18, 0.0016); m = p - (0, 0.765); put(disk(m, 0.088), KB, 0.003); put(foil(m, 8, 0.021, 0.055), KC, 0.002); put(disk(m, 0.030), KA·1.3, 0.002); put(0.016 - D1, KC·0.8, 0.002); st = max(st, 0.6·mould(-D1 - 0.010, 0.008)·step(D1, 0)); show(D1, g, st). If r > 0.75, the corners: D2 = min(min(-D1 - 0.024, 0.965 - r), w - |p.x| - 0.006); C = KB·0.8, L = 1; put(D2 - 0.014, KC·0.9, 0.002); show(D2, g, st).
- else r > 0.49: c = floor((xr/0.1989·0.5 + 0.5)·3); m = (p.x - ((c + 0.5)/3 - 0.5)·2w, r - 0.537); D = disk(m, 0.031); C = c == 1 ? KB : KC, L = 1; put(disk(m, 0.017), KA, 0.002); show(D, g, st).
- else: D = min(0.475 - r, min(w - |p.x| - 0.008, r - 0.16)); C = KB·tone(floor(14r) + bay), L = 1; line(edge(14r + 4ax)/14, 0.0018); m = p - (0, 0.37); put(disk(m, 0.050), KC, 0.0025); put(disk(m, 0.025), KA, 0.002); show(D, g, st). If r < 0.15: C = r < 0.08 ? KC·1.3 : KA, L = 1, show(min(0.145 - r, |r - 0.08| - 0.004), g, st).

**Vault, otherwise:** r = (π/2 - la)/(π/2 - atan(0.56·K·cos(ph))) (1 where it springs, 0 overhead), w = 1.17r, p = (ph·w, w), px = π·P.y·1.1, s = 1 - r. pier = HALF·w - |p.x|, mid = |p.x|. reach = HALF·(1 - S(0, 0.62, s)). tie = | |ph| - reach |·w·0.8. ringA = 1.17·|r - 0.60|, ringB = 1.17·|r - 0.27|. pr = 0.012 + 0.024·S(0.16, 0, s).
- Glass: D = min(min(pier - pr, tie - 0.0085), min(ringA - 0.010, ringB - 0.010)); D = min(D, 1.17·(s - 0.022)); if r < 0.58, D = min(D, mid - 0.006).
- Ribs: q = pier < pr ? pier/pr : min(tie/0.0085, min(ringA, ringB)/0.010); if r < 0.58, q = min(q, mid/0.006); if s < 0.022, q = min(q, |s - 0.011|/0.011). st = q < 1 ? 0.75·sqrt(1 - q²) : 0.1.
- Stars: inside = |ph| < reach. c = p/0.062 + (0.5, 0), i = floor(c), f = (fract(c) - 0.5)·0.062. Colour: r > 0.60 ? (inside ? KA : KB·0.8) : r > 0.27 ? KA·0.9 : KB, times tone(dot(i, (3.7, 7.1)) + bay); L = 1; line(min(0.031 - |f.x|, 0.031 - |f.y|), 0.0014); put(foil(f, 5, 0.006, 0.0085), KC·1.2, 0.0012).
- If r > 0.60 and inside: m = (p.x, w - 0.985); put(disk(m, 0.080), KB, 0.0025); put(foil(m, 8, 0.021, 0.050), KC, 0.0018); put(disk(m, 0.026), KA·1.3, 0.0018).
- show(D, g, st). If r < 0.10: C = r < 0.045 ? KC·1.4 : KB, L = 1, g = 0, st = 0.5, show(min(0.082 - r, |r - 0.045| - 0.005), g, st).

**End:** wash = 0.72 + 0.5·n3(vec3(34x, 34y, 3·bay + 1)) + 0.18·(n3(vec3(160x, 60y, bay)) - 0.5). o = vec4(min(g·wash·0.62, 1), sat(st·grain)). Inside max/sqrt never let a negative number under a root.

## A2. SETUP: new uniforms
Add `sampler2D Panes, Burn; float Shaft, Big; vec4 Waves, Spark;`. Waves = (r1, k1, r2, k2). Spark = direction and strength.

## A3. SKY: the vault goes, the cathedral comes
Remove `rib` and `vault`. Keep starLayer. New function
`vec3 choir(vec3 d, vec3 dx, vec3 dy, float fp, vec4 n, out float dark)`: d the direction, dx and dy its change per pixel, n the Sky lookup, dark = how well stars show here.
1. hz = max(d.x² + d.z², 1e-5), sh = sqrt(hz). t = (atan(d.z, d.x)/TAU + 0.5)·16, id = floor(t), fx = t - id, ph = (fx - 0.5)·TAU/16, c = 1 - ph²/2. x = ph·(1 + 0.3333ph²)·1.3477, y = d.y/(sh·c)·1.3477 + 0.22, la = asin(clamp(d.y, -1, 1)). These are the drawing's x and y again.
2. Which of the four painted bays: kind = mod(5·id + floor(id/4), 4); mirrored when mod(floor(id/4) + id, 2) > 0.5: sgn = -1, else 1. uv = ((kind + 0.5 + (fx - 0.5)·sgn)/4, la/π + 0.5).
3. Its change per pixel, without the seam of atan: G(e) = (sgn·dot((-d.z, d.x), e.xz)/hz·16/TAU/4, e.y/max(sh, 0.05)/π). g = textureGrad(Panes, uv, 0.8·G(dx), 0.8·G(dy)).
4. Which window: y < -1.2: row 7 if y > -2.21, else 8. y < -0.675: 5 + clamp(floor(x/0.137 + 0.5), -1, 1). y < -0.51: 3. y < 0.78: row 2 (the rose) if y > 0.22 and length(| |x| - 0.101 | + 0.08, y - 0.22) > 0.176, else 0 left (x < 0) or 1 right. Above: 9 if la < 0.865, else 10. on = 2·texelFetch(Burn, ivec2(int(mod(id, 16)), int(row)), 0).r.
5. In bays with mod(id, 3) > 1.5 colours A and B change places: g.rgb = g.grb.
6. Colours by act (pal3): A (0.02, 0.10, 1.0) | (0.25, 0.035, 1.0) | (0.75, 0.006, 0.02). B (0.62, 0.012, 0.045) | (0, 0.31, 0.19) | (0.20, 0.004, 0.035). C (0.88, 0.45, 0.10) | (0.80, 0.48, 0.22) | (0.88, 0.28, 0.035). White W (0.95, 0.80, 0.62) | (0.85, 0.80, 0.78) | (1, 0.62, 0.40). A lookup q becomes a colour so: l = min of its r, g, b; tint(q) = A(q.r - l) + B(q.g - l) + C(q.b - l) + W·l. Work the four colours out ONCE per pixel into four globals at the start of choir (not inside tint, which is called up to three times).
7. day = 0.72 + 0.7n.g + 0.5n.r + 0.12·S(-0.9, 0.6, y). amp = mix(0.74, 0.46, Quiet). col = tint(g)·(0.030 + on·amp·day).
8. Light spilt on the stone: spill = 0; if (on > 0.02) spill = tint(textureLod(Panes, uv, 6))·on. col += g.a·((1, 0.74, 0.5)·(0.020 + 0.02n.r) + spill·0.55·amp + (1, 0.6, 0.3)·0.015·Shaft). col += spill·0.05·amp. dark = 1 - 0.9·sat(1.5·on) - 0.55·g.a.
9. If Shaft > 0, coloured beams through the dust: h = 0.45 - y; t2 = t - 0.26h; b2 = fract(2·t2) - 0.5; wide = 0.10 + 0.10·sat(h); ray = exp(-b2²/wide²)·(0.35 + 1.3·S(0.3, 0.8, textureLod(Gas, vec2(0.83·t2, 0.31), 1.5).r)); side = floor(2·t2); beam = tint(textureLod(Panes, vec2((side + 0.5)/8, 0.52 + 0.03·mod(3·side, 5)), 5.5)); beam = beam·beam/(dot(beam, vec3(0.33)) + 0.01). col += beam·ray·on·Shaft·1.9·amp·S(0, 0.25, h)·exp(-1.3·sat(h - 0.2))·(0.45 + 1.2n.b + 0.8n.g).

`sky` becomes `vec3 sky(vec3 d, vec3 dx, vec3 dy, float fp, float wave)`: n as before; c = choir(...)·Vault·(1 + wave). If Spark.w > 0: c *= 1 + 1.5·Spark.w·exp(-14·max(0, 1 - dot(d, Spark.xyz))). The two star layers as before, each multiplied by mix(1, dark, Vault), and both inside one `if (dark > 0.12 || Vault < 0.5)`.

## A4. RIPPLE, a new string used by the scene programs: rings running out
`void ripple(float b, vec3 L, inout vec3 v, inout float wave, inout vec3 shine)`: b how far the ray passes from the hole, L the normal of its plane, v its way. For i = 0, 1 with (r, k) = Waves.xy, Waves.zw; skip if k <= 0:
- w = 0.55 + 0.09r, q = (b - r)/w, an = atan(dot(L, U), dot(L, S)) (U and S are the camera vectors; HEAD's S alias is undefined in SETUP, so write smoothstep in full here).
- push = k·sin(2q)·exp(-0.35q²)·(1 + 0.35·cos(2an)). v += cross(L, normalize(v))·push·0.13. wave += 2.8k·exp(-0.8q²).
- glow = S(0.30, 1, k)/(1 + 0.05r²); skip the rest if glow <= 0.
- The front is a ring of white fire with a glory of pointed rays: x = (b - r)/(0.5 + 0.07r), light = 0. For m = 0, 1: t = an/TAU·(m == 0 ? 64 : 150); h = h3(vec3(floor(t), float(2i + m), 4)); g = |fract(t) - 0.5|·2; l = m == 0 ? 0.5 + 1.3h² : 0.25 + 0.8h²; y = x > 0 ? x/l : -x/(1.6·l); light += S(0, 0.25, 1 - g - y)·(1 - sat(y))·(m == 0 ? 0.8 : 1).
- core = exp(-min((x/0.10)², 40)). shine += glow·(mix((1, 0.93, 0.82), (1, 0.70, 0.34), sat(0.14r - 0.3))·core·6 + mix((1, 0.86, 0.62), (1, 0.52, 0.16), sat(|x|))·light·1.9 + (1, 0.62, 0.30)·0.30·exp(-1.2·min(x², 40))).

`stepAt` moves from MARCH into this string, unchanged, so that both ray programs have it. RIPPLE stands before MARCH.

## A5. MARCH: small changes
- `Big` is the horizon radius: E0 = 1 - Big·h2/(r·r·r); the condition `bb > 2.6` becomes `bb > 2.6 * Big` and inside acos -2.598·Big/bb; `r < 1.0` (fell) becomes `r < Big`; both kicks 0.75·h2·p become 0.75 * Big * h2 * p; after the loop `r < 1.8` becomes `r < 1.8 * Big`; E3 = towards ? 1 - Big·h2/(…); bi = … - 2.594 * Big. With Big = 1 nothing changes.
- After the last kick, the rest of the bend from here to infinity: if (!fell) v -= 0.5 * Big * h2 * p / (r * r * r * r). (Without it straight stonework shows little steps.)
- Then vec3 way = SPACE(v), wave = 0, shine = vec3(0); if (Waves.y + Waves.w > 0.0) ripple(bb, Ln, way, wave, shine). d = normalize(way). The declaration of d, ddx, ddy, fp otherwise stays.
- Targets keep a dim neighbourhood, and in a fight the cathedral is calmer near the hole, where they fly: float shade = mix(1, mix(0.40, 1, smoothstep(4.0, 9.5, bb)), Quiet), declared just before `float ring = 0.0;`. Then in the front-to-back loop, in the branch that draws a target (b < 9), right after m has lost its part along e: shade = min(shade, 0.14 + 0.86·smoothstep(1.0, OA[k].z, length(m))). (Not in a second set of six slots: that cost 6 % of a frame.) The sky line becomes c += tr · shade · drain(sky(d, ddx, ddy, fp, wave)).
- Just before `float open = …` add c += shine (so it lies over everything, and over the shadow of the hole too).

## A6. The program with two holes
scene(flags): if flags holds 'TWIN', return HEAD + SETUP + DISC + SKY + RIPPLE + TWIN (no figures, lamp, shell or pillars). Otherwise as before, with RIPPLE before MARCH.

New string TWIN. Uniforms `vec4 Two` (place and mass of the second hole; the first has mass 1 at the origin) and `float Form` (0..1 how formed it is).

`vec4 torn(vec3 x, vec3 d, vec2 f, float M)`: the glass disc at x once a second hole tears it; returns colour and cover like disc.
1. q = x - Two.xyz, sep = length(Two.xz), a = length(x.xz), b = length(q.xz). If min(a - IN, b/M - IN) < 0 and (a < IN or Form > 0.5): return vec4(0) (this also keeps disc() away from radii where its roots fail; do not drop it).
2. an = atan(x.z, x.x) - atan(Two.z, Two.x). lim = min(4.7M, 0.52·sep). grain = textureLod(Gas, vec2(0.32an + 0.35·log(a), 0.13a), 1).r - 0.45.
3. Its own small rose: mini = S(1.12·lim, 0.9·lim, b + 0.5·grain·M)·S(0.2, 0.9, Form). If mini > 0.01: turn (q.x, 0, q.z)/M and d by the angle 0.9·T in the xz plane with mat2(cos, -sin, sin, cos); g = disc(turned place, turned d, f/M); g.rgb *= 1.5; return g·mini.
4. Two arms: w = log(a/sep), ph = an + 1.9w. arm = max(pow(0.5 + 0.5cos(ph), 7)·S(0.5, -0.1, w), pow(0.5 + 0.5cos(ph + 3.14159), 7)·S(-0.3, 0.15, w)). tear = S(0, 1, Form). inner = S(0.62, 0.42, a/sep), outer = S(1.18, 1.5, a/sep). keep = max(max(inner, outer), 1.25·arm); keep = mix(1, S(0.30, 0.62, keep + 0.9·grain), tear). If keep < 0.01 return vec4(0).
5. Panes in a stream are drawn out: gap = (1 - max(inner, outer))·tear; turn = -1.2·w·gap. Rotate x and d by it: (cos·x.x - sin·x.z, y, sin·x.x + cos·x.z), with y = 0 for the place and d.y kept for the way. g = disc(…, f).
6. hot = gap·arm + 0.35·tear·exp(-3|w|); k = sat(grain + 0.45). g.rgb = g.rgb·(1 + 1.6·hot) + (1, 0.45, 0.12)·hot·g.a·(0.05 + 0.35k²). Return g·keep.

`main`: u, v0, Ln, pxa and gEdge exactly as in MARCH. bb = length(cross(E, v0)). M = max(Two.w·Form, 0.02). p = E, v = v0, c = 0, tr = 1, front = 1, dp = 0, s = 0, g1 = g2 = 0, fell = false, nd = 0, tight = 0.2/(M² + 0.6).
Loop, at most 190 steps:
1. q = p - Two.xyz, r1 = length(p), r2 = length(q). If 1/r1 + M/r2 > 1: fell, break (one common shadow when they touch). If r1 > Far.x and dot(p, v) > 0: break.
2. n = r2/M. dt = min(stepAt(r1), n < 2.6 ? M·mix(0.045, 0.21, sat((n - 1)/1.6)) : 0.11·r2 - 0.07·M).
3. Both pulls: k1 = cross(p, v), k2 = cross(q, v); v -= 0.75·(dot(k1, k1)·p/r1⁵ + M·dot(k2, k2)·q/r2⁵)·(dt + dp); dp = dt. (Powers multiplied out.)
4. If min(r1, n) > 2.2: front = tr (that is all this condition covers). ALWAYS, on every step, outside that condition, the light that circles a hole is counted: g1 += dt·exp(-((r1 - 1.5)/0.16)²); g2 += dt/M·exp(-((n - 1.5)/0.16)²).
5. z = p + v·dt. The disc lifts to meet the second hole: height(P) = P.y - Two.y·exp(-|P.xz - Two.xz|²·tight). y0 at p, y1 at z. If y0·y1 < 0 and nd < 5 and tr > 0.02: h = y0/(y0 - y1), x = mix(p, z, h); if length(x.xz) < OUT + 0.5: e = normalize(v); size = pxa·(s + dt·h)·(nd = 0: 1, 1: 3, else 9); f = vec2(size·(1 + 0.4/max(|e.y|, 0.12))); g = torn(x, e, f, M); c += tr·g.rgb; tr *= 1 - g.a; nd++. No dFdx inside the loop.
6. p = z, s += dt.
After it: r = length(p). If 1/r + M/length(p - Two.xyz) > 0.55: fell. If not fell: k = cross(p, v), v -= 0.5·(1 + M)·dot(k, k)·p/r⁴. wave = 0, shine = 0, ripple(bb, Ln, v, wave, shine). d = normalize(v), ddx, ddy, fp as in MARCH. If not fell and tr > 0.01: c += tr·drain(sky(d, ddx, ddy, fp, wave)).
Photon rings: ring = S(0.7, 2.6, g1) + S(0.7, 2.6, g2)·Form; c += front·ring·mix(pal3((1, .62, .24), (1, .66, .36), (1, .34, .1)), (1, .9, .7), 0.4 + 0.4·Heat)·(0.7 + 0.8·Heat). c += shine. lit and o as at the end of MARCH, with open = fell ? 0 : max(tr, 0.2).

# Part B. src/render.js

## B1. The windows (module level)
BAYS = 16, ROWS = 11, FAINT = 16. For each row, in order 0..10: latitude LAT = [-.16, -.16, .19, -.55, -.69, -.69, -.69, -.94, -1.25, .63, 1.16], sideways OFF = [-.075, .075, 0, 0, -.1, 0, .1, 0, 0, 0, 0], rank RANK = [0, 0, .12, .5, .35, .3, .35, .45, .8, .4, .75] (great windows first).
WINDOWS: for b = 0..15, w = 0..10: a = ((b + .5)/16 - .5)·2π + OFF[w], c = cos(LAT[w]), h = |sin((11b + w)·78.233 + 1.7)·43758.5453| % 1 → { at: 16w + b, d: [cos a·c, sin LAT[w], sin a·c], rank: RANK[w], order: h + .35·RANK[w], ph: 6.28h }. Sorted by order: this is the stable order in which they light.

## B2. init, programs, baking
- After BAKE_DISC compile BAKE_GLASS (local, `wall`); it is checked with the others and deleted after baking. After this.last: this.twin = scene(['TWIN']), checked and warmed like the other three. In the warm-up set nothing new.
- After this.bake(sky, disc): this.build(wall). It makes `this.panes`: N = 2048, texStorage2D with 12 levels RGBA8, drawn with the wall program (ready(), own framebuffer, viewport N×N, uniform P = 1/N, 1/N), generateMipmap, MIN LINEAR_MIPMAP_LINEAR, MAG LINEAR, WRAP_S REPEAT, WRAP_T CLAMP_TO_EDGE; if EXT_texture_filter_anisotropic is there, TEXTURE_MAX_ANISOTROPY_EXT = 4. And `this.burnt`: texStorage2D 1 level R8, 16×11, MIN and MAG NEAREST, both WRAP CLAMP_TO_EDGE. this.levels = null. Delete the framebuffer and unbind it.

## B3. burn(T, world): which windows burn, once a frame, before the views
1. want = clamp(world.choir || 0, 0, 1). fresh = no this.levels yet, or want < this.choir - .02 (a new run). If fresh: levels and flare = Float32Array(176), bytes = Uint8Array(176), this.on = new Set(), burnT = T.
2. dt = clamp(T - burnT, 0, .1); burnT = T; this.choir = want. n = FAINT + Math.round(want·(176 - FAINT)). spark = world.spark if its k > 0, else null.
3. If more than n are in `on`, take out the latest ones. While fewer: the next window is the first in WINDOWS not yet in `on`; but with a spark, and once FAINT are in, the one with the least distance |w.d - spark.d| + .35·w.rank. Add it; if not fresh and there is a spark, its flare = 1. `on` keeps the order of lighting.
4. For each window in `on`, in order: goal = (one of the first FAINT) ? .16 + .84·min(1, 5·want) : 1; level += (goal - level)·(fresh ? 1 : 1 - exp(-7dt)); flare *= exp(-2.2dt).
5. blaze = clamp(world.blaze || 0, 0, 1). For every window: breathe = 1 + .06·sin(1.3T + ph) + blaze·(.45 + .2·sin(7T + 3ph)); bytes[at] = min(255, 127.5·(.85·level·breathe + .9·flare)).
6. Upload with texSubImage2D (RED, UNSIGNED_BYTE) on texture unit 3 with UNPACK_ALIGNMENT 1, then set the alignment back to 4 and the active unit back to 0. No allocation in a frame unless something new is lit.

## B4. draw
- this.burn(T, world) once, before the loop over the views.
- Program: world.twin ? this.twin : nova … as before. With world.twin: uniform4f Two = twin.p, twin.m; uniform1f Form = clamp(twin.a ?? 1, 0, 1); no objects are drawn (skip this.objects; the lines and glass over the picture stay).
- After Gas: unit 2 = this.panes as Panes, unit 3 = this.burnt as Burn, then unit 0 active again. uniform4f Waves from world.waves (r and k of the first two, zeros for missing). uniform4f Spark from world.spark (d and k, or zeros).
- To the f1 list add Big: world.big ?? 1 and Shaft: clamp(world.blaze || 0, 0, 1).
- Rays in the last pass: (e.rays ?? .1) + .18·(world.blaze || 0) + .13·(world.jet || 0).
- After context loss everything here is made again by init().
