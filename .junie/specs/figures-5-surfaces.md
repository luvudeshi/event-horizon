# Spec: src/figures.js, page 5 of 6: how each material shines

Written by Claude Code from the first version of the game. Junie writes the module from this page. This is the middle of `thing` (page 4): p, h, N, rd, Lh, nv, fr, dl, thru, R0, key, hot, light, gilt, col, a, px, ty, mt are known. One chain of if / else if on mt sets `body`. White is [1, 1, 1]. The clock is gPh or T as written.

## 1 gilt
body = gilt.

## 2 a feather of leaded glass
Its coordinates: code = floor(h.w), v = fract(h.w) (0 root to 1 tip), au = |h.z| (0 spine to 1 edge), sd = step(0, h.z). row = step(9.5, mod(code, 20)) is 1 for the short front row. fine = S(.09, .02, px).
- s1 = v·(4 if row > .5, else 6) + hash1(code) - .35au. ce = floor(s1). f = |fract(s1) - .5|. hs = h3((ce + .5sd, code, 2)).
- ld (the lead) = mix(.82, S(.5, .44, f)·S(1.02, .84, au)·S(.04, .13, au), fine).
- barb = .75 + .35·sin((v·(40 if row > .5, else 70) - 7au))·fine.

Two glass colours, g at the root and g2 at the tip, first both col, then:
- **Kind 2**: g = mix([.012, .07, .9], [.03, .2, 1], hs), g2 = [.3, .66, 1]. If row > .5: g = mix([.02, .16, 1], [.1, .4, 1], hs), g2 = [1, .72, .3].
- **Kind 7**: g = mix(col, 1.7col + .02, hs), g2 = mix(1.6col, [1, .9, .74], .6). If row > .5: g2 = [1, .82, .5].
- **Kind 4**: hy = p.y - .4 + .12hs; g = mix([2.6, 1.3, .9], [1.1, .03, .4], S(-.8, -.42, hy)); g = mix(g, [.42, .02, .8], S(-.32, .4, hy)); g2 = mix(g, [.9, .25, 1], .5).
- **Otherwise, code < 200** (the crown): g = mix([1, .2, .015], [1, .05, .02], hs), g2 = [1, .6, .16].
- **Otherwise** (the great wings): if row > .5: g = mix([.75, 0, .02], [1, .05, .02], hs), g2 = [1, .28, .04]. Else g = mix([.5, 0, .03], [.16, 0, .14], hs), g2 = mix([.02, .03, .35], [.05, .10, 1.1], 1 - min(gO, 1)). Write this last case as two assignments, one for g and one for g2, each a single `row > .5 ? … : …`, not as an if with an else.

Then:
1. g = mix(g, g2, S((.35 for kind 2, else .5), 1, v)).
2. ao = mix(.45, 1.1, S(0, .5, v)) if row > .5, else mix(.12, 1.15, S(.12, .72, v)). If 100 <= code < 200: ao = 1.
3. wash = ao·(.55 + .8·n3((3·h.z + code, 14v, 2))).
4. strength: kind 5: X·(1 - .45a), where X = .62·mix(.35, 1.3, v) if code < 200, else .3·mix(1.5, .35, S(.25, .8, v))·(1 + 1.3(1 - min(gO, 1))). Kind 2: .95. Kind 7: 1. Others: .85.
5. body = g·ld·barb·wash·(.3 + .55hs + thru² + .4dl)·strength + g·fr·.5.
6. Kind 4: body += [1, .06, .4]·(.34·S(.7, .98, au) + .2·S(.12, .03, au))·fine.
7. body += gilt·S(.13, .05, au)·fine·(.22 for kind 5, 0 for kind 4, else .7) + [1, .9, .75]·key·(.05 for kind 5, else .07).
8. Kind 5 with gB > 0 and code >= 100, eaten from the tips by a line of fire: ch = v - 1.05 + gB·(.2 + .45hs) + .35·(n3((2·h.z + code, 7v - .5T, 4)) - .5); body *= 1 - .93·S(-.02, .06, ch); body += [1, .3, .03]·e^(-900·ch²)·gB·3.2·(.5 + n3((9·p.x, 9·p.y, 3T))).
9. Kind 5 with code >= 200, near the tip of every great feather an eye:
   - vc = .8 if row > .5, else .84. Lr = .78 if row > .5, else 1.35. o1 = (.088·h.z, (v - vc)·Lr). ed = length(o1·(1.25, 1)).
   - op = sat((gO - .78 - .5·hash1(3·code + floor(p.x + 9)))·6). lid = .07·op - |o1.x| - 6·o1.y². in1 = S(-.5px, .5px + .004, lid).
   - ey = mix([1, .6, .16], [1, .05, .01], S(.03, .062, ed))·1.9; ey = mix(ey, black, S(.036, .028, ed)); ey *= 1 - .93·S(.055, .075, ed).
   - body = mix(body·(1 - .75·op·S(.13, .07, ed)), ey·(1 + 1.3a), in1·op).

## 3 an eye
- look = gO for kind 5, else 1. j = h3((h.w, 2, 5)). wv = .8 + .42·|2·fract((h.w - 30)/20 + .25) - 1|.
- to = normalize(mix((.9·sin(40j + .7T), .8·cos(31j + .5T), .55), (0, 0, 1), m2)), m2 = S(wv + .05, wv + .3, look) for kind 5, else 1.
- ir = [0, .95, .3] for kind 0; [.5, .85, 1] for kind 2; else mix([1, .3, .02], [1, .04, .02], hash1(h.w)).
- lidc = black, lid = 1. Kind 5: er = normalize(p.xy + 1e-4); l = |N.xy·er|; tt = N.xy·(-er.y, er.x); op = S(wv, wv + .2, look); lid = S(-.06 - 4px, .06 + 4px, .46·op·(1 - 1.05·tt²) - l); lidc = [.09, .026, .008]·(.12 + .9dl²) + [1, .5, .16]·(2.6·sat(R0·normalize((-.35, .75, .55)))^60 + .5·S(.09, .02, l)·(1 - op) + .35fr).
- body = eyeball(N, to, ir·(1.1 + .6a), 6px, wide)·(.75 + .5dl) + white·key⁵·1.6, wide = .36 - .12a for kind 5, else .38. Then body = mix(lidc, body, lid).

## 5 coals
- pu = .5 + .5·sin(5.5gPh). q3 = 2.6N. v1 = |2·n3(q3 + .8·n3(2q3)) - 1|. v2 = |2·n3(2.2q3 + 7) - 1|.
- cr = 1.5·(1 - min(1, 1.5v1))⁸ + .5·(1 - min(1, 1.6v2))⁸.
- hol = S(.12, .2, length(fract(1.4324·h.z) - .5, (h.w + .02 - .3)·1.5)).
- low = S(.1, -.5, h.w). cr += low·.5·n3(3q3 + (0, -.8gPh, 0)). cr += 1.4(1 - hol).
- body = [.05, .035, .03]·2dl·light + [1, .5, .2]·key·.35 + mix([1, .07, .005], [1, .62, .14], sat(.75cr))·cr·(1.5 + 2.6pu) + [1, .14, .02]·fr·(.6 + .8pu).

## 6 the leaded wheel
- r = length(h.z, h.w). an = atan(h.w, h.z). n8 = an/TAU·8. id = floor(n8). f = (fract(n8) - .5)·TAU/8·r. w = .3927r.
- D1 = min(min(w - .02 - |f|, |r - .47| - .014), min(r - .26, .66 - r)). ed = mix(.85, S(0, .02 + px, D1), S(.06, .015, px)).
- g = mix([0, .62, .12], [.02, 1, .5], fract(.37id + .5·step(.42, r))).
- body = g·(ed·(.35 + .75thru)·(.5 + 1.1·n3((7·h.z, 7·h.w, 1))^1.5 + .6·S(.6, .2, r)) + .02) + gilt·.25·(1 - ed) + white·key·.6.

## 7 the great eye: an eclipse, a black pupil in a corona of burning threads
- ct = clamp(N.z, -1, 1), th = acos(ct), an = atan(N.y, N.x), pu = .42 + .3a + .02·sin(2.3T), z1 = sat((th - pu)/(1.12 - pu)).
- f1 = n3((9·cos an, 9·sin an, 2.5z1 - T·(.5 + 1.6a))). f2 = n3((31·cos an, 31·sin an, 1.5z1 + .25T)). th1 = (1 - |2f2 - 1|)³.
- g = mix([1, .82, .46], [1, .22, .02], S(0, .4, z1)); g = mix(g, [.65, 0, .02], S(.4, .95, z1)).
- body = g·(1.7·e^(-7z1) + (.08 + f1² + 1.5·th1·f1)·(1 - .75z1))·(1 + 1.7a)·S(pu - .02, pu + .05, th)·S(1.16, 1.02, th).
- body += [.5, .02, .02]·S(1.12, 1.4, th)·.25 + [1, .8, .6]·key¹⁶·.8·(1 - a).

## 8 the ember heart
body = mix([1, .02, .3], [1, .72, .5], S(-.35, -.95, h.z))·(.35 + 3.4·S(-.1, -1.15, h.z))·(.75 + .5nv)·(.7 + .6·n3(7p + (0, -3T, 0))).

## 9 a bright halo
body = mix([1, .5, .12], [1, .86, .6], nv)·(1.1 if h.z > .5, else 1.9).

## 10 a dark pane
g = |fract((p.x + .7·p.y, p.x - .7·p.y)·2.4) - .5|. body = mix([.002, .002, .006], .022·col + [.006, .006, .022], S(0, .05 + 2px, min(g.x, g.y))) + col·.07·e^(-2.6·(p.x² + p.y²)).

## 11 a jewel, lit from inside
- ks = floor(h.w). ld = mix(.9, S(.012, .026 + px, h.w - ks), S(.05, .015, px)). nz = .55 + .9·n3(5p + ks). g = col·(.6 + .8·h.z).
- If ks < .5 (flame): g = mix(mix([1, .8, .32], [1, .34, .02], S(.08, .55, h.z)), [1, .03, .03], S(.5, 1, h.z)). Else if ks > 1.5: g = mix([.02, .09, 1], [.35, .6, 1], h.z).
- body = g·ld·nz·(.35 + .5dl + .55thru) + gilt·.5·(1 - ld) + ([1, .85, .6]·.4 + .6g)·(.8key + .5fr).
- If h.w > 2.5 (the lens; it can also be true of a bell whose h.w passes 2.5): r = h.z; an = atan(p.y + .08, p.x); fc = |fract(an/TAU·12 + .5) - .5|;
  body = mix([.75, .88, 1], white, fr)·(.14 + .5·n3(4R0)² + .25·S(.02, 0, fc·r)) + white·(1.6key + .5fr);
  body = mix(body, mix([1, .5, .08], [1, .9, .6], S(.27, .15, r))·(1.3 + .5·sin(24an)), S(.29 + px, .27, r));
  body *= 1 - .97·S(.125 + px, .115, r); body += white·S(.06, .03, length(p.xy - (-.1, .05))).

## 12 the rival's glass body
ld = S(.06, .1 + 2px, |fract(1.5·h.z + .5) - .5|)·S(.02, .05, |fract(4·h.w) - .5|). body = mix([.01, .01, .01], col·(.55 + 1.1thru² + .5dl), mix(.85, ld, S(.05, .015, px))) + gilt·.12 + white·key·.5.
