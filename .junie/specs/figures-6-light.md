# Spec: src/figures.js, page 6 of 6: glows, trains, breaking apart, the finish

Written by Claude Code from the first version of the game. Junie writes the module from this page. These are the last parts of `thing`; page 4 has its variables and says where each part (I to IV) belongs.

## (I) The glow of the living thing
Inside branch I but outside the test q > 0. One chain on ty. dist(c) below means max(x - c, 0).
- **0**: add += col·e^(-4·dist(.6))·mix(.2, .28, S(.02, .045, px))·(1 - al).
- **6**: add += col·e^(-3·dist(.7))·.16·(1 - al).
- **7**: add += mix(col, [1, .3, .1], hurt)·e^(-2.4·dist(.4))·(.34 + hurt)·(1 - al)·mix(1, .12, S(.012, .003, px)).
- **1**: add += [1, .22, .03]·e^(-3.6·dist(.6))·(.16 + .22·sin²(5.5gPh))·(1 - al).
- **2**: add += col·e^(-3·dist(.5))·.12·(1 - al).
- **3**, the comet's train, a hollow combed sheath of light behind the ring:
  - ax = -Q. du = d·ax. t = clamp((m·ax)/max(1 - du², .05), 0, 4.7). g = m - ax·t; then g -= d·(g·d).
  - sg = g·normalize(cross(ax, d)). w = .74·e^(-.22t). sh = .9·e^(-((|sg| - .82w)/(.13 + .02t))²) + .35·e^(-1.2·sg²/w²). (The square of a possibly negative number: in the first version it is `pow(value, 2.)`; use a product instead, which is the same where pow is defined and safe where it is not.)
  - comb = .35 + 1.1·n3((9sg/w, .7t - 5T, 3))² + .5·n3((23sg/w, .3t - 3T, 8))³.
  - add += mix([1, .84, .55], [1, .3, .05], sat(.24t))·sh·comb·e^(-.42t)·1.35·(1 - .7al)·sat(3t) + [1, .8, .5]·e^(-7·|x - .74|)·.35·(1 - al).
  - halo = .25.
- **4**, the diver's flame, narrow at the head, widest at the shoulders, drawn out to nothing:
  - ax = -Q, du = d·ax, t = clamp((m·ax)/max(1 - du², .05), -.75, 2.7), g = m - ax·t. Then t -= .4. Then g -= d·(g·d). r2 = length(g).
  - wd = .06 + .13·S(-1.15, .3, t); wd *= 1 - .85·S(.5, 3.1, t).
  - fm = n3(5g + ax·(1.7t - 6T)). f2 = n3(11g + ax·(3t - 9T)).
  - add += mix(mix([1, .75, .5], [1, .08, .4], S(-1.1, .1, t)), [.5, 0, .75], S(.6, 2.8, t))·e^(-r2²/wd²)·(.06 + 2.6·fm²·f2)·1.1·S(3.1, 1.2, t)·(1 - .9al) + [1, .6, .45]·e^(-26·|m - .68Q|²)·(1 + .7a)·.5·(1 - .6al).
  - halo = .4.
- **5**, the seraph: cor = n3(2m + (0, .5T, 0)).
  - add += [1, .06, .05]·e^(-2.6·dist(.3))·(.05 + .22cor²)·(1 + .5a + 2gB + 4hurt)·(1 - al).
  - add += [1, .34, .06]·e^(-3.4·dist(.55))·.30·(1 - min(gO, 1))·(1 - al).
  - halo = mix(.8, .9, min(gO, 1)).

## (II) The bolt (ty 8, and the living branch was not taken)
al = cover(.6 - x, 2px)·.9. body = mix(white, col, .3)·6. add += col·e^(-3.2·dist(.5))·1.2·(1 - al). halo = 0.

## (III) Broken (fl > 0): its own pieces fly outward, then the hole has them
g = 1 - fl. z1 = 1000 (nearest piece so far). out1 = 1 - (1 - g)^2.4. sa = 0. sb = black. fea = ty is 2, 4, 5 or 7 (its pieces are feathers). eye = (E - P)/size. close = S(.014, .005, px).
Number of pieces: 0 if x > A.z; else 36 for kind 5; else 14 if px > .008; else 20.

For i = 0 .. number-1 (n = float(i)); a ray that misses leaves with `continue`:
1. r = h33((n, 3·P.x, float(ty))). r2 = fract(r·(17.3, 23.1, 31.7)).
2. sz = (.13 + .3·r.y for kind 5, else .22 + .28·r.y)·(1 - .45g).
3. ce = normalize(r - .5 + .001)·(.3 + .35·r2.y + (.4 + 1.2·r2.x)·out1) + L·g²·(.6 + 1.1·r2.z).
4. w = ce - m; w -= d·(w·d). If w·w > 1.8·sz²: continue.
5. nn = normalize((sin(50·r.y + 7g·(r.z + .4)), cos(40·r.z + 6g), sin(30·r.x + 5g)) + .001). dn = d·nn; if |dn| < .06: dn = .06·sign(dn + 1e-5).
6. t = ((ce - m)·nn)/dn. If t > z1: continue. (A piece behind the camera is not excluded here.)
7. hh = m + d·t - ce. t1 = normalize(cross(nn, (1, 0, 0) if |nn.y| > .8, else (0, 1, 0))). t2 = cross(nn, t1). s = (hh·t1, hh·t2).
8. Declare `float au = 0., e;` in this order (au first; the form matters, see page 1). The distance inside its edge is e:
   - fea: v = .45·s.y/sz + .5; e = min(.3·sz·sqrt(max(4v(1 - v), 0)) - |s.x|, (1 - |2v - 1|)·sz); au = S(.018 + px, 0, |s.x|).
   - else kind 3: e = min(.13sz - |s.x|, 1.2sz - |s.y|).
   - else kind 1: s.x *= 1 + r.z (s stays changed); q1 = atan(s.y, s.x)·.7958; e = .5sz - length(s)·cos((fract(q1) - .5)·1.2566).
   - else: e = min(min(.5sz - .5·s.y - |s.x|, s.y + .8sz), 1.1sz - length(s)).
9. cv = S(-.4px, .6px, e)·S(.34, .17, sz/max(length(ce + hh - eye), .01)). If cv <= .02: continue. z1 = t.
10. gl = |reflect(d, nn)·L|^10. edge = S(.05 + px, 0, e).
11. k0, its glass, first that applies: kind 1: mix([1, .12, .01], [1, .6, .15], r.z). r2.y > .78: [1, .55, .16]. Kind 5: [.2, .03, .75] if r2.x > .55, else [1, .09, .05]. Kind 6: mix(col, [1, .55, .16], .4). Else col.
12. sb = k0^1.5·(.45 + .8·r.z + .55·(s.x + s.y)/sz)·(1 + 1.4fl²)·(1 - .85·(au if fea, else edge))·X + ([1, .72, .4]·.3 + .7k0)·gl·2.6, where X = 1 - .3·S(.05, .02, px)·(.5 + .5·sin(34·(s.y - |s.x|)/sz)) if fea, else 1. X is only a name on this page: write the choice `(fea ? … : 1.)` directly inside the product, with no variable.
13. If close > 0, near enough to see how it was made: cut1 = |s.y - .9|s.x| - .5·(r2.y - .5)·sz| if fea, else |2·s.x·(r.x - .5) + .7·s.y + .7·(r.z - .5)·sz|. le = min(e - .012, cut1·(1 if fea, else 1.2)). ream = .62 + .8·n3((34·s.x + 6·s.y, 5·s.y, 60·r.x)). sb *= mix(1, ream·(.06 + .94·S(.012, .022 + px, le)), close). sb += [1, .66, .3]·.12·close·S(.008 + px, 0, |e - .012|).
14. sa = cv (so the piece found last, which is the nearest, replaces the earlier one entirely).

After the loop: body = sb. al = sa·S(0, .16, fl). bl = e^(-x·(4.4 for kind 5, else 3.4)·(1 + 2.5g)). add += K·bl·fl³·3.2, K = mix([1, .2, .02], [1, .72, .3], bl) for kind 5, else mix(col, [1, .8, .5], .15 + .55bl). halo *= .6fl.

## (IV) The finish, for every thing
1. sh = 1 - halo·S(1.7, .5, x)·reach.
2. c *= mix(1, sh, .62).
3. c = mix(c, body, al·vis).
4. tr *= (1 - al)·sh.
5. c += add·reach·vis.
6. If ghost > 0: c = mix(c, gc, ghost), tr = mix(tr, gt, ghost).
