import { projectFast } from './lines.js';

const shared = [0, 0];

const vertexShader = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aPlace;
layout(location = 1) in vec4 aE;
layout(location = 2) in vec4 aC;
layout(location = 3) in vec4 aK;
uniform float Aspect;

out vec4 e;
out vec4 c;
flat out vec4 k;

void main() {
  gl_Position = vec4(aPlace.x / Aspect, aPlace.y, 0.0, 1.0);
  e = aE;
  c = aC;
  k = aK;
}`;

const fragmentShader = `#version 300 es
precision highp float;

in vec4 e;
in vec4 c;
flat in vec4 k;
uniform float T;
out vec4 fragColor;

float S(float e0, float e1, float x) {
  return smoothstep(e0, e1, x);
}

float h(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p = p + dot(p, p + vec2(45.32));
  return fract(p.x * p.y);
}

float n2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x),
    mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y);
}

float arch(float x, float y, float w, float H, float t) {
  float R = (w * w + t * t) / (2.0 * w);
  float s = H - t;
  x = abs(x);
  float d = y < s ? w - x : R - length(vec2(x + R - w, y - s));
  return min(d, y);
}

void main() {
  // Chisel-stroke panes.
  if (k.x < 0.5) {
    float a = min(e.x, e.y);
    float b = min(e.z, e.w);
    float px = max(fwidth(e.x) + fwidth(e.z), 1e-4) * 0.6;
    float D = min(a, b - 0.006);
    float cov = S(0.0, 1.4 * px, D);
    if (cov <= 0.0) discard;

    float side = S(-2.0 * px, 2.0 * px, e.x - e.y);
    float up = cos(k.y);
    float s = mix(0.5 + 0.5 * up, 0.5 - 0.5 * up, side);
    float rim = S(0.022 + px, 0.0, a);
    float st = 0.8 + 0.4 * h(vec2(k.w, 3.0)) +
      0.25 * (n2(vec2(e.z * 9.0, k.w)) - 0.5);
    vec3 g = c.rgb * mix(vec3(0.42, 0.13, 0.04), vec3(1.5, 1.6, 1.7), s * s) * st *
      (0.85 + 0.5 * S(0.0, 0.09, a)) +
      vec3(1.0, 0.85, 0.6) * rim * 0.25 * dot(c.rgb, vec3(0.34));
    fragColor = vec4(g * cov * c.a, cov * min(c.a * 1.2, 1.0) * k.z);
    return;
  }

  // Leaded windows and their changing light.
  float x = e.x;
  float y = e.y;
  float H = e.z;
  float px = max(fwidth(y), 1e-4);
  float D = arch(x, y, 1.0, H, 1.45);
  if (D < -0.55) discard;

  vec3 A = c.rgb;
  if (y < 0.0) {
    float a1 = min(1.2 - abs(x), min(y + 0.17, -y));
    float a2 = min(1.42 - abs(x), min(y + 0.4, -0.17 - y));
    float q = max(a1, a2);
    float top = a1 > a2 ? -y : -0.17 - y;
    float in0 = S(0.0, 1.5 * px, q);
    if (in0 <= 0.0) discard;
    vec3 s = vec3(1.0, 0.66, 0.3) * (0.02 + 0.05 * n2(vec2(x * 5.0 + k.z, y * 22.0))) +
      (A + vec3(0.25, 0.16, 0.06)) *
      (1.1 * S(0.05 + px, 0.0, top) + 0.28 * exp(-9.0 * top)) * (1.15 - 0.6 * abs(x));
    fragColor = vec4(s * c.a * in0, in0 * clamp(c.a * 3.0, 0.0, 1.0));
    return;
  }

  const float M = 0.13;
  const float I = 1.0 - M;
  const float rh = 0.62;
  float y1 = y - M;
  float gi = D - M;
  float bars = 1.0;
  float id = 0.0;
  float hs = 0.0;
  float cs = 0.0;
  float dk = 1.0;
  float openAmt = 0.0;

  if (k.y < 0.5) {
    gi = arch(x, y1, I - 0.02, H - M * 2.0, 1.35);
    vec2 q = vec2(y1 + 1.05 * x, y1 - 1.05 * x) / 1.9;
    vec2 f = abs(fract(q) - 0.5);
    hs = h(floor(q) + k.z);
    bars = S(0.0, 1.5 * px + 0.02, (0.5 - max(f.x, f.y)) * 1.3 - 0.035);
    cs = 0.7 * h(floor(q.yx) + 7.0);
  } else if (k.y > 4.5) {
    gi = arch(x, y1, I - 0.02, H - M * 2.0, 1.35);
    float s = 1.9 * y1 + (x < 0.0 ? 0.0 : 7.3);
    float t = 1.0 - 2.0 * abs(fract(s) - 0.5);
    openAmt = S(0.0, 0.03 + px,
      gi - 0.03 - (0.1 + 0.42 * h(vec2(floor(s), k.z))) * t);
    hs = 0.6 * h(vec2(floor(s), 2.0));
  } else {
    if (k.y > 3.5) {
      float yt = 1.5;
      if (y1 < yt) {
        gi = min(min(I - 0.03 - abs(x), y1), yt - y1 - 0.03);
        id = 4.0;
      } else {
        float y2 = y1 - yt;
        float h2 = H - M - yt;
        float i2 = arch(abs(x) - I * 0.5, y2, I * 0.5 - 0.035, h2 - 0.42, 0.62);
        float oc = 0.21 - length(vec2(x, y2 - h2 + 0.44));
        id = i2 > oc ? (x < 0.0 ? 1.0 : 2.0) : 3.0;
        gi = max(i2, oc);
      }
      gi = min(gi, arch(x, y1, I - 0.02, H - M * 1.6, 1.35));
    } else if (k.y > 2.5) {
      vec2 r = vec2(x, y - (H - 1.16));
      float an = atan(r.y, r.x) + 0.5236;
      float s = floor(an / 1.0472 + 0.5) * 1.0472;
      float ro = length(r);
      vec2 p = ro * vec2(cos(an - s), sin(an - s));
      float pe = 0.155 - length((p - vec2(0.3, 0.0)) * vec2(0.82, 1.0));
      float ce = 0.1 - ro;
      float sx = abs(x) < 0.29 ? 0.0 : sign(x);
      float i2 = arch(x - 0.58 * sx, y1, 0.258,
        H - (sx == 0.0 ? 1.86 : 1.72), 0.5);
      i2 = min(i2, ro - 0.5);
      float oc = max(pe, ce);
      id = i2 > oc ? sx + 2.0 : (ce > pe ? 9.0 : 5.0 + mod(2.0 * s, 4.0));
      gi = max(i2, oc);
      cs = id > 4.0 ? 0.5 : 0.0;
    } else {
      float in2 = arch(abs(x) - I * 0.5, y1, I * 0.5 - 0.035, H - 1.18, 0.75);
      float oc = 0.3 - length(vec2(x, y - (H - 1.0)));
      id = in2 > oc ? (x < 0.0 ? 1.0 : 2.0) : 3.0;
      gi = max(in2, oc);
    }

    float sl = h(vec2(id, k.z));
    float y3 = y1 / rh + 0.6 * sl + x * (sl - 0.5) * 0.5;
    float row = floor(y3);
    float yb = (0.5 - abs(fract(y3) - 0.5)) * rh;
    bars = S(0.0, 1.5 * px + 0.012, yb - 0.016);
    hs = h(vec2(row + 13.0 * id, k.z));
    if (id > 2.5 || k.y > 3.5) {
      bars = 1.0;
      if (id > 3.5 && id < 4.5) hs = 0.62;
    }
  }

  if (k.y > 0.5 && k.y < 4.5) {
    float g2 = min(arch(x, y1, I - 0.02, H - M * 1.6, 1.35), -gi - 0.035);
    if (g2 > 0.0) {
      gi = g2;
      bars = 1.0;
      hs = 0.3;
      cs = k.y > 2.5 && k.y < 3.5 ? 0.95 : 0.35;
      dk = k.y > 2.5 ? 0.42 : 0.55;
    }
  }

  float in1 = S(0.0, 1.6 * px, gi - 0.012) * bars;
  float fy = clamp(y / H, 0.0, 1.0);
  float lit = S(-0.012 - px, 0.012 + px, e.w - fy);
  float fl = 0.6 * n2(vec2(2.0 * x + 7.0 * k.z, 1.4 * y - 0.6 * T)) +
    0.4 * n2(vec2(6.0 * x, 4.0 * y - 1.3 * T + k.z));
  float streak = 0.7 + 0.6 * n2(vec2(14.0 * x + 3.0 * k.z, 1.1 * y));
  A = mix(A, A * vec3(1.15, 0.55, 0.5) + vec3(0.02, 0.0, 0.03),
    (hs - 0.5) * 0.7 * step(0.5, hs) + 0.6 * cs);
  vec3 deep = A * A * 1.1;
  vec3 g = mix(deep, A, clamp(1.5 * fl, 0.0, 1.0)) * (0.5 + 0.9 * hs) *
    (0.72 + 0.45 * S(0.0, 0.22, gi)) * streak * (0.55 + 1.1 * fl);
  g += mix(A, vec3(1.0, 0.8, 0.5), 0.35) * k.w * pow(1.0 - fy, 1.5) * (0.35 + 0.8 * fl);
  g = g * mix(0.045, 1.0, lit) * c.a * dk;
  g += A * S(0.06, 0.0, abs(e.w - fy)) * step(fy, e.w + 0.001) * c.a * 0.8 *
    step(0.002, e.w) * step(e.w, 0.995);

  if (k.y > 4.5) {
    float f = 0.65 * n2(vec2(3.0 * x + k.z, 1.1 * y - 2.6 * T)) +
      0.35 * n2(vec2(9.0 * x, 3.0 * y - 5.0 * T));
    vec3 fire = mix(vec3(1.0, 0.36, 0.06), vec3(1.0, 0.8, 0.42),
      S(0.25, 0.75, f + 0.25 * (1.0 - abs(x)))) * (0.55 + 1.1 * f);
    g = mix(g * 0.55, fire * c.a * mix(0.07, 1.0, lit), openAmt);
  }

  float inside = S(0.0, 1.6 * px, D);
  float mould = S(0.0, 0.04, D) * S(M + 0.02, M - 0.03, D);
  vec3 gilt = vec3(1.0, 0.66, 0.28) *
    (0.05 + 0.5 * S(0.03, 0.07, D) * S(0.1, 0.07, D) *
      (0.35 + 0.65 * S(0.2 * H, H, y)) * c.a);
  vec3 col = (g * in1 + gilt * mould * (1.0 - in1)) * min(1.0, 7.0 * c.a);
  float outer = exp(-7.0 * max(-D, 0.0)) * (1.0 - inside);
  fragColor = vec4(col * inside + A * outer * 0.09 * c.a * lit * step(0.02, y),
    inside * mix(0.94, 0.86, in1) * clamp(3.0 * c.a, 0.0, 1.0));
}`;

function edgeDistance(p, q, x, y) {
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  const length = Math.hypot(dx, dy) || 1;
  return ((dx * (y - p[1])) - (dy * (x - p[0]))) / length;
}

export class Glass {
  constructor(gl) {
    this.data = new Float32Array(14 * 65536);
    this.n = 0;
    this.init(gl);
    this.T = 0;
    this.open = null;
    this.cam = null;
    this.aspect = 1;
  }

  init(gl) {
    this.gl = gl;
    this.p = gl.createProgram();

    const vs = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vs, vertexShader);
    gl.compileShader(vs);
    gl.attachShader(this.p, vs);

    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fs, fragmentShader);
    gl.compileShader(fs);
    gl.attachShader(this.p, fs);

    gl.linkProgram(this.p);
    if (!gl.getProgramParameter(this.p, gl.LINK_STATUS)) {
      throw new Error('glass: ' + [gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs)].join('\n'));
    }
    this.uA = gl.getUniformLocation(this.p, 'Aspect');
    this.uT = gl.getUniformLocation(this.p, 'T');
    this.b = gl.createBuffer();
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.b);
    const sizes = [2, 4, 4, 4];
    const offsets = [0, 8, 24, 40];
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, sizes[i], gl.FLOAT, false, 56, offsets[i]);
    }
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }

  begin(T) {
    this.n = 0;
    this.T = T;
    this.open = null;
  }

  view(cam, aspect) {
    this.shut();
    this.cam = cam;
    this.aspect = aspect;
    const h = { first: this.n, count: 0, aspect };
    h.draw = () => this.draw(h);
    this.open = h;
    return h;
  }

  shut() {
    if (this.open) this.open.count = this.n - this.open.first;
    this.open = null;
  }

  v(p, e, c, k) {
    let i = this.n * 14;
    if (i + 14 > this.data.length) {
      const data = new Float32Array(this.data.length * 2);
      data.set(this.data);
      this.data = data;
    }
    this.data[i++] = p[0];
    this.data[i++] = p[1];
    for (let j = 0; j < 4; j++) this.data[i++] = e[j];
    for (let j = 0; j < 4; j++) this.data[i++] = c[j];
    for (let j = 0; j < 4; j++) this.data[i++] = k[j];
    this.n++;
  }

  end() {
    this.shut();
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.b);
    gl.bufferData(gl.ARRAY_BUFFER, this.data, gl.STREAM_DRAW, 0, this.n * 14);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }

  draw(h) {
    if (h.count === 0) return;
    const gl = this.gl;
    gl.useProgram(this.p);
    gl.uniform1f(this.uA, h.aspect);
    gl.uniform1f(this.uT, this.T);
    gl.bindVertexArray(this.vao);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    gl.drawArrays(gl.TRIANGLES, h.first, h.count);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }

  pane(P, place, col, alpha, { flat = false, image = 0, solid = 1, cut = 3 } = {}) {
    const [a, b, c, d] = P.q;
    const nu = flat ? 1 : Math.max(1, Math.ceil(P.len * cut * 2.4));
    const nv = flat ? 1 : (cut > 2 ? 2 : 1);
    const points = [];

    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      for (let j = 0; j <= nv; j++) {
        const v = j / nv;
        const x = (a[0] * (1 - v) + b[0] * v) * (1 - u) +
          (d[0] * (1 - v) + c[0] * v) * u;
        const y = (a[1] * (1 - v) + b[1] * v) * (1 - u) +
          (d[1] * (1 - v) + c[1] * v) * u;
        const world = place(x, y);
        let screen;
        if (flat) {
          screen = [world[0], world[1]];
        } else {
          if (!projectFast(this.cam, world[0], world[1], world[2], shared, image)) {
            points.push(null);
            continue;
          }
          screen = [shared[0], shared[1]];
        }
        const colour = typeof col === 'function' ? [...col(x, y), alpha] : [col[0], col[1], col[2], alpha];
        const e = [
          Math.abs(edgeDistance(a, d, x, y)),
          Math.abs(edgeDistance(b, c, x, y)),
          Math.abs(edgeDistance(a, b, x, y)),
          Math.abs(edgeDistance(d, c, x, y)),
        ];
        points.push({ p: screen, e, c: colour });
      }
    }

    const k = [0, Math.atan2(d[1] - a[1], d[0] - a[0]) - 0.7, solid, P.n];
    const big = !flat && cut > 2 ? 0.12 : 0.5;
    const far = (p, q) => Math.abs(p[0] - q[0]) > big || Math.abs(p[1] - q[1]) > big;
    const point = (i, j) => points[i * (nv + 1) + j];
    const append = (v) => this.v(v.p, v.e, v.c, k);

    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) {
        const A = point(i, j);
        const B = point(i, j + 1);
        const D = point(i + 1, j);
        const E = point(i + 1, j + 1);
        if (!A || !B || !D || !E || far(A.p, E.p) || far(B.p, D.p) || far(A.p, B.p)) continue;
        append(A);
        append(B);
        append(D);
        append(B);
        append(E);
        append(D);
      }
    }
  }

  window(x, y, w, h, col, { fill = 1, light = 1, style = 1, seed = 1, warm = 0, place = null } = {}) {
    if (light < 0.004) return;
    const H = h / w;
    const m = 0.5;
    const k = [1, style, seed, warm];
    const c = [...col, light];
    const corner = (u, v) => {
      const sx = x + u * w;
      const sy = y + v * w;
      let p;
      if (place) {
        const world = place(sx, sy);
        p = projectFast(this.cam, world[0], world[1], world[2], shared) ?
          [shared[0], shared[1]] : [9, 9];
      } else {
        p = [sx, sy];
      }
      this.v(p, [u, v, H, fill], c, k);
    };
    const n = place ? 8 : 1;
    for (let i = 0; i < n; i++) {
      const lo = -m + (H + 2 * m) * i / n;
      const hi = -m + (H + 2 * m) * (i + 1) / n;
      corner(-1 - m, lo);
      corner(1 + m, lo);
      corner(-1 - m, hi);
      corner(1 + m, lo);
      corner(1 + m, hi);
      corner(-1 - m, hi);
    }
  }
}