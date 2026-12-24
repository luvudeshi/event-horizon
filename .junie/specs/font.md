# Spec: src/font.js

Written by Claude Code from the first version of the game. Junie writes the module from this page.

The alphabet of the game and the writer that puts it on a 2D canvas: a broken, broad-nibbed hand cut as pieces of glass. No imports. Every letter is a set of strokes; each straight run of a stroke becomes one four-cornered pane.
Units: x-height 1, capitals 1.5, a full stroke .2 wide, y up, baseline at 0.
Results must match the first version to 1e-9 and the canvas calls must come in exactly the order given, with exactly these arguments. "round" is Math.round, "ceil" is Math.ceil. Where a step is said to happen "before" another, the order matters.

Exports: `panes`, `write`, `measure`, `kept`. Nothing else. No code may run against `document`, `Path2D` or a canvas at import time (Node imports this module); they are used only inside functions.

## 1. Glyph data
One entry per character: the advance width, then its strokes, separated by ` | `. A stroke is a list of points `x,y` separated by spaces (`.0` is 0). Keep the strokes in this order and the points in this order. The space has an advance and no strokes.

- 0 : 0.84 | .42,1.5 .08,1.14 .08,.36 .42,0 | .42,1.5 .74,1.14 .74,.36 .42,0
- 1 : 0.52 | .02,1.2 .28,1.5 .28,.12 .44,.0
- 2 : 0.78 | .06,1.2 .34,1.5 .66,1.22 .6,.84 .06,.04 .5,.04 .76,.2
- 3 : 0.76 | .08,1.32 .36,1.5 .64,1.24 .56,.92 .3,.8 .58,.68 .68,.32 .4,0 .02,.16
- 4 : 0.84 | .5,1.52 .06,.5 .8,.5 | .58,.98 .58,-.04
- 5 : 0.76 | .68,1.5 .16,1.46 .12,.84 .44,.92 .68,.62 .62,.2 .34,0 .02,.16
- 6 : 0.8 | .62,1.4 .3,1.36 .08,.86 .08,.3 .38,0 .7,.28 .68,.66 .4,.88 .1,.66
- 7 : 0.72 | .04,1.36 .16,1.48 .68,1.48 .28,.5 .24,-.04
- 8 : 0.82 | .4,1.5 .12,1.24 .2,.92 .62,.66 .72,.3 .42,0 | .4,1.5 .66,1.26 .58,.94 .16,.66 .08,.28 .42,0
- 9 : 0.8 | .68,.86 .4,.62 .1,.86 .1,1.24 .4,1.5 .7,1.2 .7,.62 .48,.12 .16,.06
- A : 0.98 | -.02,0 .44,1.56 .92,.0 | .16,.5 .74,.5
- B : 0.86 | .1,1.5 .1,0 | -.08,1.5 .42,1.5 .7,1.26 .62,.92 .3,.8 | .3,.8 .6,.74 .78,.42 .58,.06 .28,0 -.04,0
- C : 0.86 | .82,1.28 .56,1.52 .14,1.22 .06,.42 .34,0 .84,.2
- D : 0.96 | .12,1.5 .12,0 | -.1,1.5 .46,1.5 .84,1.12 .82,.36 .44,0 -.04,0
- E : 0.86 | .13,.8 .66,.86 | .13,1.5 .13,.04 | -.08,1.4 .1,1.5 .66,1.47 .84,1.56 | -.04,.1 .14,.0 .62,.02 .86,.22
- F : 0.76 | .14,1.5 .14,-.06 | -.06,1.42 .16,1.52 .78,1.5 | .14,.84 .6,.84
- G : 0.96 | .82,1.28 .56,1.52 .14,1.22 .06,.42 .34,0 .76,.2 .76,.72 | .46,.74 .9,.74
- H : 1.02 | .12,.86 .84,.94 | -.08,1.4 .12,1.54 .12,.08 .0,-.06 | .72,1.46 .84,1.56 .84,.1 1.02,.0
- I : 0.36 | .0,1.42 .16,1.52 .16,.1 .34,.0
- J : 0.56 | .1,1.42 .4,1.52 .4,.2 .16,-.1 -.1,.04
- K : 0.9 | .12,1.52 .12,0 | .78,1.5 .18,.76 .5,.5 .66,.12 .9,.02
- L : 0.74 | .12,1.52 .12,.1 .3,0 .76,.12
- M : 1.26 | .04,0 .16,1.5 .6,.36 1.04,1.5 1.12,.1 1.26,.0
- N : 1.02 | .08,-.02 .08,1.5 .84,.02 .84,1.54
- O : 1 | .52,1.52 .1,1.18 .08,.4 .48,0 | .52,1.52 .9,1.14 .9,.34 .48,0
- P : 0.8 | .12,1.5 .12,-.08 | -.1,1.42 .14,1.52 .5,1.48 .76,1.2 .68,.78 .4,.62 .12,.72
- Q : 1.02 | .52,1.52 .1,1.18 .08,.4 .48,0 | .52,1.52 .9,1.14 .9,.34 .48,0 | .5,.3 1.0,-.24
- R : 0.9 | .12,1.5 .12,0 | -.1,1.42 .14,1.52 .5,1.48 .72,1.2 .62,.86 .24,.76 .52,.6 .7,.14 .92,.0
- S : 0.76 | .7,1.32 .46,1.52 .12,1.26 .2,.92 .58,.66 .66,.26 .36,0 .0,.18
- T : 0.94 | -.02,1.36 .2,1.52 .72,1.46 .96,1.56 | .48,1.48 .48,.12 .64,.0
- U : 0.96 | .0,1.42 .14,1.5 .14,.3 .42,0 .8,.28 | .8,1.54 .8,.12 .96,.0
- V : 0.92 | -.02,1.42 .14,1.52 .46,.02 .88,1.54
- W : 1.32 | -.02,1.42 .14,1.52 .4,.02 .7,1.3 .96,.02 1.3,1.54
- X : 0.94 | .02,1.46 .16,1.5 .72,.06 .94,.02 | .84,1.54 .04,-.04
- Y : 0.9 | -.02,1.42 .14,1.52 .44,.78 .44,-.04 | .86,1.54 .44,.78
- Z : 0.84 | .04,1.36 .22,1.5 .76,1.5 .06,.02 .62,.02 .84,.16
- a : 0.72 | .08,.84 .3,1 .54,.82 .54,.14 .72,.0 | .54,.62 .1,.46 .06,.16 .26,0 .54,.2
- b : 0.68 | .1,1.62 .1,.14 .3,0 .58,.24 .58,.76 .34,1 .1,.8
- c : 0.58 | .54,.82 .32,1 .06,.74 .06,.24 .3,0 .58,.18
- d : 0.72 | .54,.8 .3,1 .06,.76 .06,.24 .28,0 .54,.2 | .54,1.62 .54,.14 .72,.0
- e : 0.62 | .06,.44 .56,.66 .34,1 .06,.74 .06,.24 .3,0 .6,.2
- f : 0.46 | .5,1.5 .3,1.62 .14,1.4 .14,-.06 | -.06,1 .44,1
- g : 0.7 | .54,.8 .3,1 .06,.76 .06,.28 .28,.06 .54,.26 | .54,.96 .54,-.3 .28,-.54 .0,-.38
- h : 0.72 | .1,1.62 .1,-.02 | .1,.74 .36,1 .56,.8 .56,.12 .72,.0
- i : 0.3 | -.04,.88 .1,1 .1,.12 .28,.0 | .08,1.42 .16,1.36
- j : 0.3 | -.04,.88 .12,1 .12,-.34 -.1,-.54 -.24,-.44 | .1,1.42 .18,1.36
- k : 0.66 | .1,1.62 .1,-.02 | .54,1 .14,.52 .42,.3 .5,.1 .68,.0
- l : 0.3 | .1,1.62 .1,.12 .3,.0
- m : 1.1 | -.04,.88 .1,1 .1,-.02 | .1,.74 .34,1 .52,.8 .52,-.02 | .52,.74 .76,1 .94,.8 .94,.12 1.1,.0
- n : 0.72 | -.04,.88 .1,1 .1,-.02 | .1,.74 .36,1 .56,.8 .56,.12 .72,.0
- o : 0.68 | .34,1 .06,.76 .06,.24 .34,0 | .34,1 .6,.76 .6,.24 .34,0
- p : 0.7 | -.04,.88 .1,1 .1,-.56 | .1,.76 .36,1 .6,.76 .6,.24 .32,0 .1,.14
- q : 0.7 | .54,.8 .3,1 .06,.76 .06,.24 .28,0 .54,.2 | .54,1 .54,-.56
- r : 0.5 | -.04,.88 .1,1 .1,-.02 | .1,.72 .34,1 .52,.84
- s : 0.56 | .5,.86 .3,1 .08,.8 .14,.6 .42,.42 .46,.18 .24,0 .0,.14
- t : 0.5 | .14,1.34 .14,.16 .3,0 .52,.14 | -.08,.98 .46,.98
- u : 0.74 | -.04,.88 .1,1 .1,.22 .3,0 .56,.24 | .56,1 .56,.12 .72,.0
- v : 0.66 | -.04,.88 .1,1 .32,.02 .62,1.02
- w : 0.96 | -.04,.88 .1,1 .28,.02 .5,.86 .68,.02 .94,1.02
- x : 0.66 | -.02,.92 .1,1 .5,.06 .66,.02 | .58,1.02 .02,-.02
- y : 0.66 | -.04,.88 .1,1 .34,.12 | .62,1.02 .2,-.42 -.02,-.5
- z : 0.6 | .0,.88 .12,1 .54,1 .04,.02 .42,.02 .6,.12
- comma : 0.3 | .17,.1 .04,-.26
- . : 0.28 | .08,.06 .16,.0
- space : 0.42
- - : 0.5 | .04,.5 .42,.56
- + : 0.7 | .04,.5 .62,.5 | .33,.8 .33,.2
- apostrophe : 0.24 | .1,1.62 .08,1.3
- double quote : 0.44 | .1,1.62 .08,1.3 | .32,1.62 .3,1.3
- ! : 0.32 | .16,1.56 .14,.42 | .11,.08 .2,.0
- ? : 0.7 | .04,1.3 .3,1.52 .6,1.26 .54,.98 .28,.74 .28,.42 | .24,.08 .33,.0
- : : 0.28 | .08,.8 .17,.74 | .08,.08 .17,.0
- ; : 0.3 | .08,.8 .17,.74 | .17,.1 .04,-.26
- degree sign U+00B0 : 0.56 | .26,1.62 .04,1.34 .26,1.06 | .26,1.62 .48,1.32 .26,1.06
- % : 1.12 | .86,1.52 .2,-.04 | .24,1.5 .05,1.24 .24,.96 | .24,1.5 .43,1.22 .24,.96 | .84,.56 .65,.28 .84,.0 | .84,.56 1.03,.28 .84,.0
- times sign U+00D7 : 0.66 | .06,.82 .58,.16 | .58,.84 .06,.14
- ( : 0.42 | .38,1.62 .1,1.2 .1,.2 .38,-.24
- ) : 0.42 | .02,1.62 .3,1.2 .3,.2 .02,-.24
- / : 0.62 | .56,1.6 .04,-.16
- & : 1.02 | .9,.0 .22,1.02 .26,1.36 .46,1.52 .64,1.3 .52,1.0 .1,.6 .1,.2 .36,0 .66,.16 .88,.66
- = : 0.7 | .04,.66 .62,.66 | .04,.32 .62,.32
- en dash U+2013 : 0.8 | .04,.5 .72,.56
- middle dot U+00B7 : 0.3 | .09,.56 .19,.48

Accent marks (combining characters), drawn over the middle of a letter, x counted from that middle. Strokes separated by ` | `.
- U+0301 acute : -.08,1.26 .14,1.52
- U+0300 grave : -.14,1.52 .08,1.26
- U+0302 circumflex : -.2,1.26 0,1.48 .2,1.26
- U+0303 tilde : -.26,1.32 -.1,1.5 .08,1.34 .26,1.52
- U+0308 diaeresis : -.2,1.42 -.12,1.36 | .12,1.42 .2,1.36
- U+030A ring : 0,1.7 -.15,1.48 0,1.26 | 0,1.7 .15,1.48 0,1.26
- U+0327 cedilla : .06,.0 .1,-.2 -.08,-.32

Characters that borrow another's drawing: U+2019 and U+2018 use the apostrophe; U+201C and U+201D the double quote; U+2014 the en dash U+2013; U+00A0 the space; U+2212 the hyphen `-`.

Parse the strokes to arrays of [x, y] numbers once.

## 2. know(ch): which drawing a character uses
1. If ch has an entry (including one learned earlier) return ch. If it borrows, return the character it borrows from.
2. Otherwise take the code points of ch.normalize('NFD'): b the first, m the rest. If b has no entry, or m is empty, or any of m is not one of the seven marks: return '?'.
3. Otherwise learn it: advance = the advance of b. Strokes = the strokes of b (for b 'i' or 'j' only its first stroke, so without the dot), followed by the strokes of every mark in order, each point shifted by x + mid and y + up, where mid = advance of b · .46, and up = .56 when b is A..Z, else 0. The cedilla U+0327 never gets `up` (0 always). Remember it under ch and return ch.
Texts are walked by index, one UTF-16 unit at a time (`text[i]`), not by code point; each half of a surrogate pair becomes '?'.

## 3. step(text, i, ch): the advance
Advance of ch (the known character), plus .08 when both text[i] and text[i + 1], the raw characters of the text, are in A..Z. No plus at the end of the text. Accented capitals are not in A..Z.

## 4. panes(text, options)
Options and defaults: nib .2, extra .1, space 1, kern {}, chisel .34, hair .24, swash []. The whole options object may be missing.
Returns `{ panes: [...], width }`.
The half nib is a fixed vector h = (nib/2 · cos .66, nib/2 · sin .66), .66 in radians. min = nib · hair.
x starts 0, n (a running count over the whole text) starts 0.
For each index i: ch = know(text[i]); put every stroke of ch at offset x; then x grows by step(text, i, ch) · (space if ch is ' ', else 1) + extra + (kern[text.slice(i, i + 2)] or 0). Only the step is multiplied by `space`, not extra. At the last character slice gives one character.
After the text, put every stroke of `swash` (arrays of [x, y] points) at offset 0; n goes on counting.
width = x - extra (so the empty text gives -extra; swash does not count).

Putting stroke S (points S[0..m]) at offset ox: for every i from 0 to m-1, with a = S[i], b = S[i+1]:
1. d = b - a, l = |d| (1 if that is 0), u = d / l the direction, normal N = (-d.y / l, d.x / l).
2. w = h (a fresh copy for each run). c = w·N. If |c| < min/2: k = (−1 if c < 0, else 1) · min/2 − c; w += N·k; c += k. So the pane is never thinner than min.
3. Four corners q in this order: a − w, a + w, b + w, b − w.
4. Pointed free ends. forward = (w·u >= 0), with w as adjusted in 2. e = min(chisel · nib, l · .3). If this is the first run of the stroke (i = 0): the corner q[0] if forward, else q[1], moves by −u·e. If it is the last run of the stroke: q[2] if forward, else q[3], moves by +u·e. A stroke with one run gets both.
5. Add ox to the x of all four corners.
6. If c < 0, reverse the order of q.
7. Push `{ q, n, len: l, k: ox }` with n the running count, then add 1 to n.

## 5. State kept between calls (module level)
- `lines`: Map of laid-out lines without digits. `kin`: Map from a key to `{ all: [pictures], asks: Map(size -> times asked) }`. `clock` = 0 counts uses. `held` = 0 counts the pixels kept. MOST = 9e6 pixels.
- PAIR kerning: Ti -.12, Te -.16, To -.16, Tw -.14, Th -.02, Ta -.16, Yo -.12, Wa -.08, Av -.08, Ro -.02, ve -.03, ow -.03.
- EVEN = .8, the advance of every digit when `even` is set.
- small(h) = round(clamp((38 − h) / 23, 0, 1) · 4) / 4: 0 for large sizes, 1 for small ones.

## 6. lay(text, h, nib, extra, even): one line laid out in units of the x-height
b = small(h); N = nib + .05·b; X = extra + .055·b; fig = the text contains a digit 0-9.
If not fig: look in `lines` under the key text + '|' + N + '|' + X and return what is there.
Otherwise build t = `{ b, nib: N, extra: X, at: [], width }`:
- Pieces: with fig, the matches of `/[0-9]|[^0-9]+/g` (each digit alone, runs of other characters together); without, the whole text as one piece (also when it is empty).
- x = 0. For each piece s: one = s is a single digit. w = the sum over its characters i of step(s, i, know(s[i])) + X + (PAIR[s.slice(i, i + 2)] or 0), looking only inside the piece. g = (EVEN − advance of s) / 2 if one and even, else 0. Push [s, x + g] onto t.at. Then x += EVEN + X if one and even, else x += w.
- t.width = x − X.
If not fig, store it: when `lines` holds more than 500 entries clear it first, then set. Lines with digits are never stored.

## 7. cutPiece(s, t, px, o, layer): one piece as a small picture
px is device pixels to the x-height (may be fractional). o = `{ color, shade, glow, back, bevel }`. layer 0 = everything, 1 = only what lies behind (outline and glow), 2 = only the letters.
1. P = panes(s, { nib: t.nib, extra: t.extra, kern: PAIR, hair: .24 + .34 · t.b }). gl = o.glow · px. L = .42·px + gl·2.2. U = 2.2·px + gl·2. D = .8·px + gl·2.
2. cv = document.createElement('canvas'); set cv.width = ceil(P.width·px + L·2), then cv.height = ceil(U + D). c = cv.getContext('2d'). ox = round(L), oy = round(U).
3. c.translate(ox, oy), then c.scale(px, −px).
4. all = new Path2D(). For every pane: moveTo its first corner, lineTo the other three, closePath.
5. If layer < 2:
   - If o.back is not 0: strokeStyle `rgba(3,2,8,${o.back})`, lineWidth .16 + .1·t.b, lineJoin 'round', stroke(all). Then, if t.b > .4: strokeStyle `rgba(3,2,8,${o.back * .55})`, lineWidth .5, stroke(all).
   - If gl is not 0: shadowColor o.color, shadowBlur gl, fillStyle o.color, fill(all), shadowBlur 0.
6. If layer is not 1:
   - fillStyle o.color, fill(all, 'nonzero').
   - cutting = o.bevel and t.b < .2. deep = clamp((px − 30) / 90, 0, 1). Light colour `rgba(255,255,255,.34)`, dark colour `rgba(74,38,8,${.24 + .26 * deep})`.
   - If t.b < .8, for every pane p in order: d = (p.n · 7 % 5) / 5 · o.shade · (1 − t.b); fillStyle `rgba(10,4,20,${d})`; beginPath; moveTo/lineTo its corners; closePath; fill() (also when d is 0). Then, for the same pane, if cutting and p.len > .3: corners A, B, E, F = p.q; m = middle of E and F; n = middle of A and B; up = (F.x − A.x − (F.y − A.y) · .35 > 0). Two facets, in this order: from A to F, lit when not up; from B to E, lit when up. Each: fillStyle light if lit else dark; beginPath; moveTo(first), lineTo(second), lineTo(m), lineTo(n); closePath; fill().
   - If cutting, after all panes: strokeStyle 'rgba(4,2,8,.85)', lineWidth .022, then for every pane: beginPath, moveTo q[0], lineTo q[1], moveTo q[2], lineTo q[3], stroke().
7. Return `{ cv, ox, oy, px, use: 0 }`.

## 8. picture(s, t, px, o, layer): the store of pictures
1. key = s, o.color, t.nib, t.extra, o.bevel, o.shade, o.glow, o.back, layer joined with '|'. Find or make its family k in `kin`.
2. Go through k.all in order. If a picture has exactly this px: use = ++clock, return it. Otherwise r = p.px / px if p.px > px, else px / p.px · 1.15; remember the one with the smallest r, only if r < 1.7 (start with off = 1.7 and take it when r < off).
3. n = (k.asks.get(px) or 0) + 1. If one was remembered and n < 3: when k.asks holds more than 12 sizes clear it; set asks(px) = n; that picture's use = ++clock; return it. (A size only passing through borrows the nearest; one asked for a third time gets its own.)
4. Otherwise delete px from asks, p = cutPiece(...), p.use = ++clock, push it to k.all, held += its canvas width · height.
5. If held > MOST: collect the `use` of every picture in every family, sort ascending, line = the element at index floor(count / 2). Set held = 0; for every family keep only pictures with use > line (strictly); delete a family with none left; add width · height of what is kept to held.
6. Return p (even if step 5 dropped it from the store).

## 9. write(c, text, x, y, size, options) — exported
Options and defaults: color '#f2e6cf', align 'left', alpha 1, nib .2, extra .13, shade .16, glow 0, back .55, bevel true, even false, swell 1. The options object may be missing.
x, y (the baseline) and size (the x-height) are in the canvas's present units. Returns the width in those units.
1. text = String(text). t = lay(text, size, nib, extra, even). w = t.width · size. If alpha <= .004 or the text is empty return w, having touched nothing.
2. M = c.getTransform(); m = hypot(M.a, M.b) or 1. px = max(1, round(size · m / swell · 4) / 4) (quarter pixels). exact = |swell − 1| < .004. left = x − w/2 for 'center', x − w for 'right', x otherwise.
3. o = `{ color, shade, glow, back, bevel }` with glow = round(glow / size · 50) / 50 when glow is not 0, else 0.
4. a = c.globalAlpha. flat = M.b and M.c are both 0. X = M.a·left + M.c·y + M.e, Y = M.b·left + M.d·y + M.f.
5. Set c.globalAlpha = a · alpha, then c.setTransform(M.a/m, M.b/m, M.c/m, M.d/m, flat ? 0 : X, flat ? 0 : Y).
6. If t.at has more than one piece, two passes, layer 1 then layer 2 (so no outline covers a neighbour's letter); with one piece a single pass with layer 0. In each pass, for each [s, u] of t.at in order, skipping a piece that is exactly ' ': p = picture(s, t, px, o, layer); k = size · m / p.px; X1 = u·size·m − p.ox·k; Y1 = −p.oy·k. If flat: X1 += X, Y1 += Y, and if also exact and p.px === px both are rounded with Math.round. Then, if exact and p.px === px: c.drawImage(p.cv, X1, Y1); otherwise c.drawImage(p.cv, X1, Y1, p.cv.width·k, p.cv.height·k).
7. c.setTransform(M), then c.globalAlpha = a, return w.
Nothing else is called or set on c (no save or restore).

## 10. measure and kept — exported
- `measure(text, size, extra = .13, even = false)`: lay(String(text), size, .2, extra, even).width · size.
- `kept()`: `{ pictures: number of pictures in all families, pixels: held, lines: lines.size }`.
