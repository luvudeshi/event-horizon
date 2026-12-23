# Spec: src/hud.js

Written by Claude Code from the first version of the game. Junie writes the module from this page.

Everything flat that sits on top of the picture: words, the sight, marks, candles. Canvas 2D.
Imports: `dot, sub, clamp` from './physics.js'; `projectFast` from './lines.js'; `write, measure` from './font.js'.
Exports: `INK, BONE, GILT, LEAD, LEAST, Hud`. The file must import cleanly in Node, where `document`, `Path2D`, `devicePixelRatio` and `innerWidth` do not exist.

The canvas calls and property writes must come in exactly the order given, with exactly these arguments. "Stroke P in COLOR at W" always means one single stroke made directly on the context: set strokeStyle = COLOR, then lineWidth = W, then stroke(P). It never means the method this.line, which strokes twice and is named by itself where it is wanted. "Fill P with COLOR" means: set fillStyle, then fill(P). TAU = 2π. mix(a, b, k) = a + (b − a)·k. clamp(x, lo, hi) is the one from physics.

## 1. Constants
- `INK` (strings "r,g,b"): you '255,196,104', two '146,178,255', boss '255,92,62', gold '255,211,138', white '244,232,210'.
- `BONE` '#f4e8d2', `GILT` '#e9bd74', `LEAD` 'rgba(4,2,8,.72)', `LEAST` 9 (no x-height smaller than this).
- One module-level scratch array of three zeros, `tmp`, for projectFast.

## 2. Shapes, made once at module load
Use `globalThis.Path2D`, or, when it is missing, a stand-in class whose methods moveTo, lineTo, quadraticCurveTo, bezierCurveTo, arc, closePath, addPath, rect, ellipse do nothing. M = moveTo, L = lineTo, Q = quadraticCurveTo(cx, cy, x, y), B = bezierCurveTo(c1x, c1y, c2x, c2y, x, y), Z = closePath. y points down on the canvas.
- PETAL: M 0,-1.3; Q .32,-1.6, 0,-1.94; Q -.32,-1.6, 0,-1.3; Z.
- QUATRE: d = .74; for i 0..3, a = i·TAU/4: arc(cos a·d, sin a·d, d, a − TAU/4, a + TAU/4); after the four, Z.
- TICKS: for i 0..3 with a = i·TAU/4 and q(x, y) = that point turned by a, (x·cos a − y·sin a, x·sin a + y·cos a): M q(.98,-.11); L q(.98,.11); L q(.5,0); Z.
- SPEARS: for i 0..3 with a = (i + .5)·TAU/4, same turning q: M q(2.38,0); L q(2.62,-.2); L q(3.3,0); L q(2.62,.2); Z.
- GEM: M 0,-1; L .62,0; L 0,1; L -.62,0; Z.
- LOZENGE: M 0,-1; L 1,0; L 0,1; L -1,0; Z.
- CORNER: M 1,0; Q .3,0, -.16,-.16; Q 0,.3, 0,1. Open.
- CUSPS: for [x, y] of [1.16, 0], [0, 1.16]: M x−.15,y; L x,y−.15; L x+.15,y; L x,y+.15; Z.
- ARCH: M -1,1; L -1,-.2; Q -1,-.95, 0,-1.55; Q 1,-.95, 1,-.2; L 1,1. Open.
- SILL: M -1.18,1; L -.55,1; M 1.18,1; L .55,1.
- HEAD: M 1.25,0; Q .1,-.3, -.62,-.95; Q -.3,0, -.62,.95; Q .1,.3, 1.25,0; Z.
- LID: M -1.15,-.05; Q 0,.75, 1.15,-.05.
- LASHES: three separate lines: -.62,.22 to -.85,.62; 0,.35 to 0,.85; .62,.22 to .85,.62.
- FLAME: M 0,-.5; B .06,-.3, .13,-.2, .115,-.09; B .1,.03, -.1,.03, -.115,-.09; B -.13,-.2, -.02,-.26, 0,-.5; Z.
- bell(p, k), a helper: M -.95k,.72k; B -.55k,.4k, -.75k,-.75k, 0,-.95k; B .75k,-.75k, .55k,.4k, .95k,.72k; Z.
- SIGNS, the four powers:
  - split: M 0,.95; Q -.78,0, 0,-1.3; Q .78,0, 0,.95; Z; then for k of -1, 1: M .2k,.98; Q .62k,.2, 1.4k,-.3; Q 1.3k,1.12, .2k,.98; Z.
  - blast: for i 0..15: a = i·TAU/16 − TAU/4, r = .42 when i is odd, else .78 when i % 4 is not 0, else 1.08; point (cos a·r, sin a·r), M for the first and L for the rest; Z.
  - echo: bell(p, 1.05); a second new path holding bell .74 and then bell .42, joined with p.addPath(second, { e: 0, f: .06 }); then M .2,.9; arc(0, .9, .2, 0, TAU).
  - lens: M -1.1,0; Q 0,-1.25, 1.1,0; Q 0,1.25, -1.1,0; Z; M .36,0; arc(0, 0, .36, 0, TAU).

## 3. class Hud
Fields other modules read: cv, x (the 2D context), fixed, made, W, H, d, s, v `{ cam, x, y, w, h }`, and the getters u and a.

`constructor(canvas)`: cv = canvas; x = canvas.getContext('2d'); fixed = null; made = new Map().

`begin()`, once a frame:
1. d = 1 if this.fixed, else min(devicePixelRatio || 1, 2). [W, H] = this.fixed or [innerWidth, innerHeight]. w = round(W·d), h = round(H·d).
2. If cv.width is not w or cv.height is not h: set cv.width, cv.height, and clear `made`.
3. Store this.W, H, d. x.setTransform(d, 0, 0, d, 0, 0); x.globalAlpha = 1; x.clearRect(0, 0, W, H).
4. this.s = clamp(min(W/1400, H/800), .55, 1.6). this.v = `{ cam: null, x: 0, y: 0, w: W, h: H }`.

`view(v, fn)`: remember this.v; c.save(); this.v = `{ cam: v.cam, x: v.x·W, y: v.y·H, w: v.w·W, h: v.h·H }` (v.x, v.y, v.w, v.h are shares of the canvas); beginPath, rect(x, y, w, h of the new view), clip(); call fn() in a try; in finally: c.restore() and then put the old view back. Errors go on to the caller.

Screen units of the present view: x from −a to a, y from −1 to 1, up positive.
- getter `u` = v.h / 2 (canvas units per screen unit). getter `a` = v.w / v.h.
- `X(x)` = v.x + v.w/2 + x·v.h/2. `Y(y)` = v.y + v.h/2 − y·v.h/2.
- `px(q)` = [X(q[0]), Y(q[1])].
- `say(text, x, y, h, o = {})`: k = h·u. If o.fit: k = min(k, k·o.fit·u / measure(text, k, o.extra, o.even)). Return write(ctx, text, X(x), Y(y), max(LEAST, k), o) / u. o is handed on as it is.
- `at(p)`: projectFast(v.cam, p[0], p[1], p[2], tmp) ? px(tmp) : null.
- `dir(d)`: z = max(.05, d·cam.F); px([d·cam.S / z·cam.focal, d·cam.U / z·cam.focal]).
- `toward(p)`: d = p − cam.E, x = d·cam.S, y = d·cam.U, l = hypot(x, y) || 1; px([x/l·(a + 2), y/l·3]).

`keep(name, k, box, draw)`: a drawing kept as a small canvas. px = max(1, round(k·d)); key = name + '|' + px. If `made` has it, return it. Else: when made.size > 90, clear it; m = document.createElement('canvas'); m.width = ceil((box[2] − box[0])·px) + 2; m.height = ceil((box[3] − box[1])·px) + 2; c = m.getContext('2d'); c.translate(1 − box[0]·px, 1 − box[1]·px); c.scale(px, px); draw(c, px); store; return m.

`stamp(name, x, y, k, box, draw, alpha = 1)`: m = keep(name, k, box, draw); px = max(1, round(k·d)); z = k/px; a = globalAlpha; set globalAlpha = a·alpha; drawImage(m, x + (box[0]·px − 1)·z, y + (box[1]·px − 1)·z, m.width·z, m.height·z); set globalAlpha = a.

`line(p, w, color, dark = 2.4)`: stroke p in LEAD at w·dark, then stroke p in color at w.

### cross([x, y], options): the sight
Options and defaults: lock 0, cool 0, rgb INK.white, focus 0, focusing 0, charge 0, showFocus false, seat -1, alpha 1. The options argument itself is required.
R = max(17, u·.05·clamp(.55 + a·.5, .8, 1)). w = .075. k = clamp(+lock, 0, 1). f = clamp(+focusing, 0, 1). rest = 1 − .65·k·(1 − max(f, clamp(charge·8, 0, 1))). col = '#fff3dc' if seat < 0, else `rgb(${rgb})`.
save; translate(x, y); scale(R, R); globalAlpha *= alpha; lineCap 'butt'; lineJoin 'round'. Then:
1. If showFocus, for i 0..11: on = clamp(focus·12 − i, 0, 1); z = 1 + .19·k + .05·f·on; save; globalAlpha *= rest; rotate((i + .5)·TAU/12); scale(z, z); stroke PETAL in LEAD at .2; fill PETAL with 'rgba(10,7,16,.72)'; if on > 0: globalAlpha *= on, fill PETAL with '#fff0c4' if f > .5 else '#ffc85e', globalAlpha /= on; then stroke PETAL in 'rgba(255,226,160,.9)' if on > 0 else 'rgba(233,189,116,.55)' at .045; restore.
2. If seat is 0, for i 0..7: save; rotate(i·TAU/8); translate(0, −1.5 − .4·k); scale(.13, .17 if i is odd else .28); fillStyle LEAD; save; scale(1.7, 1.4); fill(GEM); restore; fill GEM with col; restore.
3. If seat is 1: save; z = 1.62 + .62·k; scale(z, z); this.line(LOZENGE, w/z, col); restore.
4. If charge > 0: full = charge >= 1; r = 2.52; beginPath; arc(0, 0, r, 0, TAU); strokeStyle 'rgba(4,2,8,.6)', lineWidth .24, stroke(); beginPath; arc(0, 0, r, −TAU/4, −TAU/4 + TAU·charge) (charge is not limited here); strokeStyle '#fff3cf' if full else '#ffb84a', lineWidth .15 if full else .12, stroke(); if full: stroke SPEARS in LEAD at .2, fill SPEARS with '#fff0c4'.
5. z = 1 + .3·cool (cool is not limited). If k < 1: globalAlpha *= 1 − k; beginPath; arc(0, 0, z, 0, TAU); strokeStyle LEAD, lineWidth w·2.6, stroke(); if cool > 0: strokeStyle 'rgba(244,232,210,.28)', lineWidth w, stroke() (the same ring again); beginPath; arc(0, 0, z, −TAU/4, −TAU/4 + TAU·(1 − cool)); strokeStyle col, lineWidth w, stroke(); save; scale(z, z); stroke TICKS in LEAD at .09; fill TICKS with col; restore; globalAlpha /= 1 − k.
6. If k > 0: q = mix(.7, 1, k)·(1 + .12·cool); save; globalAlpha *= k·(1 − .45·cool); scale(q, q); then exactly three strokes of QUATRE with direct context calls, NOT this.line (which would draw twice): first 'rgba(255,150,40,.3)' at lineWidth .42, then LEAD at lineWidth .26, then '#ffe2a0' at lineWidth .13; restore.
7. g = mix(.1, .3, k); scale(g, g); stroke GEM in LEAD at .5·.3/g; fill GEM with '#fffbe9' if k > .5 else '#fff3dc'; restore.

### mark(q, r, rgb, name, sub, { frame = false, sign = null, room = null } = {})
Gothic corners round something, or an arrow at the edge when it is out of view. q is a canvas point as an array [x, y] (as `px` returns it), so its parts are q[0] and q[1]; r is in pixels of an 800 px high view. `sign` is accepted and not used.
If q is missing, return. c the context, v = this.v, u = this.u. col = `rgb(${rgb})`, w = max(1.7, u·.0052), h = max(LEAST + .5, u·.031), h2 = max(LEAST, u·.028), r = r·u/400. Set lineCap 'butt', lineJoin 'miter'.
[ml, mt, mr, mb] = room or [.07, .1, .07, .07], in screen units. x0 = v.x + ml·u, x1 = v.x + v.w − mr·u, y0 = v.y + mt·u, y1 = v.y + v.h − mb·u. ex = clamp(q[0], x0, x1), ey = clamp(q[1], y0, y1).
over is true when max(v.x − q[0], q[0] − v.x − v.w, v.y − q[1], q[1] − v.y − v.h) > −r·.25 (measured against the view itself, not against room).
If over (the arrow):
- a = atan2(q[1] − ey, q[0] − ex) || 0; k = max(11, u·.03); save; translate(ex, ey); rotate(a); scale(k, k); stroke HEAD once, directly, in LEAD at lineWidth .34 (not this.line); fill HEAD with col; restore.
- If name: W = measure(name, h)/2; below = ey < v.y + v.h·.8; write(c, name, clamp(ex, v.x + W + u·.03, v.x + v.w − W − u·.03), below ? ey + k·1.35 + h·1.6 : ey − k·1.6, h, { color: col, align: 'center' }).
- Return. `sub` is not written.
Otherwise:
- save; translate(q[0], q[1]). With frame: scale(r, r); this.line(ARCH, w/r, col); this.line(SILL, w·1.5/r, col). Without: L = min(r·.5, u·.045); for [a, b] of [-1,-1], [1,-1], [1,1], [-1,1]: save; translate(a·r, b·r); scale(−a·L, −b·L); this.line(CORNER, w/L, col); fill CUSPS with col; restore. Then restore the outer save.
- If there is neither name nor sub, return.
- wide = v.w·.92. fit(t, k) = k when t is empty; else max(LEAST − .5, min(k, k·wide / measure(t, k))). a1 = fit(name, h), a2 = fit(sub, h2).
- W = max(name ? measure(name, a1) : 0, sub ? measure(sub, a2) : 0) / 2. tx = clamp(q[0], v.x + W + u·.03, v.x + v.w − W − u·.03).
- tall = h·1.9 + (sub ? h2·2.2 : 0). low = q[1] + r + tall > v.y + v.h − u·.03. ty = low ? q[1] − r·(frame ? 1.6 : 1.1) − tall + h·1.5 : q[1] + r + h·(frame ? 2.3 : 1.9).
- If name: write(c, name, tx, ty, a1, { color: BONE if rgb === INK.boss else col, align: 'center' }). If sub: write(c, sub, tx, ty + h2·2.15, a2, { align: 'center' }).

### eye(x, y, s, k, alpha = 1): one of the boss's eyes. k 1 wide open, 0 shut
If alpha <= 0 return. save; translate(x, y); scale(s, s); globalAlpha *= alpha; lineCap 'round'.
If k < .12: this.line(LID, .15, '#a98352', 2.6); this.line(LASHES, .1, '#a98352', 2.2); restore; return.
h = 1.28·k; beginPath; moveTo(−1.2, 0); quadraticCurveTo(0, −h, 1.2, 0); quadraticCurveTo(0, h, −1.2, 0); closePath. On this present path: strokeStyle 'rgba(255,60,20,.2)', lineWidth .62, stroke(); strokeStyle LEAD, lineWidth .36, stroke(); fillStyle '#ff4326', fill(); strokeStyle '#f0c27a', lineWidth .16, stroke(); clip(). fillStyle '#ffb04a'; beginPath; arc(0, 0, .52, 0, TAU); fill(). fillStyle '#120205'; beginPath; arc(0, 0, .34, 0, TAU); fill(). restore.

### sign(kind, x, y, r): one of the four powers in a gilt ring
If SIGNS has no such kind, do nothing. Else stamp('sign ' + kind, x, y, r, [-1.15, -1.15, 1.15, 1.15], draw) with draw(c): beginPath; arc(0, 0, 1, 0, TAU); fillStyle 'rgba(8,5,14,.86)'; fill(); strokeStyle GILT; lineWidth .1; stroke(); scale(.62, .62); fillStyle split '#ffa23c', blast '#ff8a3c', echo '#7f9dff', lens '#ffe3a4'; fill(the sign, 'nonzero' for split, 'evenodd' for the others).

### candle(x, y, tall, lit, rgb, t = 0, seed = 0, since = 9)
Standing on y, `tall` pixels high with its flame. since: seconds since it went out.
A. stamp(`candle ${rgb} ${lit}`, x, y, tall, [-.25, -.72, .25, .06], draw), draw(c):
1. g = createLinearGradient(-.12, 0, .12, 0). r, G, b are the numbers of rgb. K = 1 if lit, else .3. q(m) = `rgba(${R},${GG},${B},1)` where R = r·m·K cut to a whole number (| 0), and so on. Stops: 0 q(.42), .35 q(1), 1 q(.3).
2. body, a new path (Path2D or the stand-in): M -.11,-.02; L -.11,-.6; Q -.05,-.565, 0,-.59; Q .07,-.62, .11,-.58; L .11,-.36; Q .125,-.3, .11,-.26; L .11,-.02; Z.
3. strokeStyle LEAD, lineWidth .08, lineJoin 'round', stroke(body); fillStyle g, fill(body).
4. If not lit: strokeStyle `rgba(${rgb},.55)`, lineWidth .022, stroke(body). If lit: h = createLinearGradient(0, -.62, 0, -.3), stops 0 'rgba(255,240,200,.75)', 1 'rgba(255,200,120,0)'; fillStyle h, fill(body).
5. fillStyle LEAD, fillRect(-.21, -.055, .42, .1); fillStyle GILT if lit else '#7d6238', fillRect(-.185, -.035, .37, .05).
6. strokeStyle '#2a1408' if lit else '#8a7d6c', lineWidth .028, beginPath, moveTo(0, -.58), lineTo(.005 if lit else .03, -.68), stroke().
B. If lit: j = sin(t·9 + seed·2.4)·.5 + sin(t·14.7 + seed·5)·.3. stamp('halo', x, y − tall·.78, tall, [-.5, -.5, .5, .5], draw, .8 + .2·j), draw(c): g = createRadialGradient(0, 0, 0, 0, 0, .5), stops 0 'rgba(255,190,90,.55)', .4 'rgba(255,140,40,.16)', 1 'rgba(255,120,30,0)'; fillStyle g; fillRect(-.5, -.5, 1, 1).
   Then on the main context: save; translate(x, y − tall·.645); scale(tall·.95, tall·(.8 + .06·j)); transform(1, 0, .05·j, 1, 0, 0); fill FLAME with '#ffb648'; translate(0, -.03); scale(.55, .62); fill FLAME with '#fff8e0'; restore.
C. If not lit and since < 1.4, a wisp of smoke: k = since/1.4; save; globalAlpha *= (1 − k)·.6; strokeStyle '#d8cfc4'; lineWidth tall·(.03 + .05·k); lineCap 'round'; beginPath; moveTo(x, y − tall·.7); bezierCurveTo(x + tall·.18·sin(since·5), y − tall·(.8 + .2·k), x − tall·.16, y − tall·(.85 + .4·k), x + tall·.1·sin(since·4 + 1), y − tall·(.9 + .7·k)); stroke(); restore.

### letterbox(k)
h = H·.11·k (this.H). fillStyle '#000'; fillRect(0, 0, W, h); fillRect(0, H − h, W, h). If k > .01: fillStyle `rgba(233,189,116,${.32 * k})`; w = max(1, H·.0012); fillRect(0, h − w, W, w); fillRect(0, H − h, W, w).
