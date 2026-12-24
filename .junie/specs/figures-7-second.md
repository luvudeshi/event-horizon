# Spec: src/figures.js, page 7: the second version (new windows, bell, bead, feather)

Written by Claude Code. Junie changes the module from this page. Pages 1 to 6 describe the first version; **where this page or page 8 differs, it wins**; everything not mentioned stays exactly as it is. The notation is that of page 1 (S(e0, e1, x) is `smoothstep`, "Add" is `take`, all numbers are floats in GLSL).

## Kinds
`TYPES` gets `bell` [9, 1.9], `bead` [10, 2], `feather` [11, 1.95]. Two more global floats: `gV` (which window a drifter has, 0 to 3) and `gS` (the swing of the bell). `FIGURES` joins TOOLS, MAP, EYE, THING in this order; EYE is the constant of page 8.
More materials: 12.5 the inside of the bell and 13 its bronze; 14 a cut jewel.

## Shapes (in `map`)
**Kind 0, drifter: one gilded wheel, four different windows in it.** Replaces the whole branch.
1. q = p. yz pair by rot(.3); xz by rot(.62·sin(.8gPh)); xy by rot((1.5 if gV > 2.5, else .95)·gPh). Add (band(q, .95, .055, .1), 1, 0, 0).
2. gV < .5, *wheel in wheel*: e = petal(q.xy, 8, id); add (length(e.x, e.y - .96, q.z) - .17, 3, 0, id). Then q = p, and turn it as the first version's step 4 (xz by rot(.32·sin(.7gPh)), xy by rot(-1.1gPh), yz by rot(.2·cos(.7gPh))). Add (band(q, .7, .045, .06), 1, 0, 0).
3. else gV < 1.5, *rose*, six round lights set in the rim: e = petal(q.xy, 6, id). Add (torus((e.x, e.y - .9, q.z), .27, .05), 1, 0, 0). Add (max(length(e - (0, .9)) - .26, |q.z| - .03)·.9, 6, e.x, 9.1 + e.y). Add (band(q, .56, .03, .06), 1, 0, 0).
4. else gV < 2.5, *star*, whose points pierce the rim: e = petal(q.xy, 8, id). L = 1.24 if mod(id, 2) < .5, else 1.1. Add (max(.94|e.x| + .34(e.y - L), max(|q.z| - .07, .42 - e.y)), 1, 0, 0). Add (max(.94|e.x| + .34(e.y - L + .16), max(|q.z| - .1, .47 - e.y)), 6, e.x, 20 + e.y).
5. else, *whirl*, five curved sails: r = length(q.xy); w = q; xy pair of w by rot(1.5r); e = petal(w.xy, 5, id); w = (e.x, e.y, q.z + .55·e.x·S(.2, .6, r)). Add (max(box2(||w.x| - .3r - .02| - .028, |w.z| - .06), max(r - .95, .2 - r))·.7, 1, 0, 0). Add (length(e.x, e.y - 1.02, q.z) - .12, 1, 0, 0).
6. For all four, with the q as it now is: r = length(q.xy). Add (max(r - R, |q.z| - .02)·.9, 6, q.x, q.y), R = .68 if gV < .5, .54 if gV < 1.5, else .9. Add (length(q) - .23, 3, .3, 20).

The next three branches come after kind 7 and before the seraph's `else`.

**Kind 9, the bell**: a gilt yoke that hangs still, a bronze body, a clapper that swings the other way.
1. q = p. b = |q - (0, 1.02, 0)| - (.56, .07 + .05·S(.5, 0, |q.x|), .1). Add (length(max(b, 0)) + min(max of the three parts of b, 0) - .02, 1, 0, 0). Add (length(|q.x| - .62, q.y - 1.02, q.z) - .13, 1, 0, 0).
2. q.y -= .98. xy pair by rot(gS); yz by rot(.16 + .5gS). c = q (kept for the clapper). q.y += .98.
3. Add (torus((length(q.xz), q.y - .76, 0), .12, .045), 1, 0, 0).
4. u = clamp((.72 - q.y)/1.55, 0, 1) runs from 0 at the crown to 1 at the lip. k = 1 - min(4.2u, 1). R = .47·sqrt(1 - k²) + .1u + .36u⁵. th = .035 + .045·S(.12, 0, |u - .955|) + .018·S(.022, 0, the least of |u - .2|, |u - .27|, |u - .66|, |u - .72|). r = length(q.xz). d = max(|r - R| - th, max(q.y - .73, -q.y - .86)). Add (.62d, 12.5 if r < R - .5th, else 13, atan(q.x, q.z), u). (x first.)
5. xy pair of c by rot(-1.9gS). Add (cap(c, (0, -.5, 0), (0, -1.99, 0), .035), 1, 0, 0). Add (length((c + (0, 1.99, 0))·(1, .85, 1)) - .17, 1, 0, 0).

**Kind 10, the bead**: a long cut jewel held by gilt claws.
1. q = p, xy pair by rot(.1·sin(1.3gPh)), xz pair by rot(.7gPh). e = petal(q.xz, 8, id). y = |q.y|.
2. d = max((e.y, y)·(.86, .51) - .56, max((e.y, y)·(.62, .785) - .62, e.y - .62)). Add (max(d, y - .74), 14, id, q.y).
3. g = petal(q.xz, 4, id). w = (|g.x|, g.y, y). Add (min(cap(w, (0, .1, .93), (0, .5, .64), .055), cap(w, (0, .5, .64), (0, .66, .2), .05)), 1, 0, 0). Add (length(w - (0, .66, .2)) - .085, 1, 0, 0).
4. Add (length((q.x, y - .9, q.z)·(1, 1.5, 1)) - .2, 1, 0, 0). Add (torus((q.x, y - 1.13, q.z), .1, .038), 1, 0, 0).

**Kind 11, the feather** the seraph throws, quill first: q = p; q.y += .85; xy pair by rot(.1·sin(5gPh)); xz pair by rot(.5·sin(3.1gPh)); q.x += .1·sin(1.9·q.y). take(h, blade(q, 1.75, .3, -.06, 40)). Add (cap(q, (0, -.3, 0), (0, 1.5, 0), .03), 1, 0, 0).

## Setting up (page 4)
Right after `vis` declare `over` = 1. After gO = A.w:
- gV = 0. Kind 0: gV = floor(3a + .5), and then a = 0 (gA keeps the old a; it is not used by kind 0).
- gS = .07·sin(1.7gPh) + .42·a²·sin(9T). crack = gO for kind 9, else 0.
- bare = 0. **Kind 5 only**, the hole squeezes what stands behind it, so the seraph is drawn wide by as much; the width is the LENGTH of Q: wide = length(Q); Q /= wide; e = normalize(L - Q·(L·Q) + 1e-5); m = wide·m - e·(m·e)·(wide - 1); d = wide·d - e·(d·e)·(wide - 1); d /= length(d) (keep it in a variable first); px *= .5 + .5wide; m -= d·(m·d); size /= wide; x = length(m).
- Kind 5 and gO > 2: this is its second form. bare = gO - 3 + .001; gO = 1; and vis = mix(tr, max(tr, .6), S(.04, .2, tr)), over = vis.
- kin is 0 for kinds 5 and 9, else gO. Call joints() only for kind 5 with bare = 0.

The chain is now: **if bare > 0 and fl <= 0**, the second form: zz = Q, xx = normalize(cross((0, 1, 0), zz)), yy = cross(zz, xx), M as in page 4; s = eyeForm(M m, M d, M L, px, a, bare, hurt, add) (page 8, a vec4 with its colour already multiplied by its cover); al = s.a; body = s.rgb/max(al, 1e-3); halo = .85. **Else if ty is not 8 and fl <= 0**, the living thing as before. **Else if ty is 8** (and only then; a broken seraph takes none of the three), the bolt.

## The living thing: changes to the ray
- Frame of kind 11: yy = normalize(V·(d_Q·.85) - Q + (0, 1e-3, 0)) with d_Q = Q·V; xx = normalize(cross(yy, V)); zz = cross(xx, yy).
- Rb: kind 9 1.42, kind 10 1.3, kind 11 1.35.
- Kind 11, before `if (q > 0)`: a feather is long and thin, look only near its own line: s1 = clamp((ro.y - b·rd.y)/max(1 - rd.y², .02), -1.3, 1); g = ro - (0, s1, 0); g -= rd·(g·rd); if g·g > .24: q = -1.
- n is 16 for kind 11. Its step factor is .95 (instead of .72).
- **One loop, one call of `map`.** The program is much quicker to build if the big `map` is written into it once. So step 7 and the two slopes of "The surface" become one loop. Before it: ee, n1, n2 (as on page 4), gg = (0, 0), an int look = 0. For i = 0 .. n + 2:
  - at = ro + rd·t if look is 0 (then the seraph's skip as before, with at in place of z: it may `break` or `continue`); else at = ro + rd·bt + (n1 if look is 1, else n2)·ee.
  - h = map(ty, at). This must be the only call of map in the whole module.
  - look is 1: gg.x = h.x - best, look = 2, continue. look is 2: gg.y = h.x - best, break.
  - Keep the nearest (best, bt, hb) as before.
  - If (h.x < e and h.y > 0) or t > tm or i >= n - 1: when best > e + 1.1px, or hb.y is between 6.5 and 7.5, break; otherwise look = 1, continue.
  - The step forward as before.

  Afterwards al as before; in the surface p and h as before, and N for materials other than 7 from gg = clamp(gg/ee, -1, 1).
- light *= 1.6 for kinds 9 and 10 (next to kind 0's 1.9).

## Surfaces (page 5)
**2, feather.**
- The great wings of the seraph shine more: in g2 for row <= .5 the first colour is [.05, .07, .9]; in X the part for code >= 200 is .46·mix(1.5, .6, S(.25, .8, v))·(…as before).
- Kind 11: g = mix([.3, .5, 1], [.02, .06, 1], S(0, .4, v + .25hs)), g2 = [.4, .03, .9], strength = 2.1. After step 7: ch = v - .8 + .3·(n3((3·h.z, 7v - 1.5T, 4)) - .5); body = body·(1 - .93·S(-.02, .06, ch)) + [.8, .7, 1]·e^(-400·ch²)·2.4; body += [1, .8, .6]·S(.72, 1, au)·1.1.

**6, the drifter's panes.** r, an as before. fold = 8, 6, 16, 10 for gV 0, 1, 2, 3. n8 = an/TAU·fold, plus r·fold·1.5/TAU if gV > 2.5. id = floor(n8). f = (fract(n8) - .5)·TAU/fold·r. w = 3.1416/fold·r. D1, g as before and deep = .6·S(.6, .2, r). Then
- gV > 2.5: D1 = min(w - .016 - |f|, r - .25); g = [.02, .85, .3] if mod(id, 2) < .5, else [.3, 1, .12]; deep = .5·S(.9, .3, r).
- else gV > 1.5: point = h.w > 15; D1 = min(|h.z| - .012, |h.w - 20.62| - .012) if point, else min(w - .012 - |f|, |r - .47| - .014); g = [.12, 1, .42] if point, [0, .8, .36] if r < .47, else [0, .3, .16]; deep = .5 if point, else .3.
- else gV > .5: rl = length(h.z, h.w - 10); lobe = h.w > 5; pet = .19 - length((f, r - .34)·(1, .8)); D1 = min(|rl - .13| - .01, .25 - rl) if lobe, else |pet| - .012; g = [.5, 1, .2] if lobe and rl < .13, [0, .85, .3] if lobe, [.02, 1, .42] if pet > 0, else [0, .4, .2]; deep = .45.

ed as before (after these). body = g·(ed·(.35 + .75thru)·(.5 + 1.1·n3((7·h.z, 7·h.w, 1))^1.5 + deep) + .02) + gilt·.25·(1 - ed) + white·key·.6.

**12.5 and 13, the bell** (branch: h.y > 12.2 and mt is not 14; it stands before the test for 12): cast bands, an arcade of little windows, a row of roses.
1. u = h.w. inside = h.y < 12.8. ax = (fract(h.z/TAU·14 + .5) - .5)·TAU/14. rr = .47 + .1u. hi = S(.045, .012, px).
2. D = arch(ax·rr, (.6 - u)·1.55, .085, .44, .16). line = S(.012 + px, 0, |D - .012|) + S(.01 + px, 0, |ax·rr|)·step(0, D).
3. ro1 = ((fract(h.z/TAU·22) - .5)·TAU/22·.72, (u - .82)·1.55), rs = length(ro1), an = atan(ro1.y, ro1.x). line += S(.01 + px, 0, |rs - .055 - .012·cos(4an)|) + S(.02 + px, 0, rs).
4. bands = S(.026, .012, the least of |u - .2|, |u - .27|, |u - .66|, |u - .72|) + S(.9, .925, u) + S(.12, .06, u). patina = n3((5·sin(h.z), 9u, 5·cos(h.z))).
5. bronze = [.5, .15, .03]·(.02 + .5·dl²·light + .7·env²·sat(.7·R0.y + .4) + 1.1·hot·light) + [1, .66, .34]·(key + .3fr). bronze = mix(bronze, bronze·[.25, .75, .6] + [.004, .02, .014], .7·S(.45, .8, patina)).
6. body = mix(bronze·mix(1, .55 + .9·step(0, D), .5hi), gilt·1.15 + [.05, .02, .003], sat(sat(line)·hi + bands)).
7. If D > .02 and .3 < u < .66: body = mix(body, [.012, .03, .1] + [.02, .09, .6]·(.4 + 1.6a)·S(.02, .05, D), .85hi).
8. If inside: body = [.05, .016, .004]·(.3 + dl) + [1, .5, .14]·.5·(crack + .6a).
9. Cracks climb from the lip and let the light out. cr = 0, gw = 0. For i = 0 .. 3 (f = float(i)): on = sat(4.6·crack - .95f); if on <= 0 break. c0 = .22, -.5, 1.05, -1.25. top = mix(1, (.1 if i is 0, else .3 + .12f), on). z1 = 9u + 3f. zig = (|fract(z1) - .5| - .25)·.26 + (|fract(2.7·z1 + .3) - .5| - .25)·.13. w = (.006 + .034·on·S(top, 1.05, u))·S(top - .02, top + .1, u). dx = |h.z - c0 - zig - .25(u - 1)(f - 1)|·(rr + .3u³) - w. live = S(top - .02, top + .05, u). cr = max(cr, S(.006 + px, -.3px, dx)·live). gw += e^(-14·max(dx, 0))·live·on.
10. pul = .8 + .2·sin(9T) + 1.4a. body = body·(1 + .9a) + [1, .4, .08]·gw·.6·pul. body *= 1 - .8·S(0, .5, gw)·(1 - cr)·S(.55, .95, gw). body = mix(body, [1, .8, .46]·4.4·pul, cr).

**14, the cut jewel.** in1 = p + refract(rd, N, .6)·.55. a8 = atan(in1.z, in1.x)/TAU·8 + 100. tri = 1 - 2·|fract(a8) - .5|. f1 = hash1(floor(a8) + 7·step(0, in1.y) + 3·h.z). cut2 = .3 + .42tri - |in1.y|.
body = mix(col·[.16, .1, .3], col·(.5 + .7f1), S(-px, px, cut2))·(.55 + .5thru + .6dl). body += col·[1.5, 1, 1]·e^(-9·in1·in1) + [1, .3, .2]·.5·S(.03 + px, 0, |cut2|). body *= .5 + hash1(h.z + 5·step(0, h.w)). body = mix(body, gilt, S(.05 + px, .05, |h.w|)). body += [1, .8, .72]·(.6key + .14fr). tw = (.5 + .5·sin(2.3T + 9f1))^24. body += [1, .9, .85]·tw·step(.55, f1)·1.4.

## Glows (page 6, part I; new branches at the head of the chain)
- **11**: ax = normalize(V·((Q·V)·.85) - Q + (0, 1e-3, 0)). du = d·ax. t = clamp((m·ax)/max(1 - du², .05), -.9, 2.8). g = m - ax·t; g -= d·(g·d). r2 = length(g). wd = .1 + .24·S(-.9, .8, t)·S(3.2, .9, t). core = e^(-r2²/wd²). If core > .02: fm = n3(4g + ax·(1.6t - 6T)), f2 = n3(10g + ax·(3t - 9T)), add += mix([.45, .55, 1], [.3, .02, .9], S(0, 1.6, t))·core·(.08 + 3·fm²·f2)·S(2.4, 1.3, t)·(1 - .8al). Then add += [.12, .2, 1]·e^(-3·dist(.5))·.16·(1 - al). halo = .8.
- **9**: ring = sin(24x - 26T). add += [1, .5, .14]·e^(-3·dist(.8))·(.1 + .5a + .3crack)·(1 - al). add += [1, .62, .25]·a·.3·S(.2, 1, ring)·e^(-2.5·dist(.9))·(1 - al). halo = .7.
- **10**: add += col·e^(-4·dist(.6))·.16·(1 - al).

## Broken (part III) and the finish (part IV)
- fea is true for kind 11 too. sz: when bare > 0 the first bracket is .07 + .15·r.y. Glass of kind 9 (after kind 5's line): mix([1, .42, .08], [.8, .22, .04], r.z).
- After the loop, before `body = sb`: dark = 0. If bare > 0 and sa < .98, the bare eye falls in on itself, its pupil eats it, then it shrinks to a point: Re = .5·S(0, .55, fl) + .02; xx = normalize(cross((0, 1, 0), Q)); M = transpose(mat3(xx, cross(Q, xx), Q)); b = m·d; g = Re² - m·m + b². If g > 0: eye1 = ball(M m, M d, -b - sqrt(g), Re, M L, px, 1, 0, S(.95, .35, fl)) (page 8; no `hurt`: the pupil must stay black); in1 = S(0, 3px, sqrt(g))·(1 - sa); sb = (sb·sa + eye1.rgb·in1)/max(sa + in1, 1e-3); sa += in1; dark = in1.
- The last glow is times (1 - dark).
- Finish, step 2: c *= mix(1, sh, .62·over).
