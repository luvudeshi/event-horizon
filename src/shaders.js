import { FIGURES } from './figures.js';

// Bake expensive noise once; the ray pass then needs only lookups.
// Each frame: SCENE, glowing lines, DOWN/UP, STREAK, FINAL.
export const VS = `#version 300 es
in vec2 p;
void main() {
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp samplerCube;
out vec4 o;
#define S smoothstep
`;

const NOISE = `
float h3(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
vec3 h33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
float n3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  // Keep corner hashing inside the interpolation tree.
  return mix(mix(mix(h3(i), h3(i + vec3(1.0, 0.0, 0.0)), f.x),
      mix(h3(i + vec3(0.0, 1.0, 0.0)), h3(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(h3(i + vec3(0.0, 0.0, 1.0)), h3(i + vec3(1.0, 0.0, 1.0)), f.x),
      mix(h3(i + vec3(0.0, 1.0, 1.0)), h3(i + 1.0), f.x), f.y), f.z);
}`;

const FBM = `
float fbm(vec3 p, int n) {
  float a = 0.5;
  float s = 0.0;
  float t = 0.0;
  for (int i = 0; i < n; i++) {
    s += a * n3(p);
    t += a;
    a *= 0.53;
    p = p.zxy * 2.03 + vec3(17.1, 3.7, 9.2);
  }
  return s / t;
}
float ridge(vec3 p, int n) {
  float a = 0.5;
  float s = 0.0;
  float t = 0.0;
  for (int i = 0; i < n; i++) {
    float r = 1.0 - abs(2.0 * n3(p) - 1.0);
    s += a * r * r;
    t += a;
    a *= 0.5;
    p = p.zxy * 2.07 + vec3(5.3, 11.9, 2.1);
  }
  return s / t;
}`;

export const BAKE_SKY = `${HEAD}
uniform vec2 P;
uniform vec3 X, Y, Z;
${NOISE}
${FBM}
void main() {
  vec2 u = gl_FragCoord.xy * P * 2.0 - 1.0;
  vec3 d = normalize(Z + X * u.x + Y * u.y);
  vec3 w = vec3(fbm(d * 2.1 + 3.0, 5), fbm(d * 2.1 + 31.0, 5), fbm(d * 2.1 + 67.0, 5)) - 0.5;
  vec3 G = normalize(vec3(0.42, 0.86, -0.3));
  float lat = dot(d, G) + w.x * 0.22;
  float core = pow(max(0.0, dot(d, normalize(cross(G, vec3(0.2, 0.3, 1.0))))), 3.0);
  float band = exp(-lat * lat * 22.0);
  float body = fbm(d * 5.0 + w * 3.0, 7);
  float lane = ridge(d * 3.4 + w * 2.6 + 9.0, 7);
  float dust = S(0.42, 0.78, lane) * exp(-lat * lat * 60.0);
  float glow = band * (0.25 + 1.5 * S(0.25, 0.8, body)) * (1.0 + 0.9 * core);
  glow *= 1.0 - 0.93 * dust;
  float A = S(0.42, 0.86, fbm(d * 1.7 + w * 2.2 + 21.0, 6))
    * (0.35 + 0.95 * ridge(d * 4.2 + w * 3.0, 6));
  A *= 1.0 - 0.6 * dust;
  float B = S(0.45, 0.85, fbm(d * 1.4 + w * 2.8 + 55.0, 6))
    * (0.3 + ridge(d * 3.1 + w * 4.0 + 7.0, 6));
  o = vec4(glow, A * A * 1.6, B * B * 1.6, band * (1.0 - dust) * (0.4 + body));
}`;

export const BAKE_DISC = `${HEAD}
uniform vec2 P;
${NOISE}
${FBM}
vec3 cyl(float t, float r, float fa, float fr) {
  return vec3(cos(t) * fa, sin(t) * fa, r * fr);
}
void main() {
  vec2 u = gl_FragCoord.xy * P;
  float t = u.x * 6.2831853;
  float r = u.y * 6.5;
  float w = fbm(cyl(t, r, 1.6, 0.9), 4) - 0.5;
  float q = t + w * 0.55;
  float s = 0.0;
  float a = 0.5;
  float z = 0.0;
  float fa = 2.2;
  float fr = 4.2;
  for (int i = 0; i < 6; i++) {
    float n = n3(cyl(q, r + w * 0.5, fa, fr) + float(i) * 13.7);
    s += a * mix(n, 1.0 - abs(2.0 * n - 1.0), 0.45);
    z += a;
    a *= 0.62;
    fa *= 1.75;
    fr *= 1.95;
  }
  float cloud = fbm(cyl(q, r, 2.1, 1.1) + 40.0, 5);
  float knot = fbm(cyl(t, r, 5.0, 2.2) + 80.0, 3);
  float ed = ridge(cyl(q, r, 16.0, 5.0) + vec3(0.0, 0.0, w * 4.0), 5);
  o = vec4(S(0.22, 0.84, s / z), S(0.25, 0.75, cloud), S(0.62, 0.8, knot), ed);
}`;

// Follow the spec's statement shapes: light circling near the hole magnifies float rounding.
const SETUP = `
// S is a camera vector here, not HEAD's smoothstep alias.
#undef S
#define NMAX 12
uniform vec2 R, Off, Far;
uniform float T, Foc, Heat, Jet, Hush, Wave, Nova, Pal, Eyes, Quiet, Near, Lit, Vault, Drain;
uniform vec3 E, F, U, S;
uniform int NO;
uniform vec4 OP[NMAX], OC[NMAX], OA[NMAX];
uniform vec3 OQ[NMAX];
uniform vec4 PL;
uniform sampler2D Gas;
uniform samplerCube Sky;
const float IN = 2.3;
const float OUT = 8.8;
const float TAU = 6.2831853;
const vec3 GOLD = vec3(1.0, 0.62, 0.16);
const vec3 RUBY = vec3(1.0, 0.012, 0.035);
const vec3 COBALT = vec3(0.03, 0.12, 1.0);
const vec3 EMERALD = vec3(0.0, 0.72, 0.26);
const vec3 VIOLET = vec3(0.34, 0.03, 0.9);
vec2 aN;
float gEdge = 0.0;
${NOISE}
vec3 v3(float x) { return vec3(x); }
float sat(float x) { return clamp(x, 0.0, 1.0); }
float erf(float x) { return tanh(1.2028 * x); }
vec3 pal3(vec3 a, vec3 b, vec3 c) {
  return Pal < 1.0 ? mix(a, b, Pal) : mix(b, c, Pal - 1.0);
}
vec3 glow(float t) {
  vec3 c = mix(vec3(0.55, 0.035, 0.004), vec3(1.0, 0.17, 0.02), smoothstep(0.0, 0.38, t));
  c = mix(c, vec3(1.0, 0.44, 0.1), smoothstep(0.34, 0.66, t));
  c = mix(c, vec3(1.0, 0.74, 0.38), smoothstep(0.62, 0.98, t));
  c = mix(c, vec3(1.0, 0.93, 0.82), smoothstep(0.95, 1.4, t));
  return mix(c, vec3(0.6, 0.79, 1.0), smoothstep(1.35, 1.95, t));
}
float arch(float x, float y, float w, float h, float t) {
  float rad = (w * w + t * t) / (2.0 * w);
  float s = h - t;
  x = abs(x);
  vec2 q = vec2(x + rad - w, y - s);
  float D;
  if (y < s) {
    D = w - x;
    aN = vec2(1.0, 0.0);
  } else {
    float l = length(q);
    D = rad - l;
    aN = q / l;
  }
  if (y < D) {
    D = y;
    aN = vec2(0.0, 1.0);
  }
  return D;
}
float disk(vec2 p, float r) {
  float l = length(p);
  aN = p / max(l, 1e-4);
  return r - l;
}
float clear(float d, float h, float px) {
  return 1.0 - (sat((d + h) / px + 0.5) - sat((d - h) / px + 0.5));
}
vec3 drain(vec3 c) {
  if (Drain <= 0.0) return c;
  float l = dot(c, vec3(0.42, 0.42, 0.16));
  vec3 g = mix(vec3(0.3, 0.5, 1.2), vec3(1.75, 1.0, 0.4), smoothstep(0.012, 0.22, l)) * l;
  return mix(c, g, Drain * (0.62 + 0.38 * gEdge));
}
`;

const DISC = `
vec4 gas(float a, float an, float lod) {
  vec4 n = vec4(0.0);
  float wsum = 0.0;
  float om = 3.6 / (a * sqrt(a));
  float v = (a - IN) / (OUT - IN);
  // Cross-fade generations so the orbital winding stays bounded.
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    float ph = T / 9.0 + fk * 0.5;
    float f = fract(ph);
    float id = mod(floor(ph), 64.0) * 0.3819 + fk * 0.271;
    float w = 1.0 - abs(2.0 * f - 1.0);
    float x = (an - (f * 9.0 + 2.2) * om) / TAU + id;
    vec4 s = textureLod(Gas, vec2(x, v * 0.92 + 0.04), lod);
    s.a = mix(s.a, textureLod(Gas, vec2(x * 4.0, v * 2.7 + id), lod + 1.6).a, 0.5);
    n += s * w;
    wsum += w * w;
  }
  return (n - 0.45) / sqrt(wsum) + 0.45;
}
vec4 disc(vec3 x, vec3 d, vec2 f) {
  float a = length(x);
  float an = atan(x.z, x.x);
  float fm = max(f.x, f.y);
  float lod = clamp(log2(sqrt(f.x * f.y) / 0.0127) + 0.4, 0.0, 8.0);
  float hq = Quiet * (1.0 - 0.5 * Jet * smoothstep(3.6, 3.0, a));
  vec4 n = gas(a, an, lod);
  float fil = smoothstep(0.1, 0.95, n.r * 0.7 + n.a * 0.36);
  float cloud = smoothstep(0.05, 0.8, n.g);
  vec3 gem = v3(1.0 - 0.65 * hq * Jet * sat(2.0 - Pal));
  vec3 cRim = pal3(vec3(1.0, 0.66, 0.22), vec3(1.0, 0.7, 0.34), vec3(1.0, 0.3, 0.055));
  vec3 cFoot = pal3(vec3(1.0, 0.36, 0.03), vec3(1.0, 0.34, 0.1), vec3(1.0, 0.13, 0.015));
  vec3 cPet = pal3(mix(RUBY, vec3(1.0, 0.13, 0.012), 0.55 * hq), vec3(0.62, 0.03, 0.86), RUBY);
  vec3 cField = pal3(COBALT, vec3(0.0, 0.5, 0.3), vec3(0.42, 0.008, 0.02));
  vec3 cTall = pal3(COBALT, vec3(0.2, 0.045, 0.9), vec3(0.5, 0.01, 0.03));
  vec3 cGem = pal3(EMERALD, vec3(0.0, 0.85, 0.36), vec3(1.0, 0.1, 0.02));
  vec3 cGem2 = pal3(RUBY, vec3(0.0, 0.6, 0.42), RUBY);
  int k;
  float N, omWheel, r0, h;
  if (a < 3.02) {
    k = 0; N = 56.0; omWheel = 0.40; r0 = 2.42; h = 0.58;
  } else if (a < 5.12) {
    k = 1; N = 24.0; omWheel = 0.2; r0 = 3.06; h = 2.02;
  } else if (a < 6.0) {
    k = 2; N = 48.0; omWheel = 0.2; r0 = 5.56; h = 0.4;
  } else if (a < 7.74) {
    k = 3; N = 48.0; omWheel = 0.085; r0 = 6.04; h = 1.66;
  } else {
    k = 4; N = 96.0; omWheel = 0.085; r0 = 7.78; h = 0.9;
  }
  float q = (an - T * omWheel) / TAU * N;
  float id = floor(q);
  float u = q - id - 0.5;
  float w = TAU * a / N;
  float X = u * w;
  float y = a - r0;
  float sub = 1.0;
  float v = clamp(y / h, 0.0, 1.0);
  id = mod(id, N);
  float hs = h3(vec3(id, float(k) * 7.0 + 3.0, 1.7));
  float eye = 0.0;
  float s2 = step(0.0, X);
  float hush = 1.0;
  float D = 0.0;
  float px = 0.0;
  vec3 g = vec3(0.0);
  vec3 mean = vec3(0.0);
#define PX(n) max(length((n) * f), 1e-4)
#define FILL(d, p) smoothstep(-0.5, 1.0, (d) / (p))
  if (k == 0) {
    hush = 0.8;
    D = arch(X, y, w * 0.5 - 0.022, h, 0.3);
    px = PX(aN);
    mean = cRim;
    g = mix(cRim * vec3(1.0, 1.15, 1.7), cRim, 0.4 + 0.6 * v);
  } else if (k == 1) {
    float W = w * 0.5 - 0.045;
    hush = mix(0.62, 0.32, smoothstep(0.0, 0.9, v));
    D = arch(X, y, W, h, 1.0);
    px = PX(aN);
    mean = mix(cFoot, cPet, smoothstep(0.0, 0.3, v));
    float oc = disk(vec2(X, y - 1.4), 0.24);
    float po = PX(aN);
    float la = arch(abs(X) - W * 0.47, y + 0.02, W * 0.47 - 0.02, 1.3, 0.5);
    float pl = PX(aN);
    float row = y * 2.6 + hs * 0.5 + s2 * 0.37;
    float bar = abs(fract(row) - 0.5) / 2.6;
    hs = h3(vec3(id * 2.0 + s2, 5.0, floor(row)));
    if (oc > 0.0) {
      g = mix(GOLD, cPet, 0.25);
      sub = FILL(oc - 0.014, po) * clear(oc - 0.14, 0.01, po);
      g = mix(cRim * vec3(1.0, 1.2, 1.9), g, step(oc, 0.14));
      hs = 0.6;
    } else if (la > 0.0) {
      g = mix(cFoot, cPet, smoothstep(0.02, 0.34, v + 0.1 * hs));
      g = mix(g, cPet * vec3(0.7, 1.0, 1.0), smoothstep(0.4, 0.62, v));
      sub = FILL(la - 0.012, pl) * clear(bar, 0.012, f.y);
    } else {
      g = cField;
      sub = FILL(min(-la, -oc) - 0.012, max(pl, po));
      hs *= 0.7;
    }
  } else if (k == 2) {
    hush = 0.27;
    mean = cField;
    D = disk(vec2(X, y), 0.345);
    px = PX(aN);
    float rr = 0.345 - D;
    if (D < 0.0) {
      float X2 = (abs(u) - 0.5) * w;
      D = disk(vec2(X2, abs(y) - 0.24), 0.085);
      px = PX(aN);
      g = GOLD;
      hs = 0.3;
    } else {
      float m3 = mod(id, 3.0);
      float m6 = mod(id, 6.0);
      g = m3 < 0.5 ? mix(cGem2, cField, hq * step(0.5, m6)) : cField;
      sub = clear(rr - 0.17, 0.015, px);
      if (rr < 0.17) {
        g = m3 < 0.5 ? mix(GOLD, cGem2, 0.6 * hq)
          : mix(mix(cGem * gem, VIOLET * 0.8, 0.5 * hq), cField, 0.7 * hq);
      }
      if (Eyes > 0.0) {
        vec2 to = normalize(E.xz - x.xz);
        vec2 lo = vec2(dot(to, vec2(-sin(an), cos(an))), dot(to, vec2(cos(an), sin(an)))) * 0.11;
        float o = sat(Eyes * 2.4 - h3(vec3(id, 9.0, 4.0)) * 1.4);
        float b = sat(abs(sin(T * 0.37 + id * 2.1)) * 40.0 - 39.0);
        float lid = 0.36 * o * (1.0 - b * b);
        float e = length(vec2(X, y) - lo * o);
        float s = 0.012 + px;
        eye = smoothstep(-s, s, lid - abs(y) - X * X * 1.1 * o) * o;
        float ir = smoothstep(0.2 + s, 0.2 - s, e);
        float pu = smoothstep(0.1 + s, 0.1 - s, e);
        float rim = smoothstep(0.05, 0.0, abs(e - 0.205));
        vec3 white = vec3(0.95, 0.62, 0.34) * (1.0 - 0.62 * Quiet) * (1.0 - 0.6 * smoothstep(0.2, 0.36, abs(X)));
        vec3 iris = mix(vec3(1.0, 0.02, 0.02), vec3(1.0, 0.5, 0.06), smoothstep(0.2, 0.11, e));
        vec3 ball = mix(white, iris, ir) * (1.0 - 0.8 * rim);
        ball = mix(ball, vec3(0.0), pu);
        g = mix(g, ball, eye);
        sub = mix(sub * (1.0 - 0.75 * o), 1.0, eye);
        D = mix(D, max(D, 0.1), eye);
      }
    }
  } else if (k == 3) {
    hush = 0.42;
    mean = cTall;
    float row = y * 2.2 + hs;
    float bar = abs(fract(row) - 0.5) / 2.2;
    vec2 jp = vec2(X, (y - 0.86) * 0.8);
    float jw = disk(jp, 0.2);
    float pj = PX(aN);
    float m4 = mod(id, 4.0);
    D = arch(X, y, w * 0.5 - 0.032, h, 0.62);
    px = PX(aN);
    hs = h3(vec3(id, 7.0, floor(row) + s2 * 9.0));
    g = mix(cTall, mix(cTall, VIOLET, 0.6), step(0.86, hs));
    if (jw > 0.0 && (m4 < 0.5 || hq < 0.999)) {
      float keep = m4 < 0.5 ? 1.0 : 1.0 - hq;
      hush = 0.27;
      g = mix(cTall, (m4 < 0.5 ? cGem : cGem2) * gem, keep);
      sub = mix(1.0, FILL(jw - 0.01, pj), keep);
      hs = mix(hs, 0.75, keep);
    } else {
      sub = clear(bar, 0.012, f.y)
        * (abs(y - 0.86) > 0.55 ? clear(X, 0.01, f.x) : 1.0)
        * mix(1.0, FILL(-jw - 0.006, pj), m4 < 0.5 ? 1.0 : 1.0 - hq);
    }
  } else {
    hush = 0.32;
    mean = cTall;
    D = arch(X, y, w * 0.5 - 0.024, h, 0.36);
    px = PX(aN);
    g = mix(cTall * vec3(0.8, 0.6, 0.8), mix(cTall, VIOLET, 0.7) * 0.7, step(0.5, hs) * 0.5);
  }
  float rag = smoothstep(8.78, 7.6, a);
  float far = max(smoothstep(0.4, 1.1, max(f.x / w, f.y / h)), 0.75 * smoothstep(0.75, 0.1, rag));
  g = mix(g, mean, far);
  hs = mix(hs, 0.55, far * (1.0 - eye));
  float pane = mix(FILL(D, px) * sub, 0.62, far);
  float g1 = sqrt(1.0 - 1.0 / a);
  float be = sqrt(0.42 / (a - 0.9));
  float mu = dot(vec3(-x.z, 0.0, x.x) / a, -d);
  float dop = sqrt(1.0 - be * be) / (1.0 - be * mu);
  float in1 = smoothstep(IN, IN + 0.2, a);
  float near = smoothstep(0.016, 0.004, fm);
  float wv = 0.0;
  if (Wave < 2.2) {
    float wr = IN + Wave * 4.6;
    float p = (a - wr) * 1.9;
    float r = (a - wr + 1.1) * 1.2;
    wv = (exp(-p * p) + 0.35 * exp(-r * r)) * exp(-Wave * 1.1);
  }
  if (Nova > 0.0) {
    float m = (a - Nova * 30.0) * 0.8;
    wv += 1.6 * exp(-m * m);
  }
  float rnd = mix(0.2 + 1.7 * pow(fract(hs * 3.7), 1.6), 0.5 + 0.35 * fract(hs * 3.7), 0.8 * hq);
  float streak = 0.75 + 0.5 * n3(vec3(X * 16.0 + id, y * 5.0, id));
  float fire = mix((0.13 + 1.8 * fil * fil + 0.9 * n.b) * (0.14 + 1.5 * cloud * cloud), 0.42 * (0.5 + 0.7 * cloud), 0.65 * hq);
  float back = (0.42 + 0.75 * Heat + 0.35 * Jet) * pow(3.1 / a, 1.15) * fire * pow(dop, 1.9) * g1;
  back = back * rnd * streak + wv * (0.7 + fil) * 0.9 + 0.035;
  float bright = k == 0 ? 0.9 : 0.8;
  back *= Lit * pal3(vec3(1.0), vec3(0.86), vec3(bright)).r;
  float lum = back * 2.6;
  lum = lum / (1.0 + lum * 0.2);
  vec3 thick = pow(g + 0.004, v3(1.0 + 0.55 * (1.0 - sat(back * 1.6))));
  vec3 c = thick * lum * (1.0 + 0.35 * smoothstep(0.0, 0.3, D))
    + mix(g, vec3(1.0, 0.9, 0.7), 0.5) * lum * lum * 0.03;
  c = mix(c, (g * 0.75 + 0.02) * (0.5 + 1.2 * Lit) * (1.0 + wv), eye);
  c *= mix(1.0, hush, hq * (1.0 - 0.75 * eye));
  if (k > 1) c = mix(c, vec3(dot(c, vec3(0.3, 0.5, 0.2))) * vec3(0.8, 0.85, 1.3), 0.3 * hq * (1.0 - eye));
  vec3 lead = vec3(0.0);
  if (near > 0.0) {
    float ry = y * 7.0 + n3(vec3(X * 9.0, y * 3.0, id)) * 2.5;
    float ream = n3(vec3(X * 55.0 + ry, ry, hs * 30.0));
    vec2 bc = vec2(X, y) * 17.0 + hs * 40.0;
    vec2 bi = floor(bc);
    vec3 br = h33(vec3(bi, 3.0));
    float bd = length((fract(bc) - 0.3 - 0.4 * br.xy) * vec2(1.0, 0.6));
    float bub = br.z > 0.72 ? smoothstep(0.13, 0.1, bd) * (0.35 + smoothstep(0.05, 0.11, bd)) : 0.0;
    c *= 1.0 + near * ((ream - 0.5) * 0.55 + bub * 0.55 - 0.45 * smoothstep(0.05, 0.0, D));
    float t = sat(-D / 0.03);
    lead = vec3(1.0, 0.72, 0.42) * near * (0.05 + 0.16 * back)
      * pow(sat(1.0 - abs(t - 0.55) * 2.2), 3.0) * (0.6 + 0.8 * n3(vec3(x.xz * 38.0, 1.0)));
  }
  float edge = smoothstep(0.026 + px, 0.0, abs(D + 0.03)) * (1.0 - far);
  lead += vec3(1.0, 0.7, 0.36) * edge * (0.035 + 0.22 * back) * pow(dop, 1.2)
    * (1.0 - 0.75 * near) * mix(1.0, 0.55, hq) + mean * back * 0.06 * hq;
  c = mix(lead, c, pane) * in1;
  float m = (a - IN - 0.05) * 16.0;
  float hoop = exp(-m * m) * smoothstep(0.0, 0.012 + f.y * 1.5, a - IN);
  if (near > 0.0) {
    vec2 bp = vec2((fract((an - T * 0.4) / TAU * 168.0) - 0.5) * TAU / 168.0 * a, a - IN - 0.062);
    float bl = length(bp) / 0.04;
    hoop *= mix(1.0, 0.16 + 1.1 * smoothstep(1.0, 0.75, bl)
      * (0.35 + 0.65 * sat(1.0 - length(bp / 0.04 - vec2(-0.3, 0.35)))), near);
  }
  c += mix(vec3(1.0, 0.72, 0.4), cRim, 0.35) * hoop * 1.1 * pow(dop, 1.5)
    * (0.35 + 0.65 * Lit) * (0.6 + 0.6 * fil);
  c *= mix(0.1, 1.0, rag * rag);
  float al = mix(0.93, mix(0.6 + 0.3 * sat(back), 0.92, hq), pane)
    * in1 * mix(0.2, 1.0, rag) * smoothstep(OUT, OUT - 0.08, a);
#undef PX
#undef FILL
  return vec4(drain(c * smoothstep(OUT, OUT - 0.05, a)), al);
}
`;

const SKY = `
float rib(float x, float fp, float w) {
  return smoothstep(w + fp, w * 0.2, abs(x)) * min(1.0, 2.0 * w / (fp + w));
}
vec3 vault(vec3 d, float fp, vec4 n) {
  float N = 14.0;
  float la = asin(clamp(d.y, -1.0, 1.0));
  float lo = atan(d.z, d.x) + 0.2;
  float al = abs(la);
  float cl = max(cos(la), 0.02);
  float u = fract(lo / TAU * N) - 0.5;
  float id = floor(lo / TAU * N);
  float bay = TAU / N;
  float c = 0.0;
  float sp = 0.2;
  float up = max(la - sp, 0.0);
  float gone = smoothstep(1.5, 1.2, al);
  float deep = smoothstep(-1.15, -0.1, la);
  float pier = (0.5 - abs(u)) * bay * cl;
  c += (rib(pier, fp, 0.0022) + 0.6 * rib(pier - 0.018, fp, 0.0014))
    * smoothstep(sp + 0.1, sp - 0.02, la) * 1.1 * deep;
  for (int i = 0; i < 2; i++) {
    float k = i == 0 ? 0.92 : 1.9;
    float s = k * (1.0 - exp(-up * 1.9)) + up * up * 0.25 * k;
    float ds = k * 1.9 * exp(-up * 1.9) + 0.5 * up * k;
    float a1 = fract(lo / TAU * N - s) - 0.5;
    float a2 = fract(lo / TAU * N + s) - 0.5;
    a1 = (0.5 - abs(a1)) * bay * cl;
    a2 = (0.5 - abs(a2)) * bay * cl;
    float sl = 1.0 / sqrt(1.0 + ds * ds * bay * bay * cl * cl);
    c += (rib(a1 * sl, fp, 0.0026) + rib(a2 * sl, fp, 0.0026))
      * (i == 0 ? 1.0 : 0.55) * step(sp, la) * gone;
  }
  c += rib(la - 0.62, fp, 0.0015) * 0.5;
  c += rib(la - 0.98, fp, 0.0015) * 0.5;
  c += rib(la - 1.27, fp, 0.0015) * 0.5;
  float X = abs(u) * bay * cl;
  float W = bay * 0.5 * cl - 0.045;
  float D = arch(X, la + 2.0, W, 2.44, 0.34);
  float win = smoothstep(0.0, 0.012 + fp, D) * smoothstep(-1.1, -0.1, la);
  float fr = (rib(D, fp, 0.0022) + 0.6 * rib(D - 0.014, fp, 0.0012)) * deep;
  float m = arch(X - W * 0.5, la + 2.0, W * 0.5, 2.18, 0.2);
  float oc = length(vec2(X, la - 0.23)) - 0.075;
  fr += 0.7 * rib(m, fp, 0.0013) * step(la, 0.2) * win
    + 0.7 * rib(oc, fp, 0.0013) * win;
  float candle = h3(vec3(mod(id, N), 3.0, 8.0));
  float p = pal3(vec3(0.86), vec3(0.5), vec3(0.1)).r;
  float on = smoothstep(-0.12, 0.12, p - h3(vec3(mod(id, N), 5.0, 2.0)));
  vec3 ga = candle < 0.62 ? vec3(0.02, 0.1, 0.95)
    : candle < 0.8 ? vec3(0.34, 0.02, 0.75) : vec3(0.75, 0.4, 0.1);
  vec3 gb = candle < 0.6 ? vec3(0.3, 0.03, 0.8) : vec3(0.0, 0.42, 0.3);
  vec3 gc = vec3(0.6, 0.01, 0.03);
  vec3 g = pal3(ga, gb, gc);
  vec2 qr = vec2(la * 1.1 + X, la * 1.1 - X) / 0.075;
  vec2 qf = 0.5 - abs(fract(qr) - 0.5);
  float lat = clear(qf.x, 0.022, fp / 0.05) * clear(qf.y, 0.022, fp / 0.05);
  float qh = h3(vec3(floor(qr), id));
  float haze = (0.1 + 1.8 * n.g * n.g + 1.2 * n.b * n.b + 0.5 * n.r)
    * (0.35 + 0.65 * smoothstep(-0.45, 0.4, la));
  return pal3(vec3(1.0, 0.74, 0.42), vec3(0.86, 0.78, 0.6), vec3(1.0, 0.5, 0.3))
    * (c + fr) * (0.012 + 0.05 * n.r + 0.06 * n.g) * 1.15
    + g * win * haze * (0.03 + 0.1 * on * (0.55 + 0.9 * qh) * lat);
}
float starLayer(vec3 d, float N, float keep, float fp, out float tint) {
  vec3 a = abs(d);
  float m = max(a.x, max(a.y, a.z));
  vec2 uv;
  float f;
  if (m == a.x) {
    uv = d.yz / d.x;
    f = d.x > 0.0 ? 0.0 : 1.0;
  } else if (m == a.y) {
    uv = d.xz / d.y;
    f = d.y > 0.0 ? 2.0 : 3.0;
  } else {
    uv = d.xy / d.z;
    f = d.z > 0.0 ? 4.0 : 5.0;
  }
  vec2 g = uv * N * 0.5;
  vec2 id = floor(g);
  vec3 r = h33(vec3(id, f + N));
  tint = fract(r.z * 37.7);
  if (r.z > keep) return 0.0;
  float px = fp * N * 0.5;
  float w = max(0.012, px * 0.58);
  float q = length(fract(g) - 0.25 - r.xy * 0.5) * m;
  float b = 1.0 - r.z / keep;
  return exp(-q * q / (w * w)) * min(3.0, (0.0015 * 0.0015) / (fp * fp + 2e-7))
    * (0.06 + b * b * b * b * b * 2.6) * smoothstep(0.5, 0.16, w);
}
vec3 sky(vec3 d, float fp) {
  vec4 n = textureLod(Sky, d, log2(max(fp * 330.0, 1.0)));
  vec3 c = vault(d, fp, n) * Vault;
  float t;
  float s = starLayer(d, 34.0, 0.22, fp, t);
  c += mix(vec3(1.0, 0.72, 0.42), vec3(0.6, 0.74, 1.0), step(0.45, t)) * s * 4.0;
  s = starLayer(d, 110.0, 0.08 + 0.2 * n.a, fp, t);
  c += mix(vec3(1.0, 0.8, 0.6), vec3(0.55, 0.7, 1.0), t) * s * 1.6;
  return c;
}
`;

const LAMP = `
const vec3 HOOP = vec3(0.79, 0.27, 0.55);
vec3 lampBody(vec3 n, vec3 d, float px) {
  vec3 ax = normalize(vec3(0.12, 1.0, 0.06));
  vec3 t1 = normalize(cross(ax, vec3(0.0, 0.0, 1.0)));
  vec3 t2 = cross(ax, t1);
  float sl = dot(n, ax);
  float la = asin(clamp(sl, -1.0, 1.0));
  float cl = max(cos(la), 0.05);
  float lo = atan(dot(n, t2), dot(n, t1)) + T * 0.07;
  float nv = sat(-dot(n, d));
  float M = 14.0;
  float q = lo / TAU * M;
  float id = floor(q);
  float w = TAU / M * cl;
  float X = (q - id - 0.5) * w;
  float al = abs(la);
  float be = disk(vec2(X, la), 0.13);
  px /= max(nv, 0.25);
  float D = max(arch(X, al - 0.2, w * 0.5 - 0.028, 1.12, 0.6), be);
  float pane = smoothstep(-px, px, D)
    * mix(clear(abs(al - 0.72), 0.012, px) * clear(X, 0.01, px), 1.0, step(0.0, be));
  float hs = h3(vec3(mod(id, M), step(0.0, la), 6.0));
  vec3 g;
  if (be > 0.0) {
    g = pal3(mod(id, 2.0) < 0.5 ? RUBY : COBALT,
      mod(id, 2.0) < 0.5 ? EMERALD : VIOLET, RUBY);
  } else if (al > 0.72) {
    g = pal3(COBALT, vec3(0.24, 0.05, 0.85), vec3(0.6, 0.01, 0.02));
  } else {
    g = pal3(vec3(1.0, 0.44, 0.08), vec3(1.0, 0.42, 0.14), vec3(1.0, 0.14, 0.03));
  }
  float flame = pow(nv, 4.0) * (0.85 + 0.15 * sin(T * 3.1));
  vec3 c = g * (0.05 + 0.12 * hs + flame) * pane
    + vec3(1.0, 0.7, 0.3) * flame * flame * 0.5 * pane;
  float gilt = smoothstep(0.03 + px, 0.03, abs(al - 0.17)) + (1.0 - pane) * 0.22;
  float shine = pow(sat(dot(reflect(d, n), normalize(vec3(0.2, 0.9, 0.1)))), 6.0);
  return (c + vec3(1.0, 0.6, 0.22) * gilt * (0.05 + 0.22 * pow(nv, 0.5) + 0.5 * shine))
    * (0.25 + 0.75 * Lit);
}
vec4 lampRing(vec3 h, float px, vec3 light) {
  float a = length(h);
  vec3 ax = normalize(HOOP);
  vec3 t1 = normalize(cross(ax, vec3(0.0, 0.0, 1.0)));
  vec3 t2 = cross(ax, t1);
  float o = atan(dot(h, t2), dot(h, t1)) - T * 0.05;
  float w1 = 0.09 - abs(a - 1.42);
  float w2 = 0.13 - abs(a - 2.02);
  float D = max(w1, w2);
  float M, e;
  if (w1 > w2) {
    M = 24.0;
    e = a - 1.42;
  } else {
    M = 36.0;
    e = a - 2.02;
  }
  float q = o / TAU * M;
  float X = (fract(q) - 0.5) * TAU / M * a;
  float al = smoothstep(-px, px, D);
  float st = length(vec2(X, e));
  float gem = smoothstep(0.055 + px, 0.055 - px, st);
  float cu = clear(st - 0.062, 0.008, px) * clear(D - 0.022, 0.006, px);
  vec3 g = mod(floor(q), 3.0) < 0.5 ? pal3(RUBY, EMERALD, RUBY)
    : pal3(COBALT, VIOLET, vec3(1.0, 0.3, 0.04));
  vec3 metal = vec3(1.0, 0.55, 0.17)
    * (0.018 + 0.13 * exp(-(a - 1.0) * 2.0) + 0.5 * pow(0.5 + 0.5 * sin(o * 2.0 + 1.0), 7.0)
      + 0.16 * pow(0.5 + 0.5 * sin(o * 3.0 - 2.0), 14.0))
    * (0.45 + 0.9 * smoothstep(0.0, 0.05, D) * smoothstep(0.13, 0.03, D)) * light * 0.7 * cu;
  vec3 stone = g * (0.25 + 1.6 * smoothstep(0.06, 0.0, length(vec2(X, e) - vec2(0.012, 0.016))));
  return vec4(mix(metal, stone, gem) * (0.25 + 0.75 * Lit), al);
}
`;

export function scene(flags) {
  return `${HEAD}${flags.map(flag => `#define ${flag}\n`).join('')}${SETUP}${DISC}${SKY}${LAMP}${FIGURES}
${SHELL}${MARCH}`;
}

const slots = (make, separator = '\n') => Array.from({ length: 6 }, (_, j) => make(j)).join(separator);
const nestedSlots = (make, j = 0) => j === 6 ? ''
  : `if (na > ${j}) {\n${make(j)}\n${nestedSlots(make, j + 1)}\n}`;

const SHELL = `
#ifdef NOVA
vec4 shell(vec3 g, vec3 d, float s) {
  vec3 q = g * 7.0;
  vec3 i = floor(q);
  vec3 f = q - i;
  vec3 v1 = vec3(0.0);
  vec3 id = vec3(0.0);
  float b1 = 9.0;
  float b = 9.0;
  for (int z = -1; z <= 1; z++) {
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec3 o = vec3(float(x), float(y), float(z));
        vec3 v = o + h33(i + o) - f;
        float l = dot(v, v);
        if (l < b1) {
          b1 = l;
          v1 = v;
          id = i + o;
        }
      }
    }
  }
  for (int z = -1; z <= 1; z++) {
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec3 o = vec3(float(x), float(y), float(z));
        vec3 v = o + h33(i + o) - f;
        vec3 e = v - v1;
        float l = dot(e, e);
        if (l > 1e-4) b = min(b, dot(0.5 * (v + v1), e) / sqrt(l));
      }
    }
  }
  vec3 h = h33(id + 3.7);
  vec3 cl = h.x < 0.3 ? RUBY : h.x < 0.55 ? vec3(1.0, 0.45, 0.07)
    : h.x < 0.75 ? COBALT * 1.4 : h.x < 0.88 ? VIOLET : EMERALD;
  float gap = 0.02 + 0.27 * pow(Nova, 0.7);
  float fade = 1.0 - smoothstep(0.45, 0.95, Nova);
  float px = 0.02 + 0.004 * s;
  float ed = b - gap;
  float in1 = smoothstep(-px * 0.5, px * 0.5, ed) * sat((h.y + 0.5 - Nova * 1.5) * 5.0);
  float ca = abs(dot(g, d));
  float fl = pow(abs(sin(h.y * 6.3 + Nova * (9.0 + 22.0 * h.z))), 10.0);
  float hot = exp(-Nova * 11.0);
  vec3 body = cl * (0.07 + 1.1 * hot + 0.34 * h.z * h.z)
    + mix(cl, vec3(1.0, 0.8, 0.5), 0.1) * fl * 1.3
    + vec3(1.0, 0.62, 0.24) * smoothstep(0.03 + px, 0.0, ed) * (0.16 + 0.5 * hot);
  float leak = exp(-max(b, 0.0) * 9.0) * (1.0 - in1);
  vec3 li = vec3(1.0, 0.62, 0.26) * (leak * (0.012 + 0.7 * hot) + 0.05 * hot / (0.25 + ca));
  float far = sat((s - 1.2) * 0.35);
  return vec4((body * in1 + li) * fade * far, in1 * 0.5 * fade * far);
}
#endif
`;

const MARCH = `
vec2 foot(vec3 x, vec3 a, vec3 b, float w, float most) {
  vec3 r = normalize(x);
  vec3 t = vec3(-r.z, 0.0, r.x);
  return clamp(vec2(length(vec2(dot(a, t), dot(b, t))), length(vec2(dot(a, r), dot(b, r)))),
    w * 0.12, w * most);
}
float stepAt(float r) {
  if (r < 2.6) return mix(0.045, 0.21, sat((r - 1.0) / 1.6));
  return clamp(r * 0.11 - 0.07, 0.2, r < 13.0 ? 1.5 : 3.0);
}
#define PLANE(a) vec2(dot((a), X), dot((a), Y))
#define SPACE(a) (X * (a).x + Y * (a).y)
void main() {
  vec2 u = ((gl_FragCoord.xy - Off) * 2.0 - R) / R.y;
  vec3 v0 = normalize(F * Foc + S * u.x + U * u.y);
  vec3 Ln = normalize(cross(E, v0) + vec3(1e-7));
  float pxa = 2.0 / (R.y * Foc);
  float r = length(E);
  float r0 = r;
  vec3 X = E / r;
  vec3 Y = cross(Ln, X);
  vec2 p = vec2(r, 0.0);
  vec2 v = vec2(dot(v0, X), dot(v0, Y));
  vec2 hy = vec2(X.y, Y.y);
  float h2 = (r * v.y) * (r * v.y);
  ${slots((j) => `vec4 o${j} = vec4(0.0); vec2 m${j} = vec2(0.0); vec2 b${j} = v;
  float s${j} = 1e9; float ap${j} = 0.0; int i${j} = 0;`)}
  int na = 0;
  float E0 = 1.0 - h2 / (r * r * r);
  float bb = sqrt(h2 / max(E0, 1e-4));
  float rmin = r > 1.5 && v.x < 0.0 && bb > 2.6
    ? 1.1547 * bb * cos(acos(-2.598 / bb) / 3.0) - 0.15 : 0.0;
  for (int k = 0; k < NO && na < 6; k++) {
    float z = OP[k].w * OA[k].z;
    float off = dot(OP[k].xyz, Ln);
    vec2 c = PLANE(OP[k].xyz);
    if (abs(off) < z && length(c) + z > rmin) {
      if (na == 0) { o0 = vec4(c, z * z - off * off, OP[k].w * OP[k].w - off * off); i0 = k; ap0 = dot(p - c, v); }
      else if (na == 1) { o1 = vec4(c, z * z - off * off, OP[k].w * OP[k].w - off * off); i1 = k; ap1 = dot(p - c, v); }
      else if (na == 2) { o2 = vec4(c, z * z - off * off, OP[k].w * OP[k].w - off * off); i2 = k; ap2 = dot(p - c, v); }
      else if (na == 3) { o3 = vec4(c, z * z - off * off, OP[k].w * OP[k].w - off * off); i3 = k; ap3 = dot(p - c, v); }
      else if (na == 4) { o4 = vec4(c, z * z - off * off, OP[k].w * OP[k].w - off * off); i4 = k; ap4 = dot(p - c, v); }
      else if (na == 5) { o5 = vec4(c, z * z - off * off, OP[k].w * OP[k].w - off * off); i5 = k; ap5 = dot(p - c, v); }
      na++;
    }
  }
  bool plOn = PL.w > 0.0 && abs(dot(PL.xyz, Ln)) < PL.w * 2.4;
  bool jetOn = Jet > 0.001 && abs(Ln.y) < 0.42;
  vec3 rax = normalize(HOOP);
  vec2 pc = PLANE(PL.xyz);
  vec2 ra = PLANE(rax);
  vec2 pm = vec2(1e3);
  vec2 pd = v;
  vec2 rh = vec2(1e3);
  vec2 x0 = p, x1 = p, x2 = p;
  vec2 d0 = v, d1 = v, d2 = v;
  vec2 js = vec2(0.0);
  vec2 jw = vec2(1e-5);
  vec3 jt0 = vec3(0.0), jt1 = vec3(0.0);
  float rc = dot(PL.xyz, rax);
  float app = dot(p - pc, v);
  float pmin = 1e6;
  vec2 n0 = vec2(1.0, 0.0), n1 = vec2(1.0, 0.0);
  vec2 y0v = v, y1v = v;
  float z0 = 1e9, z1 = 1e9;
  int nd = 0, nv = 0;
  bool fell = false;
  float s = 0.0;
  float e0 = 1e9, e1 = 1e9, e2 = 1e9, ep = 1e9, er = 1e9;
  float novaR = Nova * 30.0;
  float far = max(plOn ? Far.y : Far.x, jetOn ? 19.0 : 0.0);
  float dp = 0.0;
  // The ray stays in its start plane, so every step is two-dimensional.
  for (int iter = 0; iter < 150; iter++) {
    if (r < 1.0) { fell = true; break; }
    if (r > far && dot(p, v) > 0.0) break;
    float r2 = r * r;
    float dt = stepAt(r);
    v -= 0.75 * h2 * p / (r2 * r2 * r) * (dt + dp);
    dp = dt;
    vec2 w = v * dt;
    vec2 q = p + w;
    float rq = length(q);
    float y0 = dot(p, hy);
    float y1 = dot(q, hy);
    float iw = 1.0 / dot(w, w);
    if (y0 * y1 < 0.0 && nd < 3) {
      float f = y0 / (y0 - y1);
      vec2 x = p + w * f;
      float a = dot(x, x);
      if (a > IN * IN && a < OUT * OUT) {
        // Store the crossing distance once before selecting its meeting slot.
        f = s + dt * f;
        if (nd == 0) { x0 = x; d0 = v; e0 = f; }
        else if (nd == 1) { x1 = x; d1 = v; e1 = f; }
        else { x2 = x; d2 = v; e2 = f; }
        nd++;
      }
    }
    ${nestedSlots((j) => `vec2 te${j} = q - o${j}.xy;
  float tg${j} = dot(te${j}, w);
  if (tg${j} > 0.0 && ap${j} <= 0.0) {
    float tf${j} = sat(1.0 - tg${j} * iw);
    te${j} -= w * (1.0 - tf${j});
    float td${j} = dot(te${j}, te${j});
    vec2 tl${j} = m${j};
    if (td${j} < o${j}.z && (s${j} > 1e8 || (td${j} < dot(tl${j}, tl${j}) && dot(tl${j}, tl${j}) > o${j}.w))) {
      m${j} = te${j}; b${j} = v; s${j} = s + dt * tf${j};
    }
  }
  ap${j} = tg${j};`)}
    if (plOn) {
      float a0 = dot(p, ra) - rc;
      float a1 = dot(q, ra) - rc;
      if (a0 * a1 < 0.0) {
        float g = a0 / (a0 - a1);
        vec2 h = p + w * g;
        if (length(h - pc) < PL.w * 2.4) { rh = h; er = s + dt * g; }
      }
      vec2 e = q - pc;
      float g = dot(e, w);
      if (g > 0.0 && app <= 0.0) {
        float f = sat(1.0 - g * iw);
        e -= w * (1.0 - f);
        float d = dot(e, e);
        if (d < pmin) { pmin = d; pm = e; pd = v; ep = s + dt * f; }
      }
      app = g;
    }
    #ifdef JETS
    float ay = max(abs(y0), abs(y1));
    if (jetOn && ay > 1.02 && sqrt(max(r2 - y0 * y0, 0.0)) < 0.75 + 0.19 * ay + dt) {
      vec3 P3 = SPACE(p);
      vec3 W3 = SPACE(w);
      float A = dot(W3.xz, W3.xz) + 1e-7;
      float tc = -dot(P3.xz, W3.xz) / A;
      float tm = sat(tc);
      vec3 g = P3 + W3 * tm;
      float y = abs(g.y);
      if (y > 1.02 && y < 18.0) {
        vec2 cl = P3.xz + W3.xz * tc;
        float rm = dot(cl, cl);
        float w2 = 0.3 + 0.075 * y;
        float hd = sign(g.y);
        if (rm < w2 * w2 * 6.0) {
          float lead = smoothstep(18.0, 11.0, y) * smoothstep(1.02, 1.9, y);
          float ds = length(w);
          float bm = pow(1.0 / (1.0 + 0.45 * hd * W3.y / ds), 1.3);
          float sA = sqrt(A);
          float kn = textureLod(Gas, vec2(y * 0.03 - T * 0.17, 0.3 + 0.2 * hd), 3.0).r;
          float kn2 = textureLod(Gas, vec2(y * 0.04 - T * 0.22,
            0.5 + 0.12 * g.x / (1.0 + y * 0.12) + 0.3 * hd + 0.12 * g.z / (1.0 + y * 0.12)), 2.0).r;
          float kp = smoothstep(0.2, 0.9, kn);
          float w1 = 0.07 + 0.016 * y + 0.05 * kp;
          float I1 = exp(-min(rm / (w1 * w1), 40.0)) * w1
            * (erf((1.0 - tc) * sA / w1) - erf(-tc * sA / w1));
          float I2 = exp(-min(rm / (w2 * w2), 40.0)) * w2
            * (erf((1.0 - tc) * sA / w2) - erf(-tc * sA / w2));
          vec3 fc = mix(vec3(1.0, 0.55, 0.16), pal3(vec3(1.0, 0.2, 0.03),
            vec3(0.7, 0.16, 0.4), vec3(1.0, 0.05, 0.03)), sat(y * 0.09));
          vec3 g1 = (vec3(1.0, 0.8, 0.48) * I1 * (0.55 + 1.1 * kp) * 6.0 / (1.0 + y * 0.08)
            + fc * I2 * (0.1 + 2.0 * kn2 * kn2) * 0.5 / (1.0 + y * 0.1))
            * (ds / sA) * 0.886 * lead * bm * Jet;
          float ka = 0.42;
          float kb = 0.115 * hd;
          float ry = ka + kb * P3.y;
          float qa = dot(W3.xz, W3.xz) - kb * kb * W3.y * W3.y;
          float qb = dot(P3.xz, W3.xz) - ry * kb * W3.y;
          float qc = dot(P3.xz, P3.xz) - ry * ry;
          float qd = qb * qb - qa * qc;
          if (qd > 0.0 && abs(qa) > 1e-7) {
            qd = sqrt(qd);
            for (int j = 0; j < 2; j++) {
              float t = (-qb + (j == 0 ? -qd : qd)) / qa;
              if (t < 0.0 || t >= 1.0) continue;
              vec3 z = P3 + W3 * t;
              float yy = abs(z.y);
              float R1 = ka + 0.115 * yy;
              if (yy < 1.02 || z.y * hd < 0.0) continue;
              float vv = log(R1) * 4.5 - T * 0.6;
              float uu = atan(z.z, z.x) / TAU * 7.0 + hd * T * 0.08;
              float a1 = uu + vv;
              float a2 = uu - vv;
              float i1 = floor(a1);
              float i2 = floor(a2);
              float hh = h3(vec3(mod(i1 + i2, 7.0), mod(i1 - i2, 64.0), 7.0 + hd));
              float pz = pxa * (s + dt * t);
              float gr = min(sqrt(A) * R1 / max(abs(dot(z.xz, W3.xz)), 1e-4), 1.8);
              float ed = 0.5 - max(abs(a1 - i1 - 0.5), abs(a2 - i2 - 0.5));
              float ln = smoothstep(0.05 - pz / R1, 0.075 + pz / R1 * 1.5, ed);
              vec3 gl = hh < 0.22 ? vec3(1.0, 0.4, 0.03)
                : hh < 0.6 ? pal3(vec3(0.02, 0.1, 1.0), vec3(0.34, 0.02, 1.0), vec3(1.0, 0.02, 0.02))
                : hh < 0.85 ? pal3(vec3(1.0, 0.01, 0.03), vec3(0.0, 0.8, 0.26), vec3(1.0, 0.16, 0.01))
                : vec3(1.0, 0.7, 0.3);
              float fr = fract(hh * 7.3);
              g1 += gl * ln * (1.0 - 0.88 * exp(-rm / (w2 * w2 * 0.45)))
                * (0.1 + 0.9 * fr * fr) * gr * 0.75 * smoothstep(1.02, 2.2, yy)
                * smoothstep(17.0, 7.0, yy) * Jet;
            }
          }
          float wl = dot(g1, vec3(1.0));
          vec2 sw = nd == 0 ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
          jt0 += g1 * sw.x;
          jt1 += g1 * sw.y;
          js += sw * wl * (s + dt * tm);
          jw += sw * wl;
        }
      }
    }
    #endif
    #ifdef NOVA
    if (Nova > 0.0 && nv < 2 && (r - novaR) * (rq - novaR) < 0.0) {
      float f = (novaR - r) / (rq - r);
      vec2 x = p + w * f;
      if (nv == 0) { n0 = x; z0 = s + dt * f; y0v = v; }
      else { n1 = x; z1 = s + dt * f; y1v = v; }
      nv++;
    }
    #endif
    p = q;
    r = rq;
    s += dt;
  }
  if (!fell && r < 1.8) {
    fell = true;
  }
  // Finish the leapfrog kick for every ray.
  v -= 0.75 * h2 * p / (r * r * r * r * r) * dp;
  vec3 d = normalize(SPACE(v));
  vec3 ddx = dFdx(d);
  vec3 ddy = dFdy(d);
  vec3 c = vec3(0.0);
  float fp = sqrt(max(dot(ddx, ddx), dot(ddy, ddy)) + 1e-10);
  float tr = 1.0;
  ${slots((j) => `if (s${j} < 1e8) {
    vec4 O${j} = OP[i${j}];
    float off${j} = dot(O${j}.xyz, Ln);
    s${j} = s${j} < 0.02 ? 1e9 : s${j} - sqrt(max(0.0,
      O${j}.w * O${j}.w - off${j} * off${j} - dot(m${j}, m${j})));
  }`)}
  vec3 X0 = SPACE(x0), X1 = SPACE(x1), X2 = SPACE(x2);
  vec3 A0 = dFdx(X0), B0 = dFdy(X0), A1 = dFdx(X1), B1 = dFdy(X1);
  float fw = fwidth(length(rh - pc)) / max(PL.w, 0.01);
  gEdge = smoothstep(0.35, 1.25, length(u / vec2(max(R.x / R.y, 0.6), 1.0)));
  float po = dot(PL.xyz, Ln);
  if (plOn) {
    pmin += po * po;
    if (pmin > PL.w * PL.w * 2.25) ep = 1e9;
    else ep -= sqrt(max(0.0, PL.w * PL.w - pmin));
  }
  float t0 = 1e9, t1 = 1e9;
  if (jetOn) {
    if (jw.x > 1e-4) t0 = js.x / jw.x;
    if (jw.y > 1e-4) t1 = js.y / jw.y;
    float thin = 1.0 - Hush * max(0.86 * smoothstep(0.26, 0.74, u.y),
      0.9 * smoothstep(-1.0, -0.78, u.y) * smoothstep(-0.3, -0.46, u.y));
    jt0 *= thin;
    jt1 *= thin;
  }
  vec3 light = glow(0.62 + 0.6 * Heat) * (1.2 + 1.1 * Heat);
  bool towards = r0 > 1.5 ? dot(v0, X) < 0.0 : dot(v0, X) > 0.0;
  float E3 = towards ? 1.0 - h2 / (r0 * r0 * r0) : 0.0;
  float bi = E3 > 0.0 ? sqrt(h2 / E3) - 2.594 : 0.5;
  float mag = 1.0 + 0.12 / (abs(bi) + 0.004);
  vec2 f0 = foot(X0, A0, B0, pxa * max(e0, 0.05), 12.0);
  vec2 f1 = foot(X1, A1, B1, pxa * e1, 30.0);
  vec4 g0 = vec4(0.0), g1 = vec4(0.0), g2 = vec4(0.0), gr = vec4(0.0), gp = vec4(0.0);
  // Near suppresses disc shading; zero keeps the normal disc visible.
  if (Near > 0.0) nd = 0;
  if (nd > 0) g0 = disc(X0, normalize(SPACE(d0)), f0);
  if (nd > 1) g1 = disc(X1, normalize(SPACE(d1)), f1);
  if (nd > 2) g2 = disc(X2, normalize(SPACE(d2)), vec2(pxa * e2 * 10.0 * mag));
  vec4 h0 = vec4(0.0), h1 = vec4(0.0);
  #ifdef NOVA
  if (z0 < 1e8) h0 = shell(normalize(SPACE(n0)), normalize(SPACE(y0v)), z0);
  if (z1 < 1e8) h1 = shell(normalize(SPACE(n1)), normalize(SPACE(y1v)), z1);
  #endif
  float glowL = 0.0;
  if (ep < 1e8) {
    vec3 e = normalize(SPACE(pd));
    vec3 m = (SPACE(pm) - Ln * po) / PL.w;
    m -= e * dot(m, e);
    float x = length(m);
    float pl = pxa * ep / PL.w;
    float al = smoothstep(-pl, pl, 1.0 - x);
    vec3 pn = normalize(m - e * sqrt(max(0.0, 1.0 - x * x)));
    gp = vec4(drain(lampBody(pn, e, pl)) * al, al);
    glowL = (1.0 - al) * exp(-max(x - 1.0, 0.0) * 4.0) * sat((1.5 - x) * 3.0) * 0.1 * (0.25 + 0.75 * Lit);
  }
  vec3 rp = (SPACE(rh) - PL.xyz) / max(PL.w, 0.01);
  if (er < 1e8) {
    gr = lampRing(rp, min(fw * 0.7, 0.2), light);
    gr.rgb = drain(gr.rgb) * gr.a;
  }
  float ring = 0.0;
  float trR = 1.0;
  if (E3 > 0.0) {
    float wd = pxa * r0;
    float y = bi / max(wd, 0.007);
    ring = exp(-y * y * 0.55) * min(1.0, 0.03 / wd + 0.35);
    g2 *= smoothstep(1.5, 4.0, abs(y));
  }
  if (nd > 0 && e0 < r0) trR = 1.0 - g0.a;
  vec4 q0 = vec4(e0, e1, e2, s0);
  vec4 q1 = vec4(s1, s2, s3, s4);
  vec4 q2 = vec4(s5, ep, er, t0);
  vec4 q3 = vec4(t1, z0, z1, 1e9);
  // Resolve nearest meetings front-to-back; even translucent gas cannot hide a target.
  for (int order = 0; order < 15; order++) {
    vec4 a = min(min(q0, q1), min(q2, q3));
    float bs = min(min(a.x, a.y), min(a.z, a.w));
    if (bs >= 1e8) break;
    int b;
    // Blank only the group that supplied this nearest meeting.
    ivec4 I = ivec4(0, 1, 2, 3);
    if (any(equal(q0, vec4(bs)))) {
      b = q0.x == bs ? 0 : q0.y == bs ? 1 : q0.z == bs ? 2 : 3;
      q0 = mix(q0, vec4(1e9), equal(I, ivec4(b)));
    } else if (any(equal(q1, vec4(bs)))) {
      b = q1.x == bs ? 4 : q1.y == bs ? 5 : q1.z == bs ? 6 : 7;
      q1 = mix(q1, vec4(1e9), equal(I + 4, ivec4(b)));
    } else if (any(equal(q2, vec4(bs)))) {
      b = q2.x == bs ? 8 : q2.y == bs ? 9 : q2.z == bs ? 10 : 11;
      q2 = mix(q2, vec4(1e9), equal(I + 8, ivec4(b)));
    } else {
      b = q3.x == bs ? 12 : q3.y == bs ? 13 : 14;
      q3 = mix(q3, vec4(1e9), equal(I + 12, ivec4(b)));
    }
    if (b < 3) {
      vec4 g = b == 0 ? g0 : b == 1 ? g1 : g2;
      c += tr * g.rgb;
      tr *= 1.0 - g.a;
    } else if (b < 9) {
      int k; vec2 nm, dn;
      ${slots((j) => `if (b == ${j + 3}) { k = i${j}; nm = m${j}; dn = b${j}; }`, ' else ')}
      float tb = tr;
      vec3 e = normalize(SPACE(dn));
      vec3 m = (SPACE(nm) - Ln * dot(OP[k].xyz, Ln)) / OP[k].w;
      m -= e * dot(m, e);
      vec2 hp = PLANE(OP[k].xyz) + nm;
      float ghost = OA[k].x > 6.5 ? 0.0 : smoothstep(0.0, 0.2, -hp.y / length(hp));
      thing(k, m, e, min(0.35, pxa * bs / OP[k].w * 0.9), ghost, c, tr);
      if (bs < r0 - 1.0) trR *= tr / max(tb, 1e-4);
    } else if (b == 9) {
      c += tr * (gp.rgb + vec3(1.0, 0.55, 0.2) * glowL);
      tr *= 1.0 - gp.a;
    } else if (b == 10) {
      c += tr * gr.rgb;
      tr *= 1.0 - gr.a;
    } else if (b < 13) {
      vec3 j = b == 11 ? jt0 : jt1;
      c += max(tr, 0.05) * drain(j / (1.0 + 0.14 * max(j.r, j.b)));
    } else {
      vec4 g = b == 13 ? h0 : h1;
      c += tr * g.rgb;
      tr *= 1.0 - g.a;
    }
  }
  if (E3 > 0.0) {
    c += trR * ring * drain(mix(pal3(vec3(1.0, 0.62, 0.24), vec3(1.0, 0.66, 0.36),
      vec3(1.0, 0.34, 0.1)), vec3(1.0, 0.9, 0.7), Heat * 0.8 + 0.2 * Jet))
      * (0.35 + 0.65 * Lit) * (0.9 + 0.9 * Heat) * pow(1.0 + 0.55 * Ln.y, 2.0);
  }
  float open = fell ? 0.0 : max(tr, 0.2);
  if (!fell && tr > 0.01 && Near <= 0.0) c += tr * drain(sky(d, fp));
  float lit = max(c.r, max(c.g, c.b));
  o = vec4(min(max(c, vec3(0.0)), vec3(40.0)), max(open, sat(lit * 2.5)));
}
`;

export const DOWN = `${HEAD}
uniform sampler2D A;
uniform vec2 P, Q;
uniform float First;
vec3 s(vec2 u) {
  vec3 c = min(texture(A, u).rgb, vec3(30.0));
  // Apply the first-pass treatment to every tap.
  if (First > 0.0) {
    float l = max(c.r, max(c.g, c.b));
    c *= S(0.25, 1.5, l) * 0.94 + 0.06;
    c /= 1.0 + l * 0.04;
  }
  return c;
}
void main() {
  vec2 u = gl_FragCoord.xy * P;
  vec3 a = s(u) * 0.125 + (s(u + Q * vec2(-1.0, -1.0)) + s(u + Q * vec2(1.0, -1.0))
    + s(u + Q * vec2(-1.0, 1.0)) + s(u + Q * vec2(1.0, 1.0))) * 0.125;
  a += (s(u + Q * vec2(-2.0, 0.0)) + s(u + Q * vec2(2.0, 0.0))
    + s(u + Q * vec2(0.0, 2.0)) + s(u + Q * vec2(0.0, -2.0))) * 0.0625
    + (s(u + Q * vec2(-2.0, -2.0)) + s(u + Q * vec2(2.0, -2.0))
      + s(u + Q * vec2(-2.0, 2.0)) + s(u + Q * vec2(2.0, 2.0))) * 0.03125;
  o = vec4(a, 1.0);
}`;

export const UP = `${HEAD}
uniform sampler2D A;
uniform vec2 P, Q;
uniform float K;
void main() {
  vec2 u = gl_FragCoord.xy * P;
  vec3 sum = texture(A, u).rgb * 4.0;
  sum += texture(A, u + Q * vec2(-1.0, -1.0)).rgb;
  sum += texture(A, u + Q * vec2(1.0, -1.0)).rgb;
  sum += texture(A, u + Q * vec2(-1.0, 1.0)).rgb;
  sum += texture(A, u + Q * vec2(1.0, 1.0)).rgb;
  sum += (texture(A, u + vec2(-Q.x, 0.0)).rgb + texture(A, u + vec2(Q.x, 0.0)).rgb
    + texture(A, u + vec2(0.0, -Q.y)).rgb + texture(A, u + vec2(0.0, Q.y)).rgb) * 2.0;
  o = vec4(sum / 16.0 * K, 1.0);
}`;

export const STREAK = `${HEAD}
uniform sampler2D A;
uniform vec2 P;
uniform float W, Cut;
void main() {
  vec2 u = gl_FragCoord.xy * P;
  vec3 c = vec3(0.0);
  float z = 0.0;
  for (int i = -7; i <= 7; i++) {
    float fi = float(i);
    float g = exp(-abs(fi) * 0.33);
    vec3 s = texture(A, u + vec2(P.x * W * fi, 0.0)).rgb;
    float l = max(s.r, max(s.g, s.b));
    s *= mix(1.0, S(1.6, 4.5, l), Cut);
    c += s * g;
    z += g;
  }
  o = vec4(c / z, 1.0);
}`;

const FINAL_HELPERS = `
uniform sampler2D A, B, C, D;
uniform vec2 P, At, Sun, Px;
uniform vec4 Vw;
uniform float T, Hurt, Shock, Dim, Rush, Foc, White, Cut, Rays, Own;
uniform vec3 Tint;
vec3 v3(float x) { return vec3(x); }
float h(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float igNoise() {
  return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
}
vec3 curve(vec3 x) {
  return clamp(x * (2.51 * x + 0.02) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
vec3 film(vec3 c) {
  float l = max(c.r, max(c.g, c.b)) + 1e-5;
  vec3 keep = c / l * curve(v3(l)).r;
  return mix(keep, curve(c), 0.12);
}
float lum(vec3 c) {
  float l = dot(c, vec3(0.35, 0.5, 0.15));
  return l / (0.3 + l);
}
vec2 tx(vec2 v) {
  return Vw.xy + clamp(v * Vw.zw, Px, Vw.zw - Px);
}
vec4 look(vec2 u, vec2 ca) {
  vec4 center = texture(A, u);
  vec4 m = center;
  vec2 e = Px * 0.5;
  vec4 a = texture(A, u - e);
  vec4 b = texture(A, u + vec2(e.x, -e.y));
  vec4 c = texture(A, u + vec2(-e.x, e.y));
  vec4 d = texture(A, u + e);
  float la = lum(a.rgb);
  float lb = lum(b.rgb);
  float lc = lum(c.rgb);
  float ld = lum(d.rgb);
  float lo = min(min(la, lb), min(lc, ld));
  float hi = max(max(la, lb), max(lc, ld));
  if (hi - lo > 0.05) {
    vec2 g = vec2(lc + ld - la - lb, la + lc - lb - ld);
    g /= min(abs(g.x), abs(g.y)) + max((la + lb + lc + ld) * 0.03, 0.008);
    g = clamp(g, vec2(-6.0), vec2(6.0)) * Px;
    vec4 n = 0.5 * (texture(A, u - g * 0.1667) + texture(A, u + g * 0.1667));
    vec4 w = n * 0.5 + 0.25 * (texture(A, u - g * 0.5) + texture(A, u + g * 0.5));
    float lw = lum(w.rgb);
    m = lw < lo || lw > hi ? n : w;
  }
  return vec4(texture(A, u + ca).r + m.r - center.r, m.g,
    texture(A, u - ca).b + m.b - center.b, m.a);
}
vec2 h2(vec2 p) {
  return vec2(h(p + 3.1), h(p * 1.3 + 7.7));
}
vec4 leads(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  float b = 9.0;
  vec2 bv = vec2(0.0);
  vec2 bi = vec2(0.0);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 v = g + 0.15 + 0.7 * h2(i + g) - f;
      float d = dot(v, v);
      if (d < b) {
        b = d;
        bv = v;
        bi = i + g;
      }
    }
  }
  float e = 9.0;
  float n = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 v = g + 0.15 + 0.7 * h2(i + g) - f;
      if (dot(v - bv, v - bv) > 1e-4) {
        float d = dot(0.5 * (v + bv), normalize(v - bv));
        if (d < e) {
          e = d;
          n = h(abs(i + g + bi) * 0.37 + (i + g) * bi * 0.013 + 1.0);
        }
      }
    }
  }
  return vec4(bi, e, n);
}`;

export const FINAL = `${HEAD}
${FINAL_HELPERS}
void main() {
  vec2 s = (gl_FragCoord.xy * P - Vw.xy) / Vw.zw;
  vec2 u = s;
  vec2 q = u - At;
  float as = P.y / P.x * Vw.z / Vw.w;
  float shut = 0.0;
  float line = 1.0;
  vec2 c5 = (s - 0.5) * vec2(as, 1.0);
  if (Cut > 0.0) {
    vec4 v = leads(c5 * 5.5 + 11.0);
    float r = length((v.xy + 0.5 - 11.0) / 5.5);
    float k = clamp(Cut * 2.3 - r * 0.75 - h(v.xy) * 0.55, 0.0, 1.0);
    vec2 tilt = h2(v.xy + 5.0) - 0.5;
    u += tilt * 0.09 * S(0.0, 0.25, k);
    shut = S(0.45, 1.0, k);
    line = mix(1.0, S(0.0, 0.05, v.z), S(0.0, 0.12, k));
  }
  q.x *= as;
  float d = length(q);
  float edge = length((s - 0.5) * vec2(1.0, 0.9));
  float rip = 0.0;
  vec3 crack = vec3(0.0);
  float hurtE = 0.0;
  if (Hurt > 0.004) {
    vec2 zig = abs(fract(c5.yx * vec2(11.0, 9.0) + c5 * 3.0) - 0.5);
    vec4 v = leads(c5 * 4.2 + 23.0 + (zig - 0.25) * 0.13);
    vec2 m = (s - 0.5) * 2.0;
    float r = max(length(m * vec2(0.86, 0.9)), max(abs(m.x), abs(m.y)) * 0.98);
    float k = S(0.0, 0.5, r - 1.02 + 0.62 * Hurt - 0.3 * v.w * (1.3 - Hurt));
    float wd = 0.026 * k * (0.22 + 1.5 * v.w * v.w);
    float px = 5.0 * P.y / Vw.w;
    vec2 tilt = h2(v.xy + 5.0) - 0.5;
    vec2 m2 = (v.xy + 0.5 - 23.0) / 4.2 / vec2(as, 1.0) * 2.0;
    float kc = S(0.55, 1.15, length(m2)) * Hurt
      * S(0.0, 0.2, r - 1.02 + 0.62 * Hurt - 0.3 * (1.3 - Hurt));
    u += tilt * 0.045 * kc;
    float in1 = S(wd + px, wd - px * 0.2, v.z) * step(0.004, k);
    crack = vec3(1.0, 0.012, 0.03)
      * (S(wd + px, 0.0, v.z) * in1 * (0.3 + 0.95 * k) + exp(-v.z * 17.0) * k * 0.075);
    line *= 1.0 - 0.92 * S(wd * 2.0 + 0.016, wd * 0.8 + 0.004, v.z) * S(0.0, 0.3, k);
    line *= 1.0 + (tilt.x * 1.1 - 0.3) * kc;
    hurtE = k;
  }
  if (Shock > 0.0) {
    float w = (1.0 - Shock) * 1.25;
    float x = d - w;
    rip = sin(x * 46.0) * exp(-x * x * 70.0) * Shock;
    float quad = 1.0 + 0.45 * cos(2.0 * atan(q.y, q.x));
    vec2 dir = q / max(d, 1e-4);
    dir.x /= as;
    u -= dir * rip * 0.02 * quad * min(1.0, d * 8.0);
  }
  u += (s - 0.5) * (-0.035) * Foc * S(0.3, 0.75, edge);
  vec2 ca = (u - 0.5) * (0.0011 + Hurt * 0.004 * hurtE + abs(rip) * 0.012
    + Foc * 0.0012 * edge + Rush * 0.005) * (0.3 + edge * 1.6);
  vec2 t = tx(u);
  vec4 c = look(t, ca * Vw.zw);
  if (Rush > 0.001) {
    float j = igNoise();
    vec4 a = c;
    float z = 1.0;
    for (int i = 1; i <= 12; i++) {
      float k = (float(i) - 1.0 + j) / 12.0;
      vec2 v = 0.5 + (u - 0.5) * (1.0 - k * 0.16 * Rush * S(0.12, 0.7, edge));
      a += texture(A, tx(v)) * (1.0 - k * 0.5);
      z += 1.0 - k * 0.5;
    }
    c = mix(c, a / z, min(1.0, Rush * 1.4) * S(0.1, 0.3, edge));
  }
  float open = mix(0.03, 1.0, c.a);
  vec3 g = max(c.rgb, vec3(0.0))
    + (texture(B, t).rgb * 0.3 + texture(C, t).rgb * vec3(1.0, 0.8, 0.7) * 0.3) * open;
  if (Rays > 0.0) {
    vec3 a = vec3(0.0);
    float j = igNoise();
    float z = 0.0;
    for (int i = 0; i < 24; i++) {
      float k = (float(i) + j) / 24.0;
      float w = 1.0 - k * 0.75;
      vec2 v = mix(u, Sun, k * 0.8);
      a += min(texture(D, tx(v)).rgb, v3(mix(3.0, 0.45, Own)))
        * mix(v3(1.0), vec3(1.5, 1.0, 0.5), Own) * w
        * mix(1.0, S(0.62, 0.2, length((v - Sun) * vec2(as, 1.0))), Own);
      z += w;
    }
    g += a / z * Rays * c.a * c.a;
  }
  vec2 sn = clamp(Sun, 0.0, 1.0);
  float wide = length((s - sn) * vec2(as, 1.0));
  float all = length(max(sn, 1.0 - sn) * vec2(as, 1.0));
  float white = 1.0 - S(-1.0, 0.0, wide - (all + 1.0) * clamp((White - 0.32) / 0.66, 0.0, 1.0));
  g *= 1.0 + 2.4 * min(White, 0.6);
  g += vec3(5.0, 3.1, 1.5) * white * white;
  g *= Dim * (1.0 + rip * 0.7) * (1.0 - shut) * line;
  g *= 1.0 - Foc * 0.55 * S(0.25, 0.78, edge);
  g += vec3(0.003, 0.007, 0.022) * Foc * S(0.3, 0.8, edge);
  g += crack * Dim;
  vec3 x = film(g * 1.05);
  x = pow(x, v3(1.0 / 2.2));
  x = mix(x, x * x * (3.0 - 2.0 * x), 0.4);
  float l = dot(x, vec3(0.3, 0.6, 0.1));
  x += Tint * (1.0 - l) * l * 0.5;
  x *= 1.0 - 0.5 * edge * edge * 1.3;
  x = mix(x, vec3(1.0, 0.985, 0.96), S(0.45, 1.0, white));
  float grainScale = l > 0.004 || White > 0.0 ? 1.0 : 0.2;
  x += (h(gl_FragCoord.xy + fract(T) * 91.0) - 0.5) * (0.006 + 0.016 * l) * grainScale;
  o = vec4(x, 1.0);
}`;