# Spec: src/render.js

Written by Claude Code from the first version of the game. Junie writes the module from this page.

One exported class, `Renderer`: it owns the WebGL 2 context and draws a frame with the programs of `src/shaders.js` (spec: shaders.md). The stream of WebGL calls is recorded and compared with the first version call by call, so the ORDER and the arguments of every `gl.` call matter, including redundant ones. Do not add, drop, merge or cache calls beyond what is written here.

Imports: `TYPES` from `./figures.js` (a table: type name → [number, reach]); `VS, BAKE_SKY, BAKE_DISC, scene, DOWN, UP, STREAK, FINAL` from `./shaders.js`. Only `Renderer` is exported.

Constants: at most `MAX` = 12 things; `LEVELS` = 6 bloom levels; the colour grade of the three acts `GRADE` = [[.03, .012, -.02], [.004, -.004, .03], [.035, -.012, -.012]]; local `clamp(x, a, b)` = max(a, min(b, x)).

## 1. Module helpers
**program(gl, fs)** → `{ p, u }`. Calls: createProgram; for the vertex shader (VS) and then the fragment shader (fs): createShader, shaderSource, compileShader, attachShader, deleteShader; then bindAttribLocation(p, 0, 'p'), linkProgram. No status is read here, so that the browser can compile all programs in parallel. `u(name)` returns the uniform location, asked from gl once for each name and then remembered (remember null too: test with `name in cache`).

**check(gl, q)**: return if getProgramParameter(q.p, LINK_STATUS) is true, or else if gl.isContextLost(). Otherwise collect getShaderInfoLog of each of getAttachedShaders(q.p), joined by a newline, and throw an Error whose message is getProgramInfoLog(q.p) followed directly by those logs.

**hole(cam, asp)**: where the black hole (the origin) stands in a view. cam has E, F, S, U (arrays of 3) and focal. d = -E (not normalised in itself); dot(a) = a·d / |d|. z = dot(F). If z < .15 return null. Otherwise [.5 + dot(S)/z·focal/asp/2, .5 + dot(U)/z·focal/2, min(1, (z - .15)·3)].

## 2. State and constructor
`constructor(canvas)`: this.cv = canvas. this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }). If null, throw Error('This browser has no WebGL 2.').

Fields other modules and tests read, with their starting values: top .8, scale .8, slow 0, good 0, wait 180, limit 21, avg 16, tried false, lost false, fixed null, lines null. (`rose` is not set until pace sets it.) Float32Arrays op, oc, oa of 4·MAX and oq of 3·MAX.

Then listeners on the canvas: 'webglcontextlost' → preventDefault(), lost = true. 'webglcontextrestored' → tg = null, init(), then lost = false. Last, call init().

## 3. init()
1. this.hdr = true if getExtension('EXT_color_buffer_float') gives something, or else if getExtension('EXT_color_buffer_half_float') does (the second is asked only when the first fails).
2. Programs in this order: BAKE_SKY, BAKE_DISC (local), then this.scene = scene([]), this.loud = scene(['JETS']), this.last = scene(['JETS', 'NOVA']), this.down = DOWN, this.up = UP, this.streak = STREAK, this.fin = FINAL. All nine are created first; only then check() runs on each in the same order.
3. this.vao: createVertexArray, bindVertexArray(vao), bindBuffer(ARRAY_BUFFER, createBuffer()), bufferData(ARRAY_BUFFER, Float32Array [-1, -1, 3, -1, -1, 3], STATIC_DRAW), enableVertexAttribArray(0), vertexAttribPointer(0, 2, FLOAT, false, 0, 0), bindVertexArray(null). Its own vertex array, so nothing another module binds can disturb these passes.
4. this.sets = new Map(). this.bake(skyProgram, discProgram). deleteProgram for both, sky first.
5. Warm-up: a driver finishes a program only when it first draws, so draw a few pixels now or the first quasar would stutter. t = this.target(4, 4); this.ready(); activeTexture(TEXTURE1); bindTexture(TEXTURE_CUBE_MAP, sky); activeTexture(TEXTURE0); bindTexture(TEXTURE_2D, gas); viewport(0, 0, 4, 4). For scene, loud, last: useProgram, uniform1i(Sky, 1), drawArrays(TRIANGLES, 0, 3). Then deleteTexture(t.t), deleteFramebuffer(t.f), bindFramebuffer(FRAMEBUFFER, null), bindVertexArray(null).

## 4. bake(sky, disc)
Draws the noise fields once, into textures with mip levels, which is what removes moire.
1. f = createFramebuffer(). Sizes: cube N = 512; disc W = 2048, H = 512. Cube format RGBA16F if hdr, else RGBA8. this.ready(). bindFramebuffer(FRAMEBUFFER, f).
2. this.sky = createTexture(); bindTexture(TEXTURE_CUBE_MAP, sky); texStorage2D(TEXTURE_CUBE_MAP, 10, format, N, N); useProgram(sky program); viewport(0, 0, N, N); uniform2f(P, 1/N, 1/N).
3. For each face i = 0..5: framebufferTexture2D(FRAMEBUFFER, COLOR_ATTACHMENT0, TEXTURE_CUBE_MAP_POSITIVE_X + i, this.sky, 0); uniform3fv for X, Y, Z in turn; drawArrays(TRIANGLES, 0, 3).

| i | X | Y | Z |
|---|---|---|---|
| 0 | 0, 0, -1 | 0, -1, 0 | 1, 0, 0 |
| 1 | 0, 0, 1 | 0, -1, 0 | -1, 0, 0 |
| 2 | 1, 0, 0 | 0, 0, 1 | 0, 1, 0 |
| 3 | 1, 0, 0 | 0, 0, -1 | 0, -1, 0 |
| 4 | 1, 0, 0 | 0, -1, 0 | 0, 0, 1 |
| 5 | -1, 0, 0 | 0, -1, 0 | 0, 0, -1 |

4. generateMipmap(TEXTURE_CUBE_MAP); texParameteri on the cube: MIN_FILTER LINEAR_MIPMAP_LINEAR, then MAG_FILTER LINEAR.
5. this.gas = createTexture(); bindTexture(TEXTURE_2D, gas); texStorage2D(TEXTURE_2D, 12, RGBA8, W, H) (always RGBA8); framebufferTexture2D(FRAMEBUFFER, COLOR_ATTACHMENT0, TEXTURE_2D, gas, 0); useProgram(disc program); viewport(0, 0, W, H); uniform2f(P, 1/W, 1/H); drawArrays; generateMipmap(TEXTURE_2D); texParameteri on TEXTURE_2D: MIN_FILTER LINEAR_MIPMAP_LINEAR, MAG_FILTER LINEAR, WRAP_S REPEAT, WRAP_T MIRRORED_REPEAT.
6. deleteFramebuffer(f); bindFramebuffer(FRAMEBUFFER, null).

## 5. ready() and target(w, h)
`ready()`: the state every pass relies on, called again after foreign code has drawn: bindVertexArray(vao); disable BLEND, DEPTH_TEST, SCISSOR_TEST, CULL_FACE, in that order; colorMask(true, true, true, true).

`target(w, h)`: createTexture first; then w and h become max(2, Math.round(·)). bindTexture(TEXTURE_2D, t); texStorage2D(TEXTURE_2D, 1, RGBA16F if hdr else RGBA8, w, h); texParameteri MIN_FILTER LINEAR, MAG_FILTER LINEAR, WRAP_S CLAMP_TO_EDGE, WRAP_T CLAMP_TO_EDGE; f = createFramebuffer; bindFramebuffer(FRAMEBUFFER, f); framebufferTexture2D(FRAMEBUFFER, COLOR_ATTACHMENT0, TEXTURE_2D, t, 0). Return `{ t, f, w, h }` with the rounded sizes.

## 6. resize(w, h, detail = 1)
The pictures a frame passes through. The last five sizes are kept, so a scene can change its detail without a hitch.
- k = max(.3, this.scale · Math.round(clamp(detail, .5, 1)·20)/20). Key = w, h and k.toFixed(3), joined by commas. W = w·k, H = h·k (not rounded here). If cv.width differs from w or cv.height from h, set both.
- If the map `sets` has the key: when it is not already this.tg, delete it and set it again (so it becomes the newest); this.tg = it; return.
- Otherwise, if sets.size > 4: take the first entry of the map (the oldest), delete it from the map, and for each of its pictures (main, every mip, both st) deleteTexture(t) then deleteFramebuffer(f).
- Then create and store, in this order: main = target(W, H); mip[i] = target(W/2^(i+1), H/2^(i+1)) for i = 0..5; st = two of target(W/8, H/8). this.tg = `{ main, mip, st }`, stored under the key.

## 7. pace(ms): fit the resolution to the machine
Called with the length of each frame. Do exactly this, in order:
1. Return if not ms > 0, or if ms > 500.
2. late = ms > limit. slow = late ? slow + 1 : max(0, slow - .5). good = late ? max(0, good - 20) : good + 1.
3. avg += (ms - avg)·.05.
4. If limit > 21 and (slow > 30 or avg < 21): limit = 21, slow = good = 0, return.
5. If slow > 60 and scale <= .35 and not tried and avg > 23 and avg < 43: tried = true, limit = max(45, avg·1.35), scale = top, slow = good = 0. (Still late at the lowest resolution: a screen of 24 to 40 Hz, not a slow chip, so give the pixels back. Tried once; step 4 undoes it.)
6. If slow > 30 and scale > .35: if rose and good < 600, wait = min(900, wait·2); then rose = false; scale = max(.35, scale·.86); slow = good = 0.
7. Else (not 6) if good > wait and scale < top: scale = min(top, scale·1.07); rose = true; good = slow = 0.

## 8. size()
this.fixed if set. Otherwise d = min(devicePixelRatio || 1, 2), k = min(1, 1920/(innerWidth·d)), and [max(2, Math.round(innerWidth·d·k)), max(2, Math.round(innerHeight·d·k))].

## 9. draw(views, T, fx = {}, world = {})
A view is `{ cam, x, y, w, h, objs?, lines?, glass?, fx? }`: x, y, w, h in 0..1 of the canvas with y measured from the top.

**9.1 Start.** Return if this.lost or gl.isContextLost(). ready(). resize(...size(), world.detail). Local `tri` = drawArrays(TRIANGLES, 0, 3). Local `f1(q, o)`: for each key of o in order, uniform1f(q.u(key), o[key] || 0).
heat = clamp(world.heat ?? .3, 0, 1). pal = clamp(world.palette || 0, 0, 2). pl = world.planet. nova = world.nova > 0 ? max(.001, 1 - world.nova) : 0 (world.nova starts at 1 and runs down, the shell grows as it does).

**9.2 For each view, the scene.**
1. q = this.last if nova is not 0, else this.loud if world.jet > .001, else this.scene. x = round(v.x·main.w); w = round((v.x + v.w)·main.w) - x; h = round(v.h·main.h); y = main.h - round(v.y·main.h) - h.
2. useProgram(q.p); bindFramebuffer(FRAMEBUFFER, main.f); viewport(x, y, w, h).
3. If views.length > 1: enable(SCISSOR_TEST), scissor(x, y, w, h). Else if world.bars > .01: b = floor(world.bars·h) - 2; clearColor(0, 0, 0, 1); clear(COLOR_BUFFER_BIT); enable(SCISSOR_TEST); scissor(x, y + b, w, h - 2b) (nothing is traced behind the black bars of a ride).
4. activeTexture(TEXTURE1); bindTexture(TEXTURE_CUBE_MAP, sky); uniform1i(Sky, 1); activeTexture(TEXTURE0); bindTexture(TEXTURE_2D, gas); uniform1i(Gas, 0).
5. uniform2f(R, w, h); uniform2f(Off, x, y); uniform3fv of cam.E, cam.F, cam.U, cam.S to E, F, U, S in that order.
6. e = fx overlaid with v.fx. f1 with, in this order: T: T; Drain: clamp(e.focus || 0, 0, 1); Foc: v.cam.focal; Heat: heat; Jet: world.jet; Hush: clamp(world.hush || 0, 0, 1); Wave: world.wave ?? 9; Nova: nova; Pal: pal; Eyes: world.eyes; Lit: world.lit ?? 1; Quiet: world.quiet; Near: world.near; Vault: world.vault ?? 1.
7. far = max(15, |cam.E|·1.02, nova ? min(32, nova·30 + 2) : 0); then for every o of v.objs (all, not only the first 12): far = max(far, |o.p| + o.r·2.5). Past this distance light is straight and nothing is left to meet. Lengths by Math.hypot. uniform2f(Far, far, max(far, pl ? |pl.p| + pl.r·2.5 : 0)).
8. uniform4f(PL, pl.p and pl.r, or four zeros). this.objects(q, v). tri().
9. L = v.lines. If L: bindVertexArray(null); activeTexture(TEXTURE0); enable(BLEND); blendFunc(ONE, ONE). by = the first of L.lines, L.batch, L.owner, L.L, this.lines that is truthy. If by has a truthy `draw`, by.draw(L); else if L.draw is a function, L.draw(L). Then ready().
10. If v.glass: bindVertexArray(null); v.glass.draw(); ready().
11. disable(SCISSOR_TEST).

**9.3 Bloom.** `pass(q, src, dst, set)`: useProgram(q.p); bindFramebuffer(FRAMEBUFFER, dst.f); viewport(0, 0, dst.w, dst.h); activeTexture(TEXTURE0); bindTexture(TEXTURE_2D, src.t); uniform1i(A, 0); uniform2f(P, 1/dst.w, 1/dst.h); uniform2f(Q, 1/src.w, 1/src.h); f1(q, set); tri().
- Down: for i = 0..5: pass(down, main for i = 0 else mip[i-1], mip[i], { First: 1 for i = 0 else 0 }).
- Streaks: pass(streak, mip[2], st[0], { W: 1.6, Cut: 1 }); pass(streak, st[0], st[1], { W: 7, Cut: 0 }).
- Up: for i = 5 down to 1: enable(BLEND); blendFunc(ONE, ONE); pass(up, mip[i], mip[i-1], { K }) with K = .75, .75, .7, .62, .5 for i = 5, 4, 3, 2, 1. After the loop disable(BLEND) once.

**9.4 The finished picture.**
1. q = fin. useProgram; bindFramebuffer(FRAMEBUFFER, null); viewport(0, 0, cv.width, cv.height).
2. For i = 0..3 with the pictures main, mip[0], st[1], mip[2]: activeTexture(TEXTURE0 + i); bindTexture(TEXTURE_2D, its t); uniform1i(A, B, C or D, i).
3. Tint: g = GRADE[floor(pal)], g2 = GRADE[ceil(pal)], m = pal % 1; uniform3f(Tint, each part g + (g2 - g)·m).
4. boom = nova ? .5·min(1, nova/.04)·exp(-nova/.065) : 0 (the glow the wave is born in, never a single white frame).
5. uniform2f(P, 1/cv.width, 1/cv.height); uniform2f(Px, 1/main.w, 1/main.h).
6. For each view (each player's part is finished on its own): W, H = cv size; x = round(v.x·W); w = round((v.x + v.w)·W) - x; h = round(v.h·H); y = H - round(v.y·H) - h. e = v.fx ? fx overlaid with v.fx : fx. at = e.at || [v.x + v.w/2, 1 - v.y - v.h/2]. by = 1 - v.y - v.h. viewport(x, y, w, h).
   - own(p) = [(p[0] - v.x)/v.w, (p[1] - by)/v.h], from the shared picture to this frame. sun = own(e.from) if e.from and boom < .02, else hole(v.cam, w/h). k = 0 if sun is null, else sun[2] ?? 1.
   - uniform4f(Vw, x/W, y/H, w/W, h/H). uniform2fv(At, own(at)). uniform2f(Sun, sun[0], sun[1]) or (.5, .5) when null.
   - f1 with, in this order: T: T % 61; Hurt: clamp(e.hurt || 0, 0, 1); Shock: e.shock; Dim: e.dim ?? 1; Rush: e.rush; Foc: e.focus; Cut: e.cut; Own: world.quiet; Rays: ((e.rays ?? .1) + .13·(world.jet || 0))·k; White: max(e.flash || 0, boom). Then tri().
7. activeTexture(TEXTURE0); bindVertexArray(null).

## 10. objects(q, v)
n = min(MAX, number of v.objs, or 0). uniform1i(NO, n). If n is 0, return. For i = 0..n-1, o = v.objs[i]:
- [ty, reach] = TYPES[o.type], or TYPES.drifter for an unknown type. pp = o.pp || v.cam.E. d = pp - o.p, l = |d| || 1. f = clamp(o.f || 0, 0, 1).
- op gets o.p and max(.001, o.r). oc gets o.c and f.
- oa gets ty; clamp(o.a || 0, 0, 1); the reach: f > 0 ? min(3.5, 1.6 + 1.6·(1 - f ** 2.4) + (1 - f) ** 2) : reach; o.open ?? 0.
- oq gets o.dir if given, else d/l.
Entries past n keep what they held before. Then uniform4fv('OP[0]', op), uniform4fv('OC[0]', oc), uniform4fv('OA[0]', oa), uniform3fv('OQ[0]', oq), always the whole arrays.
