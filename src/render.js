import { TYPES } from './figures.js';
import { VS, BAKE_SKY, BAKE_DISC, BAKE_GLASS, scene, DOWN, UP, STREAK, FINAL } from './shaders.js';

const MAX = 12;
const LEVELS = 6;
const BAYS = 16, ROWS = 11, FAINT = 16;
const LAT = [-.16, -.16, .19, -.55, -.69, -.69, -.69, -.94, -1.25, .63, 1.16];
const OFF = [-.075, .075, 0, 0, -.1, 0, .1, 0, 0, 0, 0];
const RANK = [0, 0, .12, .5, .35, .3, .35, .45, .8, .4, .75];
const WINDOWS = Array.from({ length: BAYS }, (_, b) => Array.from({ length: ROWS }, (_, w) => {
  const a = ((b + .5) / BAYS - .5) * 2 * Math.PI + OFF[w], c = Math.cos(LAT[w]);
  const h = Math.abs(Math.sin((11 * b + w) * 78.233 + 1.7) * 43758.5453) % 1;
  return { at: 16 * w + b, d: [Math.cos(a) * c, Math.sin(LAT[w]), Math.sin(a) * c],
    rank: RANK[w], order: h + .7 * RANK[w], ph: 6.28 * h };
})).flat().sort((a, b) => a.order - b.order);
WINDOWS.forEach((w, i) => { w.turn = i / WINDOWS.length; });
const GRADE = [[.03, .012, -.02], [.004, -.004, .03], [.035, -.012, -.012]];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function program(gl, fs) {
  const p = gl.createProgram();
  const vs = gl.createShader(gl.VERTEX_SHADER);
  gl.shaderSource(vs, VS);
  gl.compileShader(vs);
  gl.attachShader(p, vs);
  gl.deleteShader(vs);
  const frag = gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(frag, fs);
  gl.compileShader(frag);
  gl.attachShader(p, frag);
  gl.deleteShader(frag);
  gl.bindAttribLocation(p, 0, 'p');
  gl.linkProgram(p);
  const cache = Object.create(null);
  const u = name => {
    if (!(name in cache)) cache[name] = gl.getUniformLocation(p, name);
    return cache[name];
  };
  return { p, u };
}

function check(gl, q) {
  if (gl.getProgramParameter(q.p, gl.LINK_STATUS)) return;
  if (gl.isContextLost()) return;
  const logs = gl.getAttachedShaders(q.p).map(s => gl.getShaderInfoLog(s)).join('\n');
  throw new Error(gl.getProgramInfoLog(q.p) + logs);
}

function hole(cam, asp) {
  const d = cam.E.map(x => -x);
  const len = Math.hypot(...d);
  const dot = a => (a[0] * d[0] + a[1] * d[1] + a[2] * d[2]) / len;
  const z = dot(cam.F);
  if (z < .15) return null;
  return [.5 + dot(cam.S) / z * cam.focal / asp / 2,
    .5 + dot(cam.U) / z * cam.focal / 2, Math.min(1, (z - .15) * 3)];
}

export class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    this.gl = canvas.getContext('webgl2', {
      antialias: false, alpha: false, depth: false, stencil: false,
      powerPreference: 'high-performance'
    });
    if (!this.gl) throw new Error('This browser has no WebGL 2.');
    this.top = .8;
    this.scale = .8;
    this.slow = 0;
    this.good = 0;
    this.wait = 180;
    this.limit = 21;
    this.avg = 16;
    this.tried = false;
    this.lost = false;
    this.fixed = null;
    this.lines = null;
    this.op = new Float32Array(4 * MAX);
    this.oc = new Float32Array(4 * MAX);
    this.oa = new Float32Array(4 * MAX);
    this.oq = new Float32Array(3 * MAX);
    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      this.lost = true;
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.tg = null;
      this.init();
      this.lost = false;
    });
    this.init();
  }

  init() {
    const gl = this.gl;
    this.hdr = !!gl.getExtension('EXT_color_buffer_float')
      || !!gl.getExtension('EXT_color_buffer_half_float');
    const sky = program(gl, BAKE_SKY);
    const disc = program(gl, BAKE_DISC);
    const wall = program(gl, BAKE_GLASS);
    this.scene = program(gl, scene([]));
    this.loud = program(gl, scene(['JETS']));
    this.twin = program(gl, scene(['TWIN']));
    this.down = program(gl, DOWN);
    this.up = program(gl, UP);
    this.streak = program(gl, STREAK);
    this.fin = program(gl, FINAL);
    for (const q of [sky, disc, wall, this.scene, this.loud, this.twin,
      this.down, this.up, this.streak, this.fin]) {
      check(gl, q);
    }
    // Keep fullscreen passes independent of vertex state bound by other modules.
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    this.sets = new Map();
    this.bake(sky, disc);
    this.build(wall);
    gl.deleteProgram(sky.p);
    gl.deleteProgram(disc.p);
    gl.deleteProgram(wall.p);
    const t = this.target(4, 4);
    this.ready();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.sky);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.gas);
    gl.viewport(0, 0, 4, 4);
    for (const q of [this.scene, this.loud, this.twin]) {
      gl.useProgram(q.p);
      gl.uniform1i(q.u('Sky'), 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.deleteTexture(t.t);
    gl.deleteFramebuffer(t.f);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindVertexArray(null);
  }

  bake(sky, disc) {
    const gl = this.gl;
    const N = 512;
    const W = 2048;
    const H = 512;
    const format = this.hdr ? gl.RGBA16F : gl.RGBA8;
    const f = gl.createFramebuffer();
    this.ready();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    this.sky = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.sky);
    gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 10, format, N, N);
    gl.useProgram(sky.p);
    gl.viewport(0, 0, N, N);
    gl.uniform2f(sky.u('P'), 1 / N, 1 / N);
    const faces = [
      [[0, 0, -1], [0, -1, 0], [1, 0, 0]],
      [[0, 0, 1], [0, -1, 0], [-1, 0, 0]],
      [[1, 0, 0], [0, 0, 1], [0, 1, 0]],
      [[1, 0, 0], [0, 0, -1], [0, -1, 0]],
      [[1, 0, 0], [0, -1, 0], [0, 0, 1]],
      [[-1, 0, 0], [0, -1, 0], [0, 0, -1]]
    ];
    for (let i = 0; i < 6; i++) {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, this.sky, 0);
      gl.uniform3fv(sky.u('X'), faces[i][0]);
      gl.uniform3fv(sky.u('Y'), faces[i][1]);
      gl.uniform3fv(sky.u('Z'), faces[i][2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // Mips keep the baked noise fields from aliasing at a distance.
    gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    this.gas = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.gas);
    gl.texStorage2D(gl.TEXTURE_2D, 12, gl.RGBA8, W, H);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.gas, 0);
    gl.useProgram(disc.p);
    gl.viewport(0, 0, W, H);
    gl.uniform2f(disc.u('P'), 1 / W, 1 / H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    gl.deleteFramebuffer(f);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  build(wall) {
    const gl = this.gl, N = 2048, f = gl.createFramebuffer();
    this.ready();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    this.panes = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.panes);
    gl.texStorage2D(gl.TEXTURE_2D, 12, gl.RGBA8, N, N);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.panes, 0);
    gl.useProgram(wall.p);
    gl.viewport(0, 0, N, N);
    gl.uniform2f(wall.u('P'), 1 / N, 1 / N);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    this.burnt = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.burnt);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG8, BAYS, ROWS);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.levels = null;
    gl.deleteFramebuffer(f);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  burn(T, world) {
    const gl = this.gl, want = clamp(world.choir || 0, 0, 1);
    const fresh = !this.levels || want < this.choir - .02;
    if (fresh) {
      this.levels = new Float32Array(BAYS * ROWS);
      this.flare = new Float32Array(BAYS * ROWS);
      this.bytes = new Uint8Array(BAYS * ROWS);
      this.warm = new Float32Array(BAYS * ROWS).fill(1);
      this.pair = new Uint8Array(BAYS * ROWS * 2);
      this.caught = new Uint8Array(BAYS * ROWS);
      this.on = new Set();
      this.burnT = T;
    }
    const dt = clamp(T - this.burnT, 0, .1);
    this.burnT = T;
    this.choir = want;
    const n = FAINT + Math.round(want * (BAYS * ROWS - FAINT));
    const spark = world.spark?.k > 0 ? world.spark : null;
    if (this.on.size > n) {
      const lit = [...this.on];
      for (let i = lit.length - 1; i >= n; i--) this.on.delete(lit[i]);
    }
    while (this.on.size < n) {
      let next = null;
      if (spark && this.on.size >= FAINT) {
        let score = Infinity;
        for (const w of WINDOWS) {
          if (this.on.has(w)) continue;
          const d = Math.hypot(w.d[0] - spark.d[0], w.d[1] - spark.d[1], w.d[2] - spark.d[2]);
          const k = d + .35 * w.rank + 5 * Math.max(0, w.turn - want - .06);
          if (k < score) { score = k; next = w; }
        }
      } else {
        for (const w of WINDOWS) if (!this.on.has(w)) { next = w; break; }
      }
      if (!next) break;
      this.on.add(next);
      if (!fresh && spark) this.flare[next.at] = 1;
    }
    let i = 0;
    for (const w of this.on) {
      const goal = i++ < FAINT ? .16 + .84 * Math.min(1, 5 * want) : 1;
      this.levels[w.at] += (goal - this.levels[w.at]) * (fresh ? 1 : 1 - Math.exp(-7 * dt));
      this.flare[w.at] *= Math.exp(-2.2 * dt);
    }
    const blaze = clamp(world.blaze || 0, 0, 1);
    for (const w of WINDOWS) {
      const breathe = 1 + .06 * Math.sin(1.3 * T + w.ph)
        + blaze * (.45 + .2 * Math.sin(7 * T + 3 * w.ph));
      this.bytes[w.at] = Math.min(255,
        127.5 * (.85 * this.levels[w.at] * breathe + .9 * this.flare[w.at]));
      const fire = world.fire, cold = clamp(world.cold ?? 0, 0, 1);
      const aim = cold <= 0 ? 1 : fire
        ? Math.acos(clamp(w.d[0] * fire.d[0] + w.d[1] * fire.d[1] + w.d[2] * fire.d[2], -1, 1)) < fire.r ? 1 : 0
        : 0;
      if (!aim) this.caught[w.at] = 0;
      if (this.warm[w.at] < .5 && aim && fire && dt > 0 && this.on.has(w) && !this.caught[w.at]) {
        this.caught[w.at] = 1;
        if (!world.still) this.flare[w.at] = 1.2;
      }
      const rate = world.still ? 1.5 : 6;
      this.warm[w.at] += (aim - this.warm[w.at]) * (fresh ? 1 : 1 - Math.exp(-rate * dt));
      this.pair[2 * w.at] = this.bytes[w.at];
      this.pair[2 * w.at + 1] = Math.round(255 * this.warm[w.at]);
    }
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.burnt);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BAYS, ROWS, gl.RG, gl.UNSIGNED_BYTE, this.pair);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.activeTexture(gl.TEXTURE0);
  }

  ready() {
    const gl = this.gl;
    // Foreign drawing may leave state behind, so restore every pass dependency.
    gl.bindVertexArray(this.vao);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.CULL_FACE);
    gl.colorMask(true, true, true, true);
  }

  target(w, h) {
    const gl = this.gl;
    const t = gl.createTexture();
    w = Math.max(2, Math.round(w));
    h = Math.max(2, Math.round(h));
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, this.hdr ? gl.RGBA16F : gl.RGBA8, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  }

  resize(w, h, detail = 1) {
    const gl = this.gl;
    const k = Math.max(.3, this.scale * Math.round(clamp(detail, .5, 1) * 20) / 20);
    const key = [w, h, k.toFixed(3)].join(',');
    const W = w * k;
    const H = h * k;
    if (this.cv.width !== w || this.cv.height !== h) {
      this.cv.width = w;
      this.cv.height = h;
    }
    if (this.sets.has(key)) {
      const set = this.sets.get(key);
      if (set !== this.tg) {
        this.sets.delete(key);
        this.sets.set(key, set);
      }
      this.tg = set;
      return;
    }
    if (this.sets.size > 5) {
      const [oldKey, old] = this.sets.entries().next().value;
      this.sets.delete(oldKey);
      for (const pic of [old.main, ...old.mip, ...old.st]) {
        gl.deleteTexture(pic.t);
        gl.deleteFramebuffer(pic.f);
      }
    }
    const main = this.target(W, H);
    const mip = [];
    for (let i = 0; i < LEVELS; i++) mip.push(this.target(W / 2 ** (i + 1), H / 2 ** (i + 1)));
    const st = [this.target(W / 8, H / 8), this.target(W / 8, H / 8)];
    this.tg = { main, mip, st };
    this.sets.set(key, this.tg);
  }

  pace(ms) {
    if (!(ms > 0) || ms > 500) return;
    const late = ms > this.limit;
    this.slow = late ? this.slow + 1 : Math.max(0, this.slow - .5);
    this.good = late ? Math.max(0, this.good - 20) : this.good + 1;
    this.avg += (ms - this.avg) * .05;
    if (this.limit > 21 && (this.slow > 30 || this.avg < 21)) {
      this.limit = 21;
      this.slow = this.good = 0;
      return;
    }
    if (this.slow > 60 && this.scale <= .35 && !this.tried && this.avg > 23 && this.avg < 43) {
      this.tried = true;
      this.limit = Math.max(45, this.avg * 1.35);
      this.scale = this.top;
      this.slow = this.good = 0;
    }
    if (this.slow > 30 && this.scale > .35) {
      if (this.rose && this.good < 600) this.wait = Math.min(900, this.wait * 2);
      this.rose = false;
      this.scale = Math.max(.35, this.scale * .86);
      this.slow = this.good = 0;
    } else if (this.good > this.wait && this.scale < this.top) {
      this.scale = Math.min(this.top, this.scale * 1.07);
      this.rose = true;
      this.good = this.slow = 0;
    }
  }

  size() {
    if (this.fixed) return this.fixed;
    const d = Math.min(globalThis.devicePixelRatio || 1, 2);
    const k = Math.min(1, 1920 / (globalThis.innerWidth * d));
    return [Math.max(2, Math.round(globalThis.innerWidth * d * k)),
      Math.max(2, Math.round(globalThis.innerHeight * d * k))];
  }

  draw(views, T, fx = {}, world = {}) {
    const gl = this.gl;
    if (this.lost || gl.isContextLost()) return;
    this.ready();
    this.resize(...this.size(), world.detail);
    this.burn(T, world);
    const tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
    const f1 = (q, o) => {
      for (const key of Object.keys(o)) gl.uniform1f(q.u(key), o[key] || 0);
    };
    const heat = clamp(world.heat ?? .3, 0, 1);
    const pal = clamp(world.palette || 0, 0, 2);
    const pl = world.planet;
    const { main, mip, st } = this.tg;

    for (const v of views) {
      const q = world.twin ? this.twin : world.jet > .001 ? this.loud : this.scene;
      const x = Math.round(v.x * main.w);
      const w = Math.round((v.x + v.w) * main.w) - x;
      const h = Math.round(v.h * main.h);
      const y = main.h - Math.round(v.y * main.h) - h;
      gl.useProgram(q.p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, main.f);
      gl.viewport(x, y, w, h);
      if (views.length > 1) {
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(x, y, w, h);
      } else if (world.bars > .01) {
        const b = Math.floor(world.bars * h) - 2;
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(x, y + b, w, h - 2 * b);
      }
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.sky);
      gl.uniform1i(q.u('Sky'), 1);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.gas);
      gl.uniform1i(q.u('Gas'), 0);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, this.panes);
      gl.uniform1i(q.u('Panes'), 2);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, this.burnt);
      gl.uniform1i(q.u('Burn'), 3);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform2f(q.u('R'), w, h);
      gl.uniform2f(q.u('Off'), x, y);
      gl.uniform3fv(q.u('E'), v.cam.E);
      gl.uniform3fv(q.u('F'), v.cam.F);
      gl.uniform3fv(q.u('U'), v.cam.U);
      gl.uniform3fv(q.u('S'), v.cam.S);
      const e = { ...fx, ...v.fx };
      f1(q, {
        T,
        Cold: clamp(world.cold ?? 0, 0, 1),
        RunK: world.run?.k || 0,
        Drain: clamp(e.focus || 0, 0, 1),
        Foc: v.cam.focal,
        Heat: heat,
        Jet: world.jet,
        Hush: clamp(world.hush || 0, 0, 1),
        Wave: world.wave ?? 9,
        Pal: pal,
        Eyes: world.eyes,
        Lit: world.lit ?? 1,
        Quiet: world.quiet,
        Near: world.near,
        Vault: world.vault ?? 1,
        Big: world.big ?? 1,
        Shaft: clamp(world.blaze || 0, 0, 1)
      });
      const fire = world.fire, run = world.run;
      if (fire) gl.uniform4f(q.u('Fire'), fire.p[0], fire.p[1], fire.p[2], fire.r);
      else gl.uniform4f(q.u('Fire'), 0, 1, 0, -9);
      if (run) gl.uniform4f(q.u('Run'), run.d[0], run.d[1], run.d[2], run.r);
      else gl.uniform4f(q.u('Run'), 0, 1, 0, -9);
      const waves = world.waves || [], w0 = waves[0] || {}, w1 = waves[1] || {};
      gl.uniform4f(q.u('Waves'), w0.r || 0, w0.k || 0, w1.r || 0, w1.k || 0);
      const spark = world.spark;
      if (spark?.k > 0) gl.uniform4f(q.u('Spark'), spark.d[0], spark.d[1], spark.d[2], spark.k);
      else gl.uniform4f(q.u('Spark'), 0, 0, 0, 0);
      if (world.twin) {
        const twin = world.twin;
        gl.uniform4f(q.u('Two'), twin.p[0], twin.p[1], twin.p[2], twin.m);
        gl.uniform1f(q.u('Form'), clamp(twin.a ?? 1, 0, 1));
      }
      let far = Math.max(15, Math.hypot(...v.cam.E) * 1.02);
      for (const o of v.objs || []) far = Math.max(far, Math.hypot(...o.p) + o.r * 2.5);
      gl.uniform2f(q.u('Far'), far, Math.max(far, pl ? Math.hypot(...pl.p) + pl.r * 2.5 : 0));
      if (pl && pl.p) gl.uniform4f(q.u('PL'), pl.p[0], pl.p[1], pl.p[2], pl.r);
      else gl.uniform4f(q.u('PL'), 0, 0, 0, 0);
      if (!world.twin) this.objects(q, v);
      tri();
      const L = v.lines;
      if (L) {
        gl.bindVertexArray(null);
        gl.activeTexture(gl.TEXTURE0);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        const by = L.lines || L.batch || L.owner || L.L || this.lines;
        if (by && by.draw) by.draw(L);
        else if (typeof L.draw === 'function') L.draw(L);
        this.ready();
      }
      if (v.glass) {
        gl.bindVertexArray(null);
        v.glass.draw();
        this.ready();
      }
      gl.disable(gl.SCISSOR_TEST);
    }

    const pass = (q, src, dst, set) => {
      gl.useProgram(q.p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f);
      gl.viewport(0, 0, dst.w, dst.h);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, src.t);
      gl.uniform1i(q.u('A'), 0);
      gl.uniform2f(q.u('P'), 1 / dst.w, 1 / dst.h);
      gl.uniform2f(q.u('Q'), 1 / src.w, 1 / src.h);
      f1(q, set);
      tri();
    };
    for (let i = 0; i < LEVELS; i++) {
      pass(this.down, i === 0 ? main : mip[i - 1], mip[i], { First: i === 0 ? 1 : 0 });
    }
    pass(this.streak, mip[2], st[0], { W: 1.6, Cut: 1 });
    pass(this.streak, st[0], st[1], { W: 7, Cut: 0 });
    const ks = { 5: .75, 4: .75, 3: .7, 2: .62, 1: .5 };
    for (let i = 5; i >= 1; i--) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      pass(this.up, mip[i], mip[i - 1], { K: ks[i] });
    }
    gl.disable(gl.BLEND);

    const q = this.fin;
    gl.useProgram(q.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.cv.width, this.cv.height);
    const pics = [main, mip[0], st[1], mip[2]];
    const samplers = ['A', 'B', 'C', 'D'];
    for (let i = 0; i < 4; i++) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, pics[i].t);
      gl.uniform1i(q.u(samplers[i]), i);
    }
    const g = GRADE[Math.floor(pal)];
    const g2 = GRADE[Math.ceil(pal)];
    const m = pal % 1;
    const cold = clamp(world.cold ?? 0, 0, 1);
    const ice = cold * (1 - clamp(world.fire ? world.fire.r / 2.6 : 0, 0, 1));
    const tint = [0, 1, 2].map(i => (g[i] + (g2[i] - g[i]) * m) * (1 - ice)
      + [-.018, .004, .034][i] * ice);
    gl.uniform3f(q.u('Tint'), tint[0], tint[1], tint[2]);
    gl.uniform2f(q.u('P'), 1 / this.cv.width, 1 / this.cv.height);
    gl.uniform2f(q.u('Px'), 1 / main.w, 1 / main.h);
    for (const v of views) {
      const W = this.cv.width;
      const H = this.cv.height;
      const x = Math.round(v.x * W);
      const w = Math.round((v.x + v.w) * W) - x;
      const h = Math.round(v.h * H);
      const y = H - Math.round(v.y * H) - h;
      const e = v.fx ? { ...fx, ...v.fx } : fx;
      const at = e.at || [v.x + v.w / 2, 1 - v.y - v.h / 2];
      const by = 1 - v.y - v.h;
      const own = p => [(p[0] - v.x) / v.w, (p[1] - by) / v.h];
      const sun = e.from ? own(e.from) : hole(v.cam, w / h);
      const k = sun === null ? 0 : sun[2] ?? 1;
      gl.viewport(x, y, w, h);
      gl.uniform4f(q.u('Vw'), x / W, y / H, w / W, h / H);
      gl.uniform2fv(q.u('At'), own(at));
      if (sun === null) gl.uniform2f(q.u('Sun'), .5, .5);
      else gl.uniform2f(q.u('Sun'), sun[0], sun[1]);
      f1(q, {
        T: T % 61,
        Hurt: clamp(e.hurt || 0, 0, 1),
        Shock: e.shock,
        Dim: e.dim ?? 1,
        Rush: e.rush,
        Foc: e.focus,
        Cut: e.cut,
        Own: world.quiet,
        Rays: (e.rays ?? .1) + .18 * (world.blaze || 0) + .13 * (world.jet || 0),
        White: e.flash || 0
      });
      tri();
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(null);
  }

  objects(q, v) {
    const gl = this.gl;
    const objs = v.objs || [];
    const n = Math.min(MAX, objs.length);
    gl.uniform1i(q.u('NO'), n);
    if (!n) return;
    for (let i = 0; i < n; i++) {
      const o = objs[i];
      const [ty, reach] = TYPES[o.type] || TYPES.drifter;
      const pp = o.pp || v.cam.E;
      const d = [pp[0] - o.p[0], pp[1] - o.p[1], pp[2] - o.p[2]];
      const l = Math.hypot(...d) || 1;
      const f = clamp(o.f || 0, 0, 1);
      this.op.set([o.p[0], o.p[1], o.p[2], Math.max(.001, o.r)], i * 4);
      this.oc.set([o.c[0], o.c[1], o.c[2], f], i * 4);
      this.oa.set([ty, clamp(o.a || 0, 0, 1),
        f > 0 ? Math.min(3.5, 1.6 + 1.6 * (1 - f ** 2.4) + (1 - f) ** 2) : reach,
        o.open ?? 0], i * 4);
      const dir = o.dir || [d[0] / l, d[1] / l, d[2] / l];
      this.oq.set(dir, i * 3);
    }
    gl.uniform4fv(q.u('OP[0]'), this.op);
    gl.uniform4fv(q.u('OC[0]'), this.oc);
    gl.uniform4fv(q.u('OA[0]'), this.oa);
    gl.uniform3fv(q.u('OQ[0]'), this.oq);
  }
}