export const TYPES = {
  drifter: [0, 1.8],
  volatile: [1, 1.9],
  warden: [2, 1.8],
  comet: [3, 4.8],
  diver: [4, 3.2],
  boss: [5, 2.2],
  perk: [6, 1.9],
  player: [7, 2.3],
  bolt: [8, 3.4],
  bell: [9, 1.9],
  bead: [10, 2.],
  feather: [11, 1.6],
};

const TOOLS = `
// Shared figure state.
float gA, gO, gPh, gB, gV, gS;
mat2 jI, jIt, jC, jR, wA[3], wZ[3];
vec3 wP[3];
float jo, joc, joR, wS[3], wO[3];

// Small distance helpers.
mat2 rot(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

float hash1(float x) {
  return fract(sin(12.989 * x) * 43758.5453);
}

float cover(float h, float px) {
  return smoothstep(-px, px, h);
}

void take(inout vec4 h, vec4 b) {
  if (b.x < h.x) h = b;
}

float box2(vec2 q) {
  return length(max(q, 0.)) + min(max(q.x, q.y), 0.);
}

float torus(vec3 p, float R, float r) {
  return length(vec2(length(p.xy) - R, p.z)) - r;
}

float band(vec3 p, float R, float w, float t) {
  return box2(abs(vec2(length(p.xy) - R, p.z)) - vec2(w, t)) - .012;
}

float cap(vec3 p, vec3 a, vec3 b, float r) {
  vec3 P = p - a;
  vec3 B = b - a;
  return length(P - B * sat(dot(P, B) / dot(B, B))) - r;
}

vec4 blade(vec3 p, float L, float W, float bow, float code) {
  p.z += bow * p.y * p.y;
  float v = clamp(p.y / L, 0., .99);
  float v3 = v * v * v;
  float v7 = v3 * v3 * v;
  float w = W * (.3 + .7 * smoothstep(0., .3, v)) * sqrt(max(1. - v7, 0.));
  float d = box2(vec2(abs(p.x) - w, max(p.y - L, -p.y)));
  float distance = box2(vec2(d, abs(p.z) - .012 - .016 * (1. - v)));
  return vec4(distance, 2., p.x / max(w, .01), code + v);
}

vec4 fan(vec3 p, float L, float spread, float n, float W, float bow, float drop, float code) {
  p.y += .16;
  float da = spread / (n - 1.);
  float i = clamp(floor(atan(p.x, p.y) / da + .5), 0., n - 1.);
  float k = i / (n - 1.);
  p.xy = rot(-i * da) * p.xy;
  p.y -= .16;
  p.z += .05 * k + .012 * mod(i, 2.);
  L *= 1. - drop * k * k - .05 * mod(3. * i, 2.);
  L *= gB > 0. ? 1. - .7 * gB * hash1(7.3 * i + code) : 1.;
  return blade(p, L, W, bow, code + i);
}

vec2 petal(vec2 p, float n, out float id) {
  float a = atan(p.x, p.y) / TAU * n + .5;
  id = floor(a);
  a = (fract(a) - .5) * TAU / n;
  return length(p) * vec2(sin(a), cos(a));
}

float bell(vec3 p, float R, float H) {
  float u = clamp(-p.y / H, 0., 1.);
  float k = 1. - min(3.6 * u, 1.);
  float u4 = u * u * u * u;
  float r = R * (.6 * sqrt(1. - k * k) + .4 * u4);
  return max(abs(length(p.xz) - r) - .035, max(p.y, -p.y - H)) * .62;
}

float heart(vec2 p) {
  p.x = abs(p.x);
  if (p.x + p.y > 1.) return length(p - vec2(.25, .75)) - .3536;
  vec2 a = p - vec2(0., 1.);
  vec2 b = p - .5 * max(p.x + p.y, 0.);
  return sqrt(min(dot(a, a), dot(b, b))) * sign(p.x - p.y);
}

// Seraph joint transforms.
void joints() {
  jo = min(gO, 1.);
  joc = smoothstep(.25, .95, jo);
  joR = smoothstep(.2, .95, jo);
  jIt = rot((1. - joc) * .4);
  jI = rot(.22 * T);
  jC = rot(-.05 * T);
  jR = rot((1. - joR) * 1.6 - .13 * T);

  for (int i = 0; i < 3; i++) {
    float f = float(i);
    float oi = smoothstep(.107 * f, .107 * f + .786, jo);
    float t = 1. - oi;
    float fl = .06 * sin(1.15 * T + .9 * f) * oi + .012 * sin(2.1 * T + f) * t;
    float base = i == 0 ? mix(.02, .1, oi) : i == 1 ? mix(.05, 1., oi) : mix(2.66, 2.08, oi);
    float g1 = i == 0 ? .22 : i == 1 ? .2 : .12;
    float g2 = i == 0 ? -.05 : i == 1 ? .1 : -.05;
    float a = base + fl + gA * g1 + gB * g2 * sin(3.1 * T + 2. * f);
    float z = mix(-.24, .12, oi);
    float start = i == 0 ? .46 : i == 1 ? .52 : .46;
    float end = i == 1 ? .8 : .78;
    wO[i] = oi;
    wS[i] = mix(start, end, oi) * (1. - .35 * gA);
    vec3 closed = i == 0 ? vec3(0., -.62, .72) : i == 1 ? vec3(.03, -.4, .52) : vec3(0., .56, .62);
    vec3 opened = vec3(.3 * sin(a + .3), .3 * cos(a + .3), -.06 * f + (i == 1 ? .12 : 0.));
    wP[i] = mix(closed, opened, oi);
    wA[i] = rot(-a);
    wZ[i] = rot(z);
  }
}
`;

const MAP = `
// Local signed-distance maps.
vec4 map(int ty, vec3 p) {
  vec4 h = vec4(1000., 0., 0., 0.);
  float id;

  if (ty == 0) {
    // The four windows share a turning gilded rim.
    vec3 q = p;
    q.yz = rot(.3) * q.yz;
    q.xz = rot(.62 * sin(.8 * gPh)) * q.xz;
    q.xy = rot((gV > 2.5 ? 1.5 : .95) * gPh) * q.xy;
    take(h, vec4(band(q, .95, .055, .1), 1., 0., 0.));
    if (gV < .5) {
      vec2 e = petal(q.xy, 8., id);
      take(h, vec4(length(vec3(e.x, e.y - .96, q.z)) - .17, 3., 0., id));
      q = p;
      q.xz = rot(.32 * sin(.7 * gPh)) * q.xz;
      q.xy = rot(-1.1 * gPh) * q.xy;
      q.yz = rot(.2 * cos(.7 * gPh)) * q.yz;
      take(h, vec4(band(q, .7, .045, .06), 1., 0., 0.));
    } else if (gV < 1.5) {
      vec2 e = petal(q.xy, 6., id);
      take(h, vec4(torus(vec3(e.x, e.y - .9, q.z), .27, .05), 1., 0., 0.));
      take(h, vec4(max(length(e - vec2(0., .9)) - .26, abs(q.z) - .03) * .9, 6., e.x, 9.1 + e.y));
      take(h, vec4(band(q, .56, .03, .06), 1., 0., 0.));
    } else if (gV < 2.5) {
      vec2 e = petal(q.xy, 8., id);
      float L = mod(id, 2.) < .5 ? 1.24 : 1.1;
      take(h, vec4(max(.94 * abs(e.x) + .34 * (e.y - L), max(abs(q.z) - .07, .42 - e.y)), 1., 0., 0.));
      take(h, vec4(max(.94 * abs(e.x) + .34 * (e.y - L + .16), max(abs(q.z) - .1, .47 - e.y)), 6., e.x, 20. + e.y));
    } else {
      float r = length(q.xy);
      vec3 w = q;
      w.xy = rot(1.5 * r) * w.xy;
      vec2 e = petal(w.xy, 5., id);
      w = vec3(e.x, e.y, q.z + .55 * e.x * smoothstep(.2, .6, r));
      take(h, vec4(max(box2(vec2(abs(abs(w.x) - .3 * r - .02) - .028, abs(w.z) - .06)), max(r - .95, .2 - r)) * .7, 1., 0., 0.));
      take(h, vec4(length(vec3(e.x, e.y - 1.02, q.z)) - .12, 1., 0., 0.));
    }
    float r = length(q.xy);
    float R = gV < .5 ? .68 : gV < 1.5 ? .54 : .9;
    take(h, vec4(max(r - R, abs(q.z) - .02) * .9, 6., q.x, q.y));
    take(h, vec4(length(q) - .23, 3., .3, 20.));
  } else if (ty == 1) {
    // Volatile.
    vec3 q = p;
    q.y -= 1.;
    q.xy = rot(.26 * sin(1.7 * gPh)) * q.xy;
    q.yz = rot(.16 * sin(1.1 * gPh + 1.)) * q.yz;
    q.y += 1.;
    vec3 b = q - vec3(0., -.16, 0.);
    float r = length(b * vec3(1., 1.08, 1.));
    take(h, vec4((r - .74) * .9, 5., atan(b.z, b.x), b.y));
    vec3 s = vec3(b.x, b.z, b.y);
    take(h, vec4(band(s - vec3(0., 0., .1), .75, .03, .06), 1., 0., 0.));
    take(h, vec4(max(length(b.xz) - .2 - .35 * sat(-b.y - .74), abs(b.y + .84) - .11), 1., 0., 0.));
    float c = length(b.xz) - .36 * sat((1.02 - b.y) * 1.3);
    take(h, vec4(max(.8 * c, abs(b.y - .78) - .22), 1., 0., 0.));
    float a = atan(b.z, b.x);
    float k = TAU / 3.;
    a = (fract(a / k + .5) - .5) * k;
    vec3 g = vec3(length(b.xz) * cos(a), b.y, length(b.xz) * sin(a));
    take(h, vec4(cap(g, vec3(.73, .14, 0.), vec3(.02, 1.26, 0.), .035 + .018 * sin(42. * b.y) * sin(42. * b.y)), 1., 0., 0.));
    take(h, vec4(torus(b - vec3(0., 1.36, 0.), .13, .045), 1., 0., 0.));
  } else if (ty == 2) {
    // Warden.
    float o = .35 + .65 * gA;
    float fl = .05 * sin(2.1 * gPh);
    vec3 q = p;
    q.x = abs(q.x);
    for (int i = 0; i < 3; i++) {
      float f = float(i);
      float base = i == 0 ? mix(.03, .04, o) : i == 1 ? mix(.3, .92, o) : mix(2.72, 2.3, o);
      float a = base + fl * (i == 1 ? 1.6 : .6);
      float end = i == 0 ? .52 : i == 1 ? .7 : .62;
      float sp = mix(.2, end, o);
      float L = i == 0 ? 1.4 : i == 1 ? 1.36 : 1.22;
      float y = i == 0 ? .1 : i == 1 ? .03 : -.08;
      vec3 w = q - vec3(.06, y, .05 - .05 * f + (i == 1 ? .1 : 0.));
      w.xy = rot(-a) * w.xy;
      w.xz = rot(mix(.9, .1, o) * (i == 1 ? 1. : .6)) * w.xz;
      take(h, fan(w, L, sp, 7., .092, .24, .42, 20. * f));
      take(h, fan(w - vec3(0., 0., .055), .52 * L, .96 * sp, 6., .085, .3, .3, 20. * f + 10.));
    }
    take(h, vec4(length((p - vec3(0., .02, .12)) * vec3(1.25, .9, 1.)) - .23 - .14 * gB, 3., .1, 30.));
  } else if (ty == 3) {
    // Comet.
    take(h, vec4(band(p, .74, .05, .03), 9., 0., 0.));
    vec3 q = p;
    q.xy = rot(1.5 * gPh) * q.xy;
    vec2 e = petal(q.xy, 44., id);
    float hl = .12 + .36 * hash1(id + 3.) * (.5 + .5 * mod(id, 2.));
    float w = .03 * (1. - sat((e.y - .78) / hl));
    vec2 b = vec2(abs(e.x) - w, abs(q.z) - .012);
    take(h, vec4(max(max(b.x, b.y), abs(e.y - 1.) - .24), 9., 1., 0.));
    take(h, vec4(torus(p, .56, .02), 1., 0., 0.));
  } else if (ty == 4) {
    // Diver.
    vec3 q = p;
    q.x *= 1. + .35 * gA;
    q.y *= 1.06 - .2 * gA;
    q.y -= .38;
    q.xz = rot(.3 * sin(1.5 * gPh)) * q.xz;
    float v = clamp((q.y + 1.32) / 1.75, 0., 1.);
    float rr = .2 * pow(v, .7) * (1. - v) * 2.1 + .004;
    take(h, vec4((length(vec3(q.x, max(abs(q.y + .445) - .875, 0.), 1.15 * q.z)) - rr) * .72, 8., q.y, 0.));
    q.x = abs(q.x);
    q.x += (.05 * sin(7. * gPh - 3. * q.y) + .03 * sin(11. * gPh + 5. * q.y)) * sat(q.y + .3);
    vec3 w = q - vec3(.04, -.74, -.02);
    w.xy = rot(-.56) * w.xy;
    w.x = -w.x;
    w.x -= .05 * w.y * w.y;
    w.xz = rot(-.18) * w.xz;
    take(h, fan(w, 1.9, .36, 6., .085, -.03, .6, 0.));
    w.z -= .055;
    take(h, fan(w, 1.05, .36, 5., .07, -.05, .5, 10.));
    w = q - vec3(.03, -.05, -.04);
    w.xy = rot(-.07) * w.xy;
    take(h, blade(w, 1.35, .07, -.03, 18.));
  } else if (ty == 6) {
    // Perk.
    float D = arch(p.x, p.y + .98, .76, 2.12, 1.);
    take(h, vec4(box2(abs(vec2(D, p.z)) - vec2(.06, .12)) - .015, 1., 0., 0.));
    vec3 q = abs(p - vec3(0., -1.07, 0.)) - vec3(.93, .06, .18);
    take(h, vec4(length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.), 1., 0., 0.));
    take(h, vec4(length(p - vec3(0., 1.27, 0.)) - .1, 1., 0., 0.));
    take(h, vec4(max(-D, abs(p.z + .1) - .012), 10., D, 0.));

    if (gA < .17) {
      q = p - vec3(0., -.62, .08);
      id = clamp(floor(atan(q.x, q.y) / .85 + .5), -1., 1.);
      q.xy = rot(-.85 * id) * q.xy;
      float L = id == 0. ? 1.18 : .88;
      float v = clamp((q.y - .06) / L, 0., 1.);
      q.x += .05 * sin(4. * T - 6. * q.y + 2. * id) * v;
      take(h, vec4((length(vec3(q.x, max(abs(q.y - .06 - .5 * L) - .5 * L, 0.), q.z)) - .56 * sqrt(v) * (1. - v) - .004) * .6, 11., v, min(abs(q.x) + .004, .9)));
    } else if (gA < .5) {
      float pu = pow(.5 + .5 * sin(5. * T), 3.);
      float z = .06 * (4. * abs(fract(2.7 * p.y) - .5) - 1.);
      q = p - vec3(0., -.72, .06);
      q.x -= sign(p.x - z) * (.03 + .05 * pu);
      float d = heart(q.xy / 1.02) * 1.02;
      d = length(vec2(max(d + .16, 0.), q.z)) - .16;
      float an = atan(q.y - .52, abs(q.x) - .1);
      take(h, vec4(max(d, .02 - abs(p.x - z)) * .85, 11., hash1(floor(1.3 * an) + 9. * sign(q.x)), 1. + min(abs(fract(1.3 * an) - .5) * length(q.xy - vec2(0., .52)) * .75, .9)));
      take(h, vec4(length((p - vec3(0., -.16, 0.)) * vec3(1.6, .62, 3.)) - .3, 9., 0., 1.));
      vec2 e = petal(p.xy - vec2(0., -.16), 9., id);
      float L = .72 + .16 * pu + .07 * mod(id, 2.);
      take(h, vec4(max(abs(e.x) - .07 * sat((L - e.y) * 4.), max(abs(p.z - .04) - .02, max(.5 - e.y, e.y - L))) * .8, 9., 1., 0.));
    } else if (gA < .84) {
      float sw = .13 * sin(3. * T);
      q = p - vec3(0., .66, .1);
      q.xy = rot(sw) * q.xy;
      float d = bell(q, .5, .88);
      float u = -q.y / .88;
      float rb = abs(fract(atan(q.z, q.x) * .955) - .5) * .5;
      take(h, vec4(d, u > .9 || p.y > .62 ? 1. : 11., .1, 2. + min(abs(u - .5), rb)));
      take(h, vec4(torus(q - vec3(0., .05, 0.), .07, .028), 1., 0., 0.));
      q.y += .66;
      q.z -= .04;
      q.xy = rot(-2.2 * sw) * q.xy;
      u = -q.y / .62;
      take(h, vec4(bell(q, .33, .62), u > .86 ? 1. : 11., .9, 2.5));
      take(h, vec4(length(q - vec3(0., -.68, 0.)) - .075, 1., 0., 0.));
    } else {
      q = p - vec3(0., -.08, .12);
      float d = length(vec2(q.x, abs(q.y) + .4)) - .78;
      d = length(vec2(max(d + .2, 0.), q.z)) - .2;
      take(h, vec4(d, 11., length(q.xy), 3.));
    }
  } else if (ty == 7) {
    // Player.
    vec3 q = p;
    q.x *= .76;
    q.xy = rot(.3 * gA * sin(23. * T)) * q.xy;
    float v = clamp((q.y + 1.02) / 1.5, 0., 1.);
    float g = .6 * pow(v, .8) * sqrt(1. - v);
    take(h, vec4((length(vec3(q.x, max(abs(q.y + .27) - .75, 0.), 1.1 * q.z)) - g - .01) * .7, 12., q.x / (g + .05), v));
    take(h, vec4(length(q - vec3(0., .56, .08)) - .15, 1., 0., 0.));
    take(h, vec4(torus(q - vec3(0., .6, -.02), .33, .045), 9., 0., 0.));
    take(h, vec4(max(torus(q - vec3(0., .34, .36), .86, .06), q.y + .12), 1., 0., 0.));
    vec3 s = abs(q - vec3(0., -.16, .5));
    float jewel = pow(pow(s.x + .001, .6) + pow(s.y + .001, .6), 1.667) + s.z - .3;
    take(h, vec4(jewel * .35, 9., 0., 0.));
    q.x = abs(q.x);
    vec3 w = q - vec3(.1, .1, -.1);
    w.xy = rot(-.98 - .1 * sin(2.6 * T) + .6 * gA) * w.xy;
    w.xz = rot(.15) * w.xz;
    take(h, fan(w, 1.42, .74, 6., .115, .12, .52, 0.));
    take(h, fan(w - vec3(0., 0., .055), .72, .7, 5., .105, .16, .35, 10.));
  } else if (ty == 9) {
    // The suspended bell carries its own swinging clapper.
    vec3 q = p;
    vec3 b = abs(q - vec3(0., 1.02, 0.)) - vec3(.56, .07 + .05 * smoothstep(.5, 0., abs(q.x)), .1);
    take(h, vec4(length(max(b, 0.)) + min(max(b.x, max(b.y, b.z)), 0.) - .02, 1., 0., 0.));
    take(h, vec4(length(vec3(abs(q.x) - .62, q.y - 1.02, q.z)) - .13, 1., 0., 0.));
    q.y -= .98;
    q.xy = rot(gS) * q.xy;
    q.yz = rot(.16 + .5 * gS) * q.yz;
    vec3 c = q;
    q.y += .98;
    take(h, vec4(torus(vec3(length(q.xz), q.y - .76, 0.), .12, .045), 1., 0., 0.));
    float u = clamp((.72 - q.y) / 1.55, 0., 1.);
    float k = 1. - min(4.2 * u, 1.);
    float R = .47 * sqrt(1. - k * k) + .1 * u + .36 * u * u * u * u * u;
    float th = .035 + .045 * smoothstep(.12, 0., abs(u - .955)) + .018 * smoothstep(.022, 0., min(min(abs(u - .2), abs(u - .27)), min(abs(u - .66), abs(u - .72))));
    float r = length(q.xz);
    float d = max(abs(r - R) - th, max(q.y - .73, -q.y - .86));
    take(h, vec4(.62 * d, r < R - .5 * th ? 12.5 : 13., atan(q.x, q.z), u));
    c.xy = rot(-1.9 * gS) * c.xy;
    take(h, vec4(cap(c, vec3(0., -.5, 0.), vec3(0., -1.99, 0.), .035), 1., 0., 0.));
    take(h, vec4(length((c + vec3(0., 1.99, 0.)) * vec3(1., .85, 1.)) - .17, 1., 0., 0.));
  } else if (ty == 10) {
    // The bead is a faceted jewel held by four gilt claws.
    vec3 q = p;
    q.xy = rot(.1 * sin(1.3 * gPh)) * q.xy;
    q.xz = rot(.7 * gPh) * q.xz;
    vec2 e = petal(q.xz, 8., id);
    float y = abs(q.y);
    float d = max(dot(vec2(e.y, y), vec2(.86, .51)) - .56, max(dot(vec2(e.y, y), vec2(.62, .785)) - .62, e.y - .62));
    take(h, vec4(max(d, y - .74), 14., id, q.y));
    vec2 g = petal(q.xz, 4., id);
    vec3 w = vec3(abs(g.x), g.y, y);
    take(h, vec4(min(cap(w, vec3(0., .1, .93), vec3(0., .5, .64), .055), cap(w, vec3(0., .5, .64), vec3(0., .66, .2), .05)), 1., 0., 0.));
    take(h, vec4(length(w - vec3(0., .66, .2)) - .085, 1., 0., 0.));
    take(h, vec4(length(vec3(q.x, y - .9, q.z) * vec3(1., 1.5, 1.)) - .2, 1., 0., 0.));
    take(h, vec4(torus(vec3(q.x, y - 1.13, q.z), .1, .038), 1., 0., 0.));
  } else if (ty == 11) {
    // The seraph's thrown feather flies quill first.
    vec3 q = p;
    q.y += .85;
    q.xy = rot(.1 * sin(5. * gPh)) * q.xy;
    q.xz = rot(.5 * sin(3.1 * gPh)) * q.xz;
    q.x += .1 * sin(1.9 * q.y);
    take(h, blade(q, 1.75, .3, -.06, 40.));
    take(h, vec4(cap(q, vec3(0., -.3, 0.), vec3(0., 1.5, 0.), .03), 1., 0., 0.));
  } else {
    // Seraph.
    float o = jo, oc = joc, oR = joR;
    take(h, vec4(length(p - vec3(0., 0., -.02)) - .3, 7., 0., 0.));
    float R3 = length(p);
    float gb = 1000.;

    if (R3 < .5) {
      vec3 q = p;
      q.yz = jIt * q.yz;
      q.xy = jI * q.xy;
      take(h, vec4(band(q, .36, .022, .05), 1., 0., 0.));
      vec2 e = petal(q.xy, 12., id);
      take(h, vec4(length(vec3(e.x, e.y - .365, q.z - .01)) - .062, 3., .6, id));
    } else {
      gb = R3 - .43;
    }

    if (R3 > .23 && R3 < .98) {
      vec3 q = p;
      q.xy = jC * q.xy;
      vec2 e = petal(q.xy, 18., id);
      vec3 w = vec3(e.x, e.y - .31, q.z - .08);
      float A = mix(2.75, .42 + .1 * sin(1.3 * T + 1.9 * id) - .45 * gA, oc);
      w.yz = rot(-A) * w.yz;
      take(h, blade(w, (.42 + .1 * mod(id, 2.)) * mix(.72, 1., oc), .052, .35, 100. + id));
    } else {
      gb = min(gb, R3 < .3 ? .3 - R3 : R3 - .92);
    }

    float Rr = mix(.3, .8, oR);
    float es = mix(.03, .088, oR);
    if (R3 > Rr - .18 && R3 < Rr + .2) {
      vec3 q = p;
      q.xy = jR * q.xy;
      float s = mix(.4, 1., oR);
      take(h, vec4(band(q, Rr, .03 * s, .05 * s), 1., 0., 0.));
      vec2 e = petal(q.xy, 20., id);
      take(h, vec4(length(vec3(e.x, e.y - Rr - .005, q.z - .01)) - es, 3., .6, id + 30.));
    } else {
      gb = min(gb, R3 < Rr ? Rr - .09 - R3 : R3 - Rr - .1);
    }

    if (R3 < .22) {
      gb = min(gb, .29 - R3);
    } else {
      vec3 q = p;
      q.x = abs(q.x);
      q.z += .12;
      float pa = atan(q.x, q.y);
      int i0 = pa > 1.95 ? 2 : pa > .93 ? 1 : 0;
      for (int i = 0; i < 3; i++) {
        float f = float(i);
        if (o >= 1. && i != i0 && (abs(i - i0) > 1 || abs(pa - (max(i, i0) == 2 ? 1.95 : .93)) > .22)) continue;
        float oi = wO[i];
        float t = 1. - oi;
        float sp = wS[i];
        vec3 w = q - wP[i];
        w.xy = wA[i] * w.xy;
        w.xz = wZ[i] * w.xz;
        float ww = dot(w, w);
        float dr = mix(i == 2 ? -.34 : .42, .4, oi);
        float bw = mix(.14, .05, oi) - .3 * gA;
        float oa = atan(w.x, w.y);
        oa = max(-oa, oa - sp);
        float first = oa > 0. ? length(w.xy) * sin(min(oa, 1.57)) - .12 : -1.;
        float second = (abs(w.z + bw * w.y * w.y) - .17) * .7;
        float lb = max(first, second);
        if (lb > .07) {
          gb = min(gb, lb);
          continue;
        }
        if (ww > .3 || t > 0.) {
          float L = mix(i == 2 ? 1.12 : 1.5, i == 1 ? 1.62 : i == 0 ? 1.5 : 1.3, oi);
          take(h, fan(w, L, sp, 9., .088, bw, dr, 200. + 20. * f));
        }
        if (ww < .95) {
          take(h, fan(w - vec3(0., 0., .06), .8, .95 * sp, 7., .085, bw + .05, .3 * sign(dr), 210. + 20. * f));
        }
      }
    }
    gb = max(gb, .06);
    if (gb < h.x) h = vec4(gb, 0., 0., 0.);
  }
  return h;
}
`;

// Closed-form glass, rings, flames, and the exposed eye.
const EYE = `
// Gild the exposed eye's glass.
vec3 gild(vec3 N, vec3 rd, vec3 Lh) {
  vec3 R0 = reflect(rd, N);
  float dl = sat(.6 * dot(N, Lh) + .4);
  float key = pow(sat(dot(R0, normalize(vec3(-.35, .75, .55)))), 14.);
  float hot = pow(sat(dot(R0, Lh)), 6.);
  float env = n3(3. * R0 + 2.);
  float fr = 1. - sat(-dot(N, rd));
  return vec3(1., .43, .09) * (.03 + .3 * dl * dl + .55 * env * env * sat(.7 * R0.y + .35) + 1.4 * hot) + vec3(1., .78, .46) * (1.4 * key + .3 * fr * fr * fr);
}

// Shade one long stained-glass feather and its living flame.
vec4 burning(vec2 w, float th, float n, float da, float L, float drop, float code, float px, float a, inout vec3 fire) {
  float r = length(w);
  float s = th / da;
  float i = clamp(floor(s + .5), 0., n - 1.);
  float k = i / (n - 1.);
  float x = sin(th - i * da) * r;
  float h = hash1(7.3 * i + code);
  float Li = L * (1. - drop * k * k) * (.82 + .18 * h) * (1. + .03 * sin(2.1 * T + 1.7 * i + code));
  float v = r / Li;
  float wd = min(.075 * smoothstep(-.1, .45, v) + .012, .52 * da * r);
  wd *= sqrt(max(1. - pow(min(v, 1.), 5.), 0.));
  float e = wd - abs(x);
  if (v < .06 || v > 1.55 || e < -.13) return vec4(0.);
  float lick = v < .55 ? 0. : .62 * n3(vec3(8. * x + 3.1 * code + i, 3.4 * r - 2.7 * T, .8 * T + code)) + .38 * n3(vec3(21. * x + i, 8. * r - 5.6 * T, code));
  float out1 = smoothstep(.13, -.03, -e) * smoothstep(-.34, -.04, th) * smoothstep(da * (n + 1.4), da * (n - 1.), th);
  float fl = sat((lick - .3 - .75 * max(v - .95, 0.) - .8 * smoothstep(1., .62, v)) * 3.2) * out1 * smoothstep(1.55, 1.1, v);
  fire += mix(mix(vec3(.9, .04, .005), vec3(1., .26, .03), sat(2. * fl)), vec3(1., .66, .2), sat(2.2 * fl - 1.1)) * fl * (1.1 + .8 * a);
  if (v > 1. || e < -px) return vec4(0.);
  float al = smoothstep(-px, px, e);
  float au = sat(abs(x) / max(wd, .004));
  float fine = smoothstep(.03, .008, px);
  float s1 = 7. * v + h - .5 * au;
  float ce = floor(s1);
  float f = abs(fract(s1) - .5);
  float hs = h3(vec3(ce + .5 * step(0., x), i + code, 5.));
  float ld = smoothstep(0., .012 + px, e) * smoothstep(.5, .43, f) * smoothstep(0., .004 + px, abs(x) - .003);
  vec3 g = hs < .36 ? vec3(.7, 0., .03) : hs < .66 ? vec3(.24, .01, .62) : vec3(.03, .07, 1.);
  g = mix(g, vec3(.95, .02, .015), smoothstep(.62, .84, v + .16 * hs));
  g = mix(g, vec3(1., .26, .02), smoothstep(.9, 1.05, v + .06 * hs));
  float heatV = n3(vec3(4. * v - 1.1 * T, 9. * x, i + code));
  vec3 c = g * (.14 + .8 * hs * heatV + 1.1 * heatV * heatV) * mix(.06, 1., ld) * (1. + .8 * a);
  float ch = v - .8 - .22 * h + .3 * (n3(vec3(14. * x, 9. * v - .4 * T, i + code)) - .5);
  c *= 1. - .95 * smoothstep(-.01, .05, ch);
  c += vec3(1., .33, .04) * exp(-900. * ch * ch) * 2.4;
  c += vec3(1., .2, .02) * smoothstep(0., .05, ch) * pow(1. - abs(2. * lick - 1.), 9.) * .8;
  vec2 o1 = vec2(x, (v - .6) * Li);
  float ed = length(o1 * vec2(1.3, 1.));
  float lid = .062 - 1.15 * abs(o1.x) - 5. * o1.y * o1.y;
  if (lid > -px) {
    vec3 ey = mix(vec3(1., .55, .12), vec3(.9, .04, .01), smoothstep(.016, .05, ed)) * 1.5;
    ey *= smoothstep(.017, .025 + px, ed) * (1. - .9 * smoothstep(.045, .062, ed));
    c = mix(c, ey * (1. + a), smoothstep(-px, px, lid));
    c *= 1. - .85 * smoothstep(.01 + px, .002, abs(lid - .004));
  }
  c += vec3(1., .5, .14) * smoothstep(.006 + px, 0., abs(x)) * .1 * fine;
  return vec4(c, 1.) * al;
}

// Draw a broken stained-glass ring with torn ends and little eyes.
vec4 arcs(vec2 u, vec3 N, vec3 tr3, vec3 rd, vec3 Lh, float R, float w, float n, float gap, float code, float px, float a) {
  float r = length(u);
  float e0 = w - abs(r - R);
  if (e0 < -px) return vec4(0.);
  float an = atan(u.y, u.x) / TAU * n;
  float id = floor(an);
  float f = fract(an);
  float h = hash1(id + code);
  float cut = min(f, 1. - f) * TAU / n * R - gap * (.05 + .3 * h) - .035 * abs(2. * fract(17. * r + h) - 1.) * min(8. * gap, 1.);
  float e = min(e0, cut);
  if (e < -px) return vec4(0.);
  float al = smoothstep(-px, px, e);
  float cells = floor(TAU * R / (2.1 * w));
  float p = atan(u.y, u.x) / TAU * cells;
  float ci = floor(p);
  float x = (fract(p) - .5) * TAU / cells * r;
  float y = r - R;
  float hc = hash1(ci + 3. * code);
  float rim = smoothstep(0., .004 + px, .3 * w - e);
  float post = smoothstep(.012 + px, .006, abs(abs(x) - .5 * TAU / cells * r));
  float bev = (abs(r - R) / w - .82) * 5.;
  vec3 g = gild(normalize(N + tr3 * sign(y) * clamp(bev, -.8, .8) * .8), rd, Lh);
  vec3 gl = hc < .3 ? vec3(.9, .01, .02) : hc < .55 ? vec3(.2, .01, .5) : vec3(.35, 0., .03);
  vec3 c = gl * (.15 + n3(vec3(14. * x + ci, 14. * y, code + .6 * T))) * (.5 + .6 * a);
  float loz = 1. - abs(x) / (.9 * w) - abs(y) / (.62 * w);
  c = c * mix(.35, 1.5, smoothstep(0., .3, loz)) * smoothstep(0., .05 + px / w, abs(loz)) + vec3(1., .3, .04) * .5 * smoothstep(.72, .95, loz);
  float hx = x / (.98 * w);
  float el = .66 * w * (1. - hx * hx) - abs(y);
  float ed = length(vec2(x, y));
  vec3 ey = mix(vec3(1., .6, .16), vec3(1., .05, .01), smoothstep(.18 * w, .5 * w, ed)) * (1.2 + a);
  ey *= smoothstep(.17 * w, .17 * w + .006 + px, ed) * (1. - .95 * smoothstep(.46 * w, .56 * w, ed));
  ey += vec3(1., .5, .25) * .16 * smoothstep(.56 * w, .7 * w, ed);
  float op = step(.3, hc);
  c = mix(c, ey, op * smoothstep(-px, px, el));
  c = mix(c, min(g, vec3(.9)), op * smoothstep(.009 + px, .004, abs(el + .006)));
  c = mix(c, vec3(.006), post * (1. - rim));
  c = mix(c, g, rim);
  c += vec3(1., .2, .02) * exp(-38. * max(cut, 0.)) * 1.7 * min(6. * gap, 1.);
  return vec4(c, 1.) * al;
}

// Shade the bare ruby eye and its clear dome.
vec4 ball(vec3 ro, vec3 rd, float t, float Re, vec3 Lh, float px, float a, float hurt, float eat) {
  vec3 p = ro + rd * t;
  vec3 N = p / Re;
  float tk = floor(1.7 * T);
  vec2 jit = (vec2(hash1(tk), hash1(tk + 9.)) - .5) * .09 * (1. - a);
  vec3 look = normalize(vec3(jit, 1.));
  float ct = dot(N, look);
  vec3 in1 = refract(rd, N, .72);
  float ti = (.5 * Re - dot(p, look)) / min(dot(in1, look), -.05);
  vec3 q = p + in1 * max(ti, 0.);
  vec3 ex = normalize(cross(vec3(0., 1., 0.), look));
  vec2 w = vec2(dot(q, ex), dot(q, cross(look, ex))) / (.7 * Re);
  float r = length(w);
  float an = atan(w.y, w.x);
  float pp = 1.3 * px / Re;
  float pu = .32 + .1 * a + .012 * sin(2.3 * T) + .95 * eat;
  float z = sat((r - pu) / max(1. - pu, .02));
  float row = z < .2 ? 0. : z < .55 ? 1. : 2.;
  float cnt = row < .5 ? 18. : row < 1.5 ? 24. : 36.;
  float sw = an / TAU * cnt + (row - 1.) * .5 + 1.1 * z * (row < 1.5 ? 1. : -.4) + (row < .5 ? .1 : -.05) * T;
  float ci = floor(sw);
  float fx = abs(fract(sw) - .5);
  float hc = hash1(mod(ci, cnt) + 40. * row);
  float edge = min((.5 - fx) * TAU / cnt * r, min(min(abs(z - .2), abs(z - .55)), 1. - z) * (1. - pu));
  float ld = smoothstep(.008, .016 + pp, edge);
  float flow = n3(vec3(5. * cos(an), 5. * sin(an), 3. * z - T * (.7 + 1.8 * a)));
  float fil = n3(vec3(24. * cos(an + .3 * z), 24. * sin(an + .3 * z), 2.5 * z + .3 * T));
  vec3 g = row < .5 ? mix(vec3(1., .5, .1), vec3(1., .2, .02), hc) : row < 1.5 ? mix(vec3(1., .015, .02), vec3(1., .09, .015), hc * hc) : mix(vec3(.55, 0., .04), vec3(.95, .01, .02), hc);
  float lit = .07 + 2.1 * flow * flow * flow * (1.6 - .8 * z) + 1.5 * fil * fil * fil + 1.2 * exp(-8. * z);
  float hd = hash1(ci + 7.);
  float tilt = .55 + .9 * sat(.5 + 5. * (hd - .5) * (fract(sw) - .5) + .5 * (hc - .5));
  vec3 c = g * lit * tilt * (.45 + .8 * hc) * mix(.04, 1., ld) * (1. + 1.5 * a) * smoothstep(1.08, .72, r);
  c *= smoothstep(1.02, .95, r);
  float ve = abs(2. * n3(7. * N + 1.3 * n3(5. * N + 3.)) - 1.);
  vec3 dark = vec3(.02, .002, .004) + vec3(1., .1, .012) * pow(1. - min(1., 1.9 * ve), 5.) * (1.1 + 1.5 * a) * (.3 + 1.2 * flow);
  c = mix(c, dark * sat(.4 + ct), smoothstep(1., 1.03, r));
  c += gild(normalize(N + .6 * normalize(vec3(w, 0.) + .0001) * clamp(14. * (r - 1.02), -1., 1.)), rd, Lh) * smoothstep(.045, .03, abs(r - 1.02));
  c *= smoothstep(pu - .5 * pp, pu + .02 + pp, r);
  float pr = (r - pu - .012) / (.011 + .6 * pp);
  c += vec3(1., .82, .5) * exp(-pr * pr) * (1.9 + 2. * a);
  vec3 R0 = reflect(rd, N);
  float fr = pow(1. - sat(-dot(N, rd)), 4.);
  vec2 win = vec2(R0.x + .42, R0.y - .58);
  float W = arch(win.x, win.y + .2, .13, .42, .2);
  c += vec3(1., .82, .62) * smoothstep(0., .03, W) * smoothstep(.006, .016, abs(win.x)) * smoothstep(.006, .016, abs(win.y)) * .5 * step(0., R0.z + .3);
  c += vec3(1., .3, .08) * .7 * fr;
  c = c * (1. + hurt) + vec3(1., .55, .35) * hurt * (.12 + .8 * fr);
  return vec4(c, 1.);
}

// Composite one closed-form layer over the accumulated eye.
void under(inout vec4 s, vec4 b) {
  s += b * (1. - s.a);
}

// Build the emerging eye, three broken rings, crown, and six glass wings.
vec4 eyeForm(vec3 ro, vec3 rd, vec3 Lh, float px, float a, float form, float hurt, inout vec3 add) {
  float o = smoothstep(0., 1., form);
  float Re = mix(.3, .5, o);
  if (abs(rd.z) < .12) rd.z = rd.z < 0. ? -.12 : .12;
  float b = dot(ro, rd);
  float dd = dot(ro, ro) - b * b;
  float g = Re * Re - dd;
  float te = g > 0. ? -b - sqrt(g) : 1000.;
  float tq[3];
  vec4 cq[3];
  for (int i = 0; i < 3; i++) {
    float f = float(i);
    float R = i == 0 ? mix(.62, .66, o) : i == 1 ? mix(.76, .85, o) : mix(.88, 1.06, o);
    float w = i == 0 ? .058 : i == 1 ? .085 : .072;
    float al = 2.1 * f + (i == 1 ? -.31 : .23) * T;
    float ti = (i == 0 ? .62 : i == 1 ? .42 : .3) * o * (1. + .12 * sin(.7 * T + 2. * f));
    vec3 N = vec3(sin(ti) * cos(al), sin(ti) * sin(al), cos(ti));
    float dn = dot(rd, N);
    float t = -dot(ro, N) / (abs(dn) < .05 ? -.05 : dn);
    vec3 p = ro + rd * t;
    tq[i] = t;
    cq[i] = vec4(0.);
    if (abs(length(p) - R) > w + px) continue;
    vec3 ax = normalize(cross(N, vec3(.2, 1., .1)));
    vec3 ay = cross(N, ax);
    float turn = (i == 1 ? -.38 : .27 + .05 * f) * T * (1. + .6 * a);
    vec2 u = rot(turn) * vec2(dot(p, ax), dot(p, ay));
    cq[i] = arcs(u, N, normalize(p), rd, Lh, R, w, i == 0 ? 2. : i == 1 ? 3. : 5., o, 11. * f + 1., px / max(abs(dn), .3), a);
    cq[i].rgb *= mix(1., .55, smoothstep(.1, -.6, p.z));
  }
  vec4 s = vec4(0.);
  for (int i = 0; i < 3; i++) if (tq[i] < te) under(s, cq[i]);
  if (s.a > .98) return s;
  if (g > 0.) {
    under(s, ball(ro, rd, te, Re, Lh, px, a, hurt, 0.) * smoothstep(0., 3. * px, sqrt(g)));
    if (s.a > .98) return s;
  }
  for (int i = 0; i < 3; i++) if (tq[i] >= te) under(s, cq[i]);
  vec3 fire = vec3(0.);
  vec3 p = ro + rd * ((-.12 - ro.z) / rd.z);
  float r = length(p.xy);
  if (r > .3 && r < 1.05) {
    float id;
    vec2 e = petal(rot(-.06 * T) * p.xy, 24., id);
    float L = (.72 + .16 * mod(id, 2.) + .05 * sin(3. * T + 2. * id)) * mix(.75, 1., o);
    float v = (e.y - .4) / (L - .4);
    float w = .055 * sqrt(sat(1. - v)) * smoothstep(-.3, .4, v);
    float ed = w - abs(e.x + .015 * sin(9. * v - 5. * T + id));
    vec3 c = mix(vec3(1., .42, .06), vec3(.8, .01, .02), sat(1.3 * v)) * (.1 + n3(vec3(5. * e.x, 6. * v - 2. * T, id))) * smoothstep(0., .014 + px, ed) * (1. + a);
    under(s, vec4(c + .02, 1.) * smoothstep(-px, px, ed) * step(v, 1.));
  }
  if (dd > 4.41) return s;
  float open = .25 + .75 * o;
  for (int row = 0; row < 2; row++) {
    if (s.a > .98) break;
    p = ro + rd * (((row == 0 ? -.2 : -.32) - ro.z) / rd.z);
    vec2 q = vec2(abs(p.x), p.y);
    if (length(q) < .35) continue;
    for (int i = 0; i < 3; i++) {
      float f = float(i);
      float flap = .07 * sin(1.3 * T + .8 * f) - .16 * a * (f - 1.);
      float st = (i == 0 ? .08 : i == 1 ? 1.12 : 2.12) * open + flap;
      float n = i == 1 ? 9. : 7.;
      float da = (i == 1 ? .105 : .1) * open;
      vec2 w = rot(-st) * (q - .16 * vec2(sin(st + .3), cos(st + .3)));
      float th = atan(w.x, w.y) + .16 * dot(w, w) - .1;
      if (th < -.36 || th > (n + 2.) * da) continue;
      float L = (i == 0 ? 1.12 : i == 1 ? 1.95 : 1.45) * mix(.8, 1., o);
      if (row == 0) under(s, burning(w, th, n - 2., 1.25 * da, .62 * L, .2, 40. + 13. * f, px, a, fire));
      else under(s, burning(w, th, n, da, L, .34, 3. + 13. * f, px, a, fire));
    }
  }
  float x = sqrt(max(dd, 0.));
  float n1 = n3(vec3(2.2 * (ro.xy - rd.xy * b) + vec2(0., -1.3 * T), .5 * T));
  add += fire * (1. - .8 * s.a) + vec3(1., .09, .015) * exp(-2.2 * max(x - .5, 0.)) * (.025 + .3 * n1 * n1) * (1. + 1.2 * a + 3. * hurt) * (1. - s.a);
  add += vec3(1., .56, .2) * exp(-9. * form - 4.2 * max(x - .5, 0.)) * 1.5;
  return s;
}
`;

const THING = `
vec3 eyeball(vec3 n, vec3 look, vec3 iris, float px, float wide) {
  float a = acos(clamp(dot(n, look), -1., 1.));
  float s = 3. * px + .05;
  vec3 c = vec3(.9, .66, .42) * (.2 + .35 * n.y + .45 * max(n.z, 0.));
  vec3 back = iris.g > iris.r ? iris * .45 : vec3(.6, .05, .02);
  c = mix(c, back, smoothstep(.8, 1.5, a));
  c = mix(c, iris * (1.4 - 1.1 * abs(a - .55)), smoothstep(.86 + s, .86 - s, a));
  c *= 1. - .9 * smoothstep(.12 + s, .02, abs(a - .86));
  return mix(c, vec3(0.), smoothstep(wide + s, wide - s, a));
}

void thing(int k, vec3 m, vec3 d, float px, float ghost, inout vec3 c, inout float tr) {
  vec4 C = OC[k];
  vec4 A = OA[k];
  int ty = int(A.x + .5);
  vec3 P = OP[k].xyz;
  float size = OP[k].w;
  vec3 Q = OQ[k];
  vec3 L = -normalize(P);
  vec3 col = pow(C.rgb, vec3(1.8));
  vec3 V = -d;
  vec3 body = vec3(0.);
  vec3 add = vec3(0.);
  float fl = C.w;
  float a = A.y;
  float x = length(m);
  float al = 0.;
  float halo = .6;
  float gk = smoothstep(1.2, .2, x) * (fl > 0. ? fl : 1.) * max(tr, .4);
  float gt = 1. - .6 * gk;
  vec3 grey = vec3(dot(col, vec3(.3, .5, .2)));
  vec3 gc = c * gt + mix(grey, col, .7) * .2 * gk;
  gt *= tr;
  if (ghost > .995) {
    c = gc;
    tr = gt;
    return;
  }
  float reach = smoothstep(A.z, .6 * A.z, x);
  float vis = max(tr, .55);
  float over = 1.;
  gPh = T + dot(P, vec3(.31, .17, .23));
  gA = a;
  gO = A.w;
  // Select the drifter window and animate the bell's swing and cracks.
  gV = 0.;
  if (ty == 0) {
    gV = floor(3. * a + .5);
    a = 0.;
  }
  gS = .07 * sin(1.7 * gPh) + .42 * a * a * sin(9. * T);
  float crack = ty == 9 ? gO : 0.;
  float bare = 0.;
  gB = ty == 2 ? 1. - a : ty == 5 ? sat((C.g - .1) * 2.) : 0.;
  float hurt = ty == 5 ? sat((C.b - .12) * 1.2) : ty == 7 ? a : 0.;
  // The lens widens the second-form eye along its projected tangent.
  float squeezeWide = 1.;
  if (ty == 5) {
    squeezeWide = length(Q);
    Q /= squeezeWide;
    vec3 squeezeAxis = normalize(L - Q * dot(L, Q) + .00001);
    m = squeezeWide * m - squeezeAxis * dot(m, squeezeAxis) * (squeezeWide - 1.);
    vec3 squeezedD = squeezeWide * d - squeezeAxis * dot(d, squeezeAxis) * (squeezeWide - 1.);
    d = squeezedD / length(squeezedD);
    px *= .5 + .5 * squeezeWide;
    m -= d * dot(m, d);
    size /= squeezeWide;
    x = length(m);
  }
  if (ty == 5 && gO > 2.) {
    bare = gO - 3. + .001;
    gO = 1.;
    vis = mix(tr, max(tr, .6), smoothstep(.04, .2, tr));
    over = vis;
  }
  float kin = ty == 5 || ty == 9 ? 0. : gO;
  if (ty == 5 && bare == 0.) joints();
  vec3 light = vec3(1., .72, .42) * (.7 + .5 * Heat);
  vec3 white = vec3(1.);

  if (bare > 0. && fl <= 0.) {
    // Trace the seraph's exposed eye in its wide local frame.
    vec3 zz = Q;
    vec3 xx = normalize(cross(vec3(0., 1., 0.), zz));
    vec3 yy = cross(zz, xx);
    mat3 M = transpose(mat3(xx, yy, zz));
    vec4 s = eyeForm(M * m, M * d, M * L, px, a, bare, hurt, add);
    al = s.a;
    body = s.rgb / max(al, .001);
    halo = .85;
  } else if (ty != 8 && fl <= 0.) {
    // Build the local frame.
    vec3 xx;
    vec3 yy;
    vec3 zz;
    if (ty == 4) {
      yy = -Q;
      xx = normalize(cross(yy, V));
      zz = cross(xx, yy);
    } else if (ty == 3) {
      zz = normalize(.62 * Q + .8 * V);
      xx = normalize(cross(vec3(0., 1., 0.), zz));
      yy = cross(zz, xx);
    } else if (ty == 11) {
      float dQ = dot(Q, V);
      yy = normalize(V * (dQ * .85) - Q + vec3(0., .001, 0.));
      xx = normalize(cross(yy, V));
      zz = cross(xx, yy);
    } else {
      zz = Q;
      xx = normalize(cross(vec3(0., 1., 0.), zz));
      yy = cross(zz, xx);
    }
    mat3 M = transpose(mat3(xx, yy, zz));
    vec3 ro = M * m;
    vec3 rd = M * d;
    vec3 Lh = M * L;
    float Rb = ty == 5 ? 2.3 : ty == 4 ? 1.95 : ty == 6 ? 1.42 : ty == 7 ? 1.75 : ty == 0 ? 1.18 : ty == 3 ? 1.3 : ty == 9 ? 1.42 : ty == 10 ? 1.3 : ty == 11 ? 1.35 : 1.5;
    float b = dot(ro, rd);
    float q = Rb * Rb - dot(ro, ro) + b * b;
    // Clip the feather's distant back side before marching its thin blade.
    if (ty == 11) {
      float s1 = clamp((ro.y - b * rd.y) / max(1. - rd.y * rd.y, .02), -1.3, 1.);
      vec3 g = ro - vec3(0., s1, 0.);
      g -= rd * dot(g, rd);
      if (dot(g, g) > .24) q = -1.;
    }
    if (q > 0.) {
      q = sqrt(q);
      float t = max(-b - q, dot(M * (E - P) / size - ro, rd) + .02);
      float tm = q - b;
      float best = 1000.;
      float bt = t;
      vec4 hb = vec4(1000., 0., 0., 0.);
      vec4 h;
      float e = ty == 5 ? px + .004 + .005 * gA : .4 * px + .002;
      int n = ty == 5 ? (gO < 1. ? 25 : gA > .02 ? 20 : 19) : ty == 11 ? 16 : int(mix(36., 18., smoothstep(.012, .045, px)));
      if (ty == 5 && gO >= 1. && abs(rd.z) > .2) {
        t = max(t, (.5 + .45 * gA - ro.z) / rd.z);
        if (rd.z < 0.) tm = min(tm, (-.62 - ro.z) / rd.z);
      }
      bool seraph = ty == 5;
      float t2 = 1. - smoothstep(.214, 1., gO);
      float up = .36 + .5 * t2;
      float wide = .24 * gA + .1 * t2;
      if (seraph && gO >= 1.) {
        vec3 r2 = ro + vec3(0., 0., .02);
        float b2 = dot(r2, rd);
        float g = b2 * b2 - dot(r2, r2) + .09;
        if (g > .03 && -b2 - sqrt(g) > t) {
          n = 1;
          t = -b2 - sqrt(g);
        }
      }
      // One march samples the surface and its two finite-difference slopes.
      float ee = .004 + .35 * px;
      vec3 n1 = normalize(cross(rd, vec3(0., 1., .02)));
      vec3 n2 = cross(n1, rd);
      vec2 gg = vec2(0.);
      int look = 0;
      for (int i = 0; i < n + 2; i++) {
        vec3 at;
        if (look == 0) {
          at = ro + rd * t;
        } else {
          at = ro + rd * bt + (look == 1 ? n1 : n2) * ee;
        }
        if (look == 0 && seraph) {
          float f = at.z - up - wide * dot(at.xy, at.xy);
          if (f > .06) {
            t += .8 * f;
            if (t > tm) break;
            continue;
          }
        }
        h = map(ty, at);
        if (look == 1) {
          gg.x = h.x - best;
          look = 2;
          continue;
        }
        if (look == 2) {
          gg.y = h.x - best;
          break;
        }
        if (h.x < best && h.y > 0.) {
          best = h.x;
          bt = t;
          hb = h;
        }
        if ((h.x < e && h.y > 0.) || t > tm || i >= n - 1) {
          if (best > e + 1.1 * px || (hb.y > 6.5 && hb.y < 7.5)) break;
          look = 1;
          continue;
        }
        float factor = .72;
        if (ty == 5) {
          if (gO < 1.) {
            factor = .85;
          } else {
            float near = length(ro.xy + rd.xy * t) < .95 ? 1. : .74;
            factor = mix(1.05, near, min(2. * gA, 1.));
          }
        }
        if (ty == 11) factor = .95;
        t += max(h.x * factor, e);
      }
      gg = clamp(gg / ee, -1., 1.);
      al = 1. - smoothstep(e, e + 1.1 * px, best);

      if (al > .003) {
        vec3 p = ro + rd * bt;
        h = hb;
        vec3 N;
        if (h.y > 6.5 && h.y < 7.5) {
          N = normalize(p + vec3(0., 0., .02));
        } else {
          N = normalize(n1 * gg.x + n2 * gg.y - rd * sqrt(max(1. - dot(gg, gg), .0004)));
        }
        float nv = sat(-dot(N, rd));
        float fr = (1. - nv) * (1. - nv) * (1. - nv);
        float dl = sat(.6 * dot(N, Lh) + .4);
        float thru = .5 + .5 * dot(rd, Lh);
        vec3 R0 = reflect(rd, N);
        int mt = int(h.y + .5);
        float key = pow(sat(dot(R0, normalize(vec3(-.35, .75, .55)))), 14.);
        float hot = pow(sat(dot(R0, Lh)), 9.);
        float env = n3(3. * R0 + 2.);
        if (ty == 0) light *= 1.9;
        if (ty == 9 || ty == 10) light *= 1.6;
        vec3 gilt = vec3(1., .47, .1) * (.015 + .3 * dl * dl * light + .55 * env * env * sat(.7 * R0.y + .35) + 1.9 * hot * light) + vec3(1., .8, .5) * (1.5 * key + .3 * fr);
        if (ty == 0) {
          bool rin = mt == 1 && length(p) < .86;
          float far = rin ? .95 * smoothstep(.014, .026, px) : .62 * smoothstep(.022, .045, px);
          gilt = gilt * (1. - far) * (1. - .5 * far) + ((col * (rin ? .8 : 1.5) + .03) * (.3 + .9 * dl) + vec3(1., .8, .5) * key * .5) * far;
        }

        if (mt == 1) {
          body = gilt;
        } else if (mt == 2) {
          float code = floor(h.w);
          float v = fract(h.w);
          float au = abs(h.z);
          float sd = step(0., h.z);
          float row = step(9.5, mod(code, 20.));
          float fine = smoothstep(.09, .02, px);
          float s1 = v * (row > .5 ? 4. : 6.) + hash1(code) - .35 * au;
          float ce = floor(s1);
          float f = abs(fract(s1) - .5);
          float hs = h3(vec3(ce + .5 * sd, code, 2.));
          float ld = mix(.82, smoothstep(.5, .44, f) * smoothstep(1.02, .84, au) * smoothstep(.04, .13, au), fine);
          float barb = .75 + .35 * sin(v * (row > .5 ? 40. : 70.) - 7. * au) * fine;
          vec3 g = col;
          vec3 g2 = col;
          if (ty == 2) {
            g = mix(vec3(.012, .07, .9), vec3(.03, .2, 1.), hs);
            g2 = vec3(.05, .28, 1.);
            if (row > .5) {
              g = mix(vec3(.02, .16, 1.), vec3(.1, .4, 1.), hs);
              g2 = vec3(1., .72, .3);
            }
          } else if (ty == 7) {
            g = mix(col, 1.7 * col + .02, hs);
            g2 = mix(1.6 * col, vec3(1., .9, .74), .6);
            if (row > .5) g2 = vec3(1., .82, .5);
          } else if (ty == 4) {
            float hy = p.y - .4 + .12 * hs;
            g = mix(vec3(2.6, 1.3, .9), vec3(1.1, .03, .4), smoothstep(-.8, -.42, hy));
            g = mix(g, vec3(.42, .02, .8), smoothstep(-.32, .4, hy));
            g2 = mix(g, vec3(.9, .25, 1.), .5);
          } else if (ty == 11) {
            // Seraph feathers burn blue at their roots and violet at their tips.
            g = mix(vec3(.3, .5, 1.), vec3(.02, .06, 1.), smoothstep(0., .4, v + .25 * hs));
            g2 = vec3(.4, .03, .9);
          } else if (code < 200.) {
            g = mix(vec3(1., .2, .015), vec3(1., .05, .02), hs);
            g2 = vec3(1., .6, .16);
          } else {
            g = row > .5 ? mix(vec3(.75, 0., .02), vec3(1., .05, .02), hs)
              : gO < 3. ? mix(vec3(.62, 0., .02), vec3(.34, 0., .03), hs)
                : mix(vec3(.5, 0., .03), vec3(.16, 0., .14), hs);
            g2 = row > .5 ? vec3(1., .28, .04)
              : gO < 3. ? vec3(1., .34, .03)
                : mix(vec3(.05, .07, .9), vec3(.05, .10, 1.1), 1. - min(gO, 1.));
          }
          g = mix(g, g2, smoothstep(ty == 2 ? .35 : .5, 1., v));
          float ao = row > .5 ? mix(.45, 1.1, smoothstep(0., .5, v)) : mix(.12, 1.15, smoothstep(.12, .72, v));
          if (code >= 100. && code < 200.) ao = 1.;
          float wash = ao * (.55 + .8 * n3(vec3(3. * h.z + code, 14. * v, 2.)));
          float strength;
          if (ty == 5) {
            float X = code < 200. ? .62 * mix(.35, 1.3, v) : .46 * mix(1.5, .6, smoothstep(.25, .8, v)) * (1. + 1.3 * (1. - min(gO, 1.)));
            if (code >= 200. && gO < 3.) X *= 1.5;
            strength = X * (1. - .45 * a);
          } else if (ty == 2) {
            strength = 1.05;
          } else if (ty == 7) {
            strength = 1.;
          } else if (ty == 11) {
            strength = 2.1;
          } else {
            strength = .85;
          }
          body = g * ld * barb * wash * (.3 + .55 * hs + thru * thru + .4 * dl) * strength + g * fr * .5;
          if (ty == 4) body += vec3(1., .06, .4) * (.34 * smoothstep(.7, .98, au) + .2 * smoothstep(.12, .03, au)) * fine;
          if (ty == 2) body += vec3(1., .56, .16) * .55 * smoothstep(.8, .97, au) * fine;
          body += gilt * smoothstep(.13, .05, au) * fine * (ty == 5 ? .22 : ty == 4 ? 0. : .7) + vec3(1., .9, .75) * key * (ty == 5 ? .05 : .07);
          if (ty == 11) {
            // A feather's edge glows blue before its tip chars away.
            float ch = v - .8 + .3 * (n3(vec3(3. * h.z, 7. * v - 1.5 * T, 4.)) - .5);
            body = body * (1. - .93 * smoothstep(-.02, .06, ch)) + vec3(.8, .7, 1.) * exp(-400. * ch * ch) * 2.4;
            body += vec3(1., .8, .6) * smoothstep(.72, 1., au) * 1.1;
          }
          if (ty == 5 && gB > 0. && code >= 100.) {
            float ch = v - 1.05 + gB * (.2 + .45 * hs) + .35 * (n3(vec3(2. * h.z + code, 7. * v - .5 * T, 4.)) - .5);
            body *= 1. - .93 * smoothstep(-.02, .06, ch);
            body += vec3(1., .3, .03) * exp(-900. * ch * ch) * gB * 3.2 * (.5 + n3(vec3(9. * p.x, 9. * p.y, 3. * T)));
          }
          if (ty == 5 && code >= 200.) {
            float vc = row > .5 ? .8 : .84;
            float Lr = row > .5 ? .78 : 1.35;
            vec2 o1 = vec2(.088 * h.z, (v - vc) * Lr);
            float ed = length(o1 * vec2(1.25, 1.));
            float op = sat((gO - .78 - .5 * hash1(3. * code + floor(p.x + 9.))) * 6.);
            float lid = .07 * op - abs(o1.x) - 6. * o1.y * o1.y;
            float in1 = smoothstep(-.5 * px, .5 * px + .004, lid);
            vec3 ey = mix(vec3(1., .6, .16), vec3(1., .05, .01), smoothstep(.03, .062, ed)) * 1.9;
            ey = mix(ey, vec3(0.), smoothstep(.036, .028, ed));
            ey *= 1. - .93 * smoothstep(.055, .075, ed);
            body = mix(body * (1. - .75 * op * smoothstep(.13, .07, ed)), ey * (1. + 1.3 * a), in1 * op);
          }
        } else if (mt == 3) {
          float look = ty == 5 ? gO : 1.;
          float j = h3(vec3(h.w, 2., 5.));
          float wv = .8 + .42 * abs(2. * fract((h.w - 30.) / 20. + .25) - 1.);
          float m2 = ty == 5 ? smoothstep(wv + .05, wv + .3, look) : 1.;
          vec3 to = normalize(mix(vec3(.9 * sin(40. * j + .7 * T), .8 * cos(31. * j + .5 * T), .55), vec3(0., 0., 1.), m2));
          vec3 ir = ty == 0 ? vec3(0., .95, .3) : ty == 2 ? vec3(.5, .85, 1.) : mix(vec3(1., .3, .02), vec3(1., .04, .02), hash1(h.w));
          vec3 lidc = vec3(0.);
          float lid = 1.;
          if (ty == 5) {
            vec2 er = normalize(p.xy + vec2(.0001));
            float l = abs(dot(N.xy, er));
            float tt = dot(N.xy, vec2(-er.y, er.x));
            float op = smoothstep(wv, wv + .2, look);
            lid = smoothstep(-.06 - 4. * px, .06 + 4. * px, .46 * op * (1. - 1.05 * tt * tt) - l);
            lidc = vec3(.09, .026, .008) * (.12 + .9 * dl * dl) + vec3(1., .5, .16) * (2.6 * pow(sat(dot(R0, normalize(vec3(-.35, .75, .55)))), 60.) + .5 * smoothstep(.09, .02, l) * (1. - op) + .35 * fr);
          }
          float wide1 = ty == 5 ? .36 - .12 * a : .38;
          body = eyeball(N, to, ir * (1.1 + .6 * a), 6. * px, wide1) * (.75 + .5 * dl) + white * key * key * key * key * key * 1.6;
          body = mix(lidc, body, lid);
        } else if (mt == 5) {
          float pu = .5 + .5 * sin(5.5 * gPh);
          vec3 q3 = 2.6 * N;
          float v1 = abs(2. * n3(q3 + .8 * n3(2. * q3)) - 1.);
          float v2 = abs(2. * n3(2.2 * q3 + 7.) - 1.);
          float cr = 1.5 * pow(1. - min(1., 1.5 * v1), 8.) + .5 * pow(1. - min(1., 1.6 * v2), 8.);
          float hol = smoothstep(.12, .2, length(vec2(fract(1.4324 * h.z) - .5, (h.w + .02 - .3) * 1.5)));
          float low = smoothstep(.1, -.5, h.w);
          cr += low * .5 * n3(3. * q3 + vec3(0., -.8 * gPh, 0.));
          cr += 1.4 * (1. - hol);
          body = vec3(.05, .035, .03) * 2. * dl * light + vec3(1., .5, .2) * key * .35 + mix(vec3(1., .07, .005), vec3(1., .62, .14), sat(.75 * cr)) * cr * (1.5 + 2.6 * pu) + vec3(1., .14, .02) * fr * (.6 + .8 * pu);
        } else if (mt == 6) {
          // Four distinct leaded windows fill the drifter's gilded rim.
          float r = length(vec2(h.z, h.w));
          float an = atan(h.w, h.z);
          float fold = gV < .5 ? 8. : gV < 1.5 ? 6. : gV < 2.5 ? 16. : 10.;
          float n8 = an / TAU * fold + (gV > 2.5 ? r * fold * 1.5 / TAU : 0.);
          float id = floor(n8);
          float f = (fract(n8) - .5) * TAU / fold * r;
          float w = 3.1416 / fold * r;
          float D1 = min(w - .016 - abs(f), r - .25);
          vec3 g;
          float deep = .6 * smoothstep(.6, .2, r);
          if (gV > 2.5) {
            D1 = min(w - .016 - abs(f), r - .25);
            g = mod(id, 2.) < .5 ? vec3(.02, .85, .3) : vec3(.3, 1., .12);
            deep = .5 * smoothstep(.9, .3, r);
          } else if (gV > 1.5) {
            bool point = h.w > 15.;
            D1 = point ? min(abs(h.z) - .012, abs(h.w - 20.62) - .012) : min(w - .012 - abs(f), abs(r - .47) - .014);
            g = point ? vec3(.12, 1., .42) : r < .47 ? vec3(0., .8, .36) : vec3(0., .3, .16);
            deep = point ? .5 : .3;
          } else if (gV > .5) {
            float rl = length(vec2(h.z, h.w - 10.));
            bool lobe = h.w > 5.;
            float pet = .19 - length(vec2(f, r - .34) * vec2(1., .8));
            D1 = lobe ? min(abs(rl - .13) - .01, .25 - rl) : abs(pet) - .012;
            g = lobe ? rl < .13 ? vec3(.5, 1., .2) : vec3(0., .85, .3) : pet > 0. ? vec3(.02, 1., .42) : vec3(0., .4, .2);
            deep = .45;
          } else {
            D1 = min(min(w - .02 - abs(f), abs(r - .47) - .014), min(r - .26, .66 - r));
            g = mix(vec3(0., .62, .12), vec3(.02, 1., .5), fract(.37 * id + .5 * step(.42, r)));
          }
          float ed = mix(.85, smoothstep(0., .02 + px, D1), smoothstep(.06, .015, px));
          body = g * (ed * (.35 + .75 * thru) * (.5 + 1.1 * pow(n3(vec3(7. * h.z, 7. * h.w, 1.)), 1.5) + deep) + .02) + gilt * .25 * (1. - ed) + white * key * .6;
        } else if (mt == 7) {
          float ct = clamp(N.z, -1., 1.);
          float th = acos(ct);
          float an = atan(N.y, N.x);
          float pu = .42 + .3 * a + .02 * sin(2.3 * T);
          float z1 = sat((th - pu) / (1.12 - pu));
          float f1 = n3(vec3(9. * cos(an), 9. * sin(an), 2.5 * z1 - T * (.5 + 1.6 * a)));
          float f2 = n3(vec3(31. * cos(an), 31. * sin(an), 1.5 * z1 + .25 * T));
          float th1 = (1. - abs(2. * f2 - 1.)) * (1. - abs(2. * f2 - 1.)) * (1. - abs(2. * f2 - 1.));
          vec3 g = mix(vec3(1., .82, .46), vec3(1., .22, .02), smoothstep(0., .4, z1));
          g = mix(g, vec3(.65, 0., .02), smoothstep(.4, .95, z1));
          body = g * (1.7 * exp(-7. * z1) + (.08 + f1 * f1 + 1.5 * th1 * f1) * (1. - .75 * z1)) * (1. + 1.7 * a) * smoothstep(pu - .02, pu + .05, th) * smoothstep(1.16, 1.02, th);
          body += vec3(.5, .02, .02) * smoothstep(1.12, 1.4, th) * .25 + vec3(1., .8, .6) * pow(key, 16.) * .8 * (1. - a);
        } else if (mt == 8) {
          body = mix(vec3(1., .02, .3), vec3(1., .72, .5), smoothstep(-.35, -.95, h.z)) * (.35 + 3.4 * smoothstep(-.1, -1.15, h.z)) * (.75 + .5 * nv) * (.7 + .6 * n3(7. * p + vec3(0., -3. * T, 0.)));
        } else if (mt == 9) {
          body = mix(vec3(1., .5, .12), vec3(1., .86, .6), nv) * (h.z > .5 ? 1.1 : 1.9);
        } else if (mt == 10) {
          vec2 g = abs(fract(vec2(p.x + .7 * p.y, p.x - .7 * p.y) * 2.4) - .5);
          body = mix(vec3(.002, .002, .006), .022 * col + vec3(.006, .006, .022), smoothstep(0., .05 + 2. * px, min(g.x, g.y))) + col * .07 * exp(-2.6 * (p.x * p.x + p.y * p.y));
        } else if (mt == 11) {
          float ks = floor(h.w);
          float ld = mix(.9, smoothstep(.012, .026 + px, h.w - ks), smoothstep(.05, .015, px));
          float nz = .55 + .9 * n3(5. * p + ks);
          vec3 g = col * (.6 + .8 * h.z);
          if (ks < .5) {
            g = mix(mix(vec3(1., .8, .32), vec3(1., .34, .02), smoothstep(.08, .55, h.z)), vec3(1., .03, .03), smoothstep(.5, 1., h.z));
          } else if (ks > 1.5) {
            g = mix(vec3(.02, .09, 1.), vec3(.35, .6, 1.), h.z);
          }
          body = g * ld * nz * (.35 + .5 * dl + .55 * thru) + gilt * .5 * (1. - ld) + (vec3(1., .85, .6) * .4 + .6 * g) * (.8 * key + .5 * fr);
          if (h.w > 2.5) {
            float r = h.z;
            float an = atan(p.y + .08, p.x);
            float fc = abs(fract(an / TAU * 12. + .5) - .5);
            body = mix(vec3(.75, .88, 1.), white, fr) * (.14 + .5 * pow(n3(4. * R0), 2.) + .25 * smoothstep(.02, 0., fc * r)) + white * (1.6 * key + .5 * fr);
            body = mix(body, mix(vec3(1., .5, .08), vec3(1., .9, .6), smoothstep(.27, .15, r)) * (1.3 + .5 * sin(24. * an)), smoothstep(.29 + px, .27, r));
            body *= 1. - .97 * smoothstep(.125 + px, .115, r);
            body += white * smoothstep(.06, .03, length(p.xy - vec2(-.1, .05)));
          }
        } else if (h.y > 12.2 && mt != 14) {
          // Bronze, patina, arcade windows, and lit cracks shape the bell.
          float u = h.w;
          bool inside = h.y < 12.8;
          float ax = (fract(h.z / TAU * 14. + .5) - .5) * TAU / 14.;
          float rr = .47 + .1 * u;
          float hi = smoothstep(.045, .012, px);
          float D = arch(ax * rr, (.6 - u) * 1.55, .085, .44, .16);
          float line = smoothstep(.012 + px, 0., abs(D - .012)) + smoothstep(.01 + px, 0., abs(ax * rr)) * step(0., D);
          vec2 ro1 = vec2((fract(h.z / TAU * 22.) - .5) * TAU / 22. * .72, (u - .82) * 1.55);
          float rs = length(ro1);
          float an = atan(ro1.y, ro1.x);
          line += smoothstep(.01 + px, 0., abs(rs - .055 - .012 * cos(4. * an))) + smoothstep(.02 + px, 0., rs);
          float bands = smoothstep(.026, .012, min(min(abs(u - .2), abs(u - .27)), min(abs(u - .66), abs(u - .72)))) + smoothstep(.9, .925, u) + smoothstep(.12, .06, u);
          float patina = n3(vec3(5. * sin(h.z), 9. * u, 5. * cos(h.z)));
          vec3 bronze = vec3(.5, .15, .03) * (.02 + .5 * dl * dl * light + .7 * env * env * sat(.7 * R0.y + .4) + 1.1 * hot * light) + vec3(1., .66, .34) * (key + .3 * fr);
          bronze = mix(bronze, bronze * vec3(.25, .75, .6) + vec3(.004, .02, .014), .7 * smoothstep(.45, .8, patina));
          body = mix(bronze * mix(1., .55 + .9 * step(0., D), .5 * hi), gilt * 1.15 + vec3(.05, .02, .003), sat(sat(line) * hi + bands));
          if (D > .02 && u > .3 && u < .66) body = mix(body, vec3(.012, .03, .1) + vec3(.02, .09, .6) * (.4 + 1.6 * a) * smoothstep(.02, .05, D), .85 * hi);
          if (inside) body = vec3(.05, .016, .004) * (.3 + dl) + vec3(1., .5, .14) * .5 * (crack + .6 * a);
          float cr = 0.;
          float gw = 0.;
          for (int i = 0; i < 4; i++) {
            float f = float(i);
            float on = sat(4.6 * crack - .95 * f);
            if (on <= 0.) break;
            float c0 = i == 0 ? .22 : i == 1 ? -.5 : i == 2 ? 1.05 : -1.25;
            float top = mix(1., i == 0 ? .1 : .3 + .12 * f, on);
            float z1 = 9. * u + 3. * f;
            float zig = (abs(fract(z1) - .5) - .25) * .26 + (abs(fract(2.7 * z1 + .3) - .5) - .25) * .13;
            float w = (.006 + .034 * on * smoothstep(top, 1.05, u)) * smoothstep(top - .02, top + .1, u);
            float dx = abs(h.z - c0 - zig - .25 * (u - 1.) * (f - 1.)) * (rr + .3 * u * u * u) - w;
            float live = smoothstep(top - .02, top + .05, u);
            cr = max(cr, smoothstep(.006 + px, -.3 * px, dx) * live);
            gw += exp(-14. * max(dx, 0.)) * live * on;
          }
          float pul = .8 + .2 * sin(9. * T) + 1.4 * a;
          body = body * (1. + .9 * a) + vec3(1., .4, .08) * gw * .6 * pul;
          body *= 1. - .8 * smoothstep(0., .5, gw) * (1. - cr) * smoothstep(.55, .95, gw);
          body = mix(body, vec3(1., .8, .46) * 4.4 * pul, cr);
        } else if (mt == 14) {
          // Facets catch light through the cut jewel's ruby core.
          vec3 in1 = p + refract(rd, N, .6) * .55;
          float a8 = atan(in1.z, in1.x) / TAU * 8. + 100.;
          float tri = 1. - 2. * abs(fract(a8) - .5);
          float f1 = hash1(floor(a8) + 7. * step(0., in1.y) + 3. * h.z);
          float cut2 = .3 + .42 * tri - abs(in1.y);
          body = mix(col * vec3(.16, .1, .3), col * (.5 + .7 * f1), smoothstep(-px, px, cut2)) * (.55 + .5 * thru + .6 * dl);
          body += col * vec3(1.5, 1., 1.) * exp(-9. * dot(in1, in1)) + vec3(1., .3, .2) * .5 * smoothstep(.03 + px, 0., abs(cut2));
          body *= .5 + hash1(h.z + 5. * step(0., h.w));
          body = mix(body, gilt, smoothstep(.05 + px, .05, abs(h.w)));
          body += vec3(1., .8, .72) * (.6 * key + .14 * fr);
          float tw = pow(.5 + .5 * sin(2.3 * T + 9. * f1), 24.);
          body += vec3(1., .9, .85) * tw * step(.55, f1) * 1.4;
        } else if (mt == 12) {
          float ld = smoothstep(.06, .1 + 2. * px, abs(fract(1.5 * h.z + .5) - .5)) * smoothstep(.02, .05, abs(fract(4. * h.w) - .5));
          body = mix(vec3(.01), col * (.55 + 1.1 * thru * thru + .5 * dl), mix(.85, ld, smoothstep(.05, .015, px))) + gilt * .12 + white * key * .5;
        }

        if (ty == 4) body *= .97 * smoothstep(1., .93, a) + .03;
        body = body * (1. + hurt) + vec3(1., ty == 5 ? .24 : .05, .03) * hurt * (.1 + (ty == 5 ? .15 : 1.6) * fr);
        if (ty == 5 && gO < 1.) {
          float in1 = exp(-15. * (p.x * p.x + p.y * p.y)) * (1. - gO) * (.3 + 1.6 * a) * (.5 + .5 * thru);
          body += (3.2 * body + vec3(1., .42, .1) * dot(body, vec3(1., .6, .4)) * 1.6) * in1;
        }
        if (kin > 0.) {
          float fr1 = .3 + 1.5 * (1. - kin);
          float q1 = length(p) - fr1;
          body = body * smoothstep(.12, -.18, q1) + vec3(1., .6, .2) * 1.7 * exp(-110. * q1 * q1) * kin;
        }
      }

      if (al < 1.) {
        float ol = smoothstep((ty == 5 ? .045 : .13) + 2. * px, .01, best) * (1. - al) * (ty == 3 ? .25 : .8);
        c *= 1. - ol * vis;
        tr *= 1. - .9 * ol;
      }
    }

    // Let the thrown feather's own path carry its glow.
    if (ty == 11) {
      vec3 ax = normalize(V * (dot(Q, V) * .85) - Q + vec3(0., .001, 0.));
      float du = dot(d, ax);
      float t = clamp(dot(m, ax) / max(1. - du * du, .05), -.9, 2.8);
      vec3 g = m - ax * t;
      g -= d * dot(g, d);
      float r2 = length(g);
      float wd = .1 + .24 * smoothstep(-.9, .8, t) * smoothstep(3.2, .9, t);
      float core = exp(-r2 * r2 / (wd * wd));
      if (core > .02) {
        float fm = n3(4. * g + ax * (1.6 * t - 6. * T));
        float f2 = n3(10. * g + ax * (3. * t - 9. * T));
        add += mix(vec3(.45, .55, 1.), vec3(.3, .02, .9), smoothstep(0., 1.6, t)) * core * (.08 + 3. * fm * fm * f2) * smoothstep(2.4, 1.3, t) * (1. - .8 * al);
      }
      add += vec3(.12, .2, 1.) * exp(-3. * max(x - .5, 0.)) * .16 * (1. - al);
      halo = .8;
    // Give each ringing bell a warm corona.
    } else if (ty == 9) {
      float ring = sin(24. * x - 26. * T);
      add += vec3(1., .5, .14) * exp(-3. * max(x - .8, 0.)) * (.1 + .5 * a + .3 * crack) * (1. - al);
      add += vec3(1., .62, .25) * a * .3 * smoothstep(.2, 1., ring) * exp(-2.5 * max(x - .9, 0.)) * (1. - al);
      halo = .7;
    // Give the cut jewel a quiet internal glow.
    } else if (ty == 10) {
      add += col * exp(-4. * max(x - .6, 0.)) * .16 * (1. - al);
    } else if (ty == 0) {
      add += col * exp(-4. * max(x - .6, 0.)) * mix(.2, .28, smoothstep(.02, .045, px)) * (1. - al);
    } else if (ty == 6) {
      add += col * exp(-3. * max(x - .7, 0.)) * .16 * (1. - al);
    } else if (ty == 7) {
      add += mix(col, vec3(1., .3, .1), hurt) * exp(-2.4 * max(x - .4, 0.)) * (.34 + hurt) * (1. - al) * mix(1., .12, smoothstep(.012, .003, px));
    } else if (ty == 1) {
      float s = sin(5.5 * gPh);
      add += vec3(1., .22, .03) * exp(-3.6 * max(x - .6, 0.)) * (.16 + .22 * s * s) * (1. - al);
    } else if (ty == 2) {
      add += col * exp(-3. * max(x - .5, 0.)) * .12 * (1. - al);
    } else if (ty == 3) {
      vec3 ax = -Q;
      float du = dot(d, ax);
      float t = clamp(dot(m, ax) / max(1. - du * du, .05), 0., 4.7);
      vec3 g = m - ax * t;
      g -= d * dot(g, d);
      float sg = dot(g, normalize(cross(ax, d)));
      float w = .74 * exp(-.22 * t);
      float edge = (abs(sg) - .82 * w) / (.13 + .02 * t);
      float sh = .9 * exp(-edge * edge) + .35 * exp(-1.2 * sg * sg / (w * w));
      float comb = .35 + 1.1 * pow(n3(vec3(9. * sg / w, .7 * t - 5. * T, 3.)), 2.) + .5 * pow(n3(vec3(23. * sg / w, .3 * t - 3. * T, 8.)), 3.);
      add += mix(vec3(1., .84, .55), vec3(1., .3, .05), sat(.24 * t)) * sh * comb * exp(-.42 * t) * 1.35 * (1. - .7 * al) * sat(3. * t) + vec3(1., .8, .5) * exp(-7. * abs(x - .74)) * .35 * (1. - al);
      halo = .25;
    } else if (ty == 4) {
      vec3 ax = -Q;
      float du = dot(d, ax);
      float t = clamp(dot(m, ax) / max(1. - du * du, .05), -.75, 2.7);
      vec3 g = m - ax * t;
      t -= .4;
      g -= d * dot(g, d);
      float r2 = length(g);
      float wd = .06 + .13 * smoothstep(-1.15, .3, t);
      wd *= 1. - .85 * smoothstep(.5, 3.1, t);
      float fm = n3(5. * g + ax * (1.7 * t - 6. * T));
      float f2 = n3(11. * g + ax * (3. * t - 9. * T));
      vec3 flame = mix(mix(vec3(1., .75, .5), vec3(1., .08, .4), smoothstep(-1.1, .1, t)), vec3(.5, 0., .75), smoothstep(.6, 2.8, t));
      add += flame * exp(-r2 * r2 / (wd * wd)) * (.06 + 2.6 * fm * fm * f2) * 1.1 * smoothstep(3.1, 1.2, t) * (1. - .9 * al) + vec3(1., .6, .45) * exp(-26. * dot(m - .68 * Q, m - .68 * Q)) * (1. + .7 * a) * .5 * (1. - .6 * al);
      halo = .4;
    } else if (ty == 5) {
      float cor = n3(2. * m + vec3(0., .5 * T, 0.));
      add += vec3(1., .06, .05) * exp(-2.6 * max(x - .3, 0.)) * (.05 + .22 * cor * cor) * (1. + .5 * a + 2. * gB + 4. * hurt) * (1. - al);
      add += vec3(1., .34, .06) * exp(-3.4 * max(x - .55, 0.)) * .30 * (1. - min(gO, 1.)) * (1. - al);
      halo = mix(.8, .9, min(gO, 1.));
    }
  } else if (ty == 8) {
    // Bolts remain bright while all other paths enter the breakup branch.
    al = cover(.6 - x, 2. * px) * .9;
    body = mix(white, col, .3) * 6.;
    add += col * exp(-3.2 * max(x - .5, 0.)) * 1.2 * (1. - al);
    halo = 0.;
  }

  if (fl > 0.) {
    float g = 1. - fl;
    float z1 = 1000.;
    float out1 = 1. - pow(1. - g, 2.4);
    float sa = 0.;
    vec3 sb = vec3(0.);
    bool fea = ty == 2 || ty == 4 || ty == 5 || ty == 7 || ty == 11;
    vec3 eye = (E - P) / size;
    float close = smoothstep(.014, .005, px);
    int pieces = x > A.z ? 0 : ty == 5 ? 36 : px > .008 ? 14 : 20;
    for (int i = 0; i < pieces; i++) {
      float n = float(i);
      vec3 r = h33(vec3(n, 3. * P.x, float(ty)));
      vec3 r2 = fract(r * vec3(17.3, 23.1, 31.7));
      float sz = (bare > 0. ? .07 + .15 * r.y : ty == 5 ? .13 + .3 * r.y : .22 + .28 * r.y) * (1. - .45 * g);
      vec3 ce = normalize(r - .5 + .001) * (.3 + .35 * r2.y + (.4 + 1.2 * r2.x) * out1) + L * g * g * (.6 + 1.1 * r2.z);
      vec3 w = ce - m;
      w -= d * dot(w, d);
      if (dot(w, w) > 1.8 * sz * sz) continue;
      vec3 nn = normalize(vec3(sin(50. * r.y + 7. * g * (r.z + .4)), cos(40. * r.z + 6. * g), sin(30. * r.x + 5. * g)) + .001);
      float dn = dot(d, nn);
      if (abs(dn) < .06) dn = .06 * sign(dn + .00001);
      float t = dot(ce - m, nn) / dn;
      if (t > z1) continue;
      vec3 hh = m + d * t - ce;
      vec3 t1 = normalize(cross(nn, abs(nn.y) > .8 ? vec3(1., 0., 0.) : vec3(0., 1., 0.)));
      vec3 t2 = cross(nn, t1);
      vec2 s = vec2(dot(hh, t1), dot(hh, t2));
      float au = 0., e;
      if (fea) {
        float v = .45 * s.y / sz + .5;
        e = min(.3 * sz * sqrt(max(4. * v * (1. - v), 0.)) - abs(s.x), (1. - abs(2. * v - 1.)) * sz);
        au = smoothstep(.018 + px, 0., abs(s.x));
      } else if (ty == 3) {
        e = min(.13 * sz - abs(s.x), 1.2 * sz - abs(s.y));
      } else if (ty == 1) {
        s.x *= 1. + r.z;
        float q1 = atan(s.y, s.x) * .7958;
        e = .5 * sz - length(s) * cos((fract(q1) - .5) * 1.2566);
      } else {
        e = min(min(.5 * sz - .5 * s.y - abs(s.x), s.y + .8 * sz), 1.1 * sz - length(s));
      }
      float cv = smoothstep(-.4 * px, .6 * px, e) * smoothstep(.34, .17, sz / max(length(ce + hh - eye), .01));
      if (cv <= .02) continue;
      z1 = t;
      float gl = pow(abs(dot(reflect(d, nn), L)), 10.);
      float edge = smoothstep(.05 + px, 0., e);
      vec3 k0;
      if (ty == 1) {
        k0 = mix(vec3(1., .12, .01), vec3(1., .6, .15), r.z);
      } else if (r2.y > .78) {
        k0 = vec3(1., .55, .16);
      } else if (ty == 5) {
        k0 = r2.x > .55 ? vec3(.2, .03, .75) : vec3(1., .09, .05);
      } else if (ty == 9) {
        // Bell shards cool from firelit gold to bronze.
        k0 = mix(vec3(1., .42, .08), vec3(.8, .22, .04), r.z);
      } else if (ty == 6) {
        k0 = mix(col, vec3(1., .55, .16), .4);
      } else {
        k0 = col;
      }
      sb = pow(k0, vec3(1.5)) * (.45 + .8 * r.z + .55 * (s.x + s.y) / sz) * (1. + 1.4 * fl * fl) * (1. - .85 * (fea ? au : edge)) * (fea ? 1. - .3 * smoothstep(.05, .02, px) * (.5 + .5 * sin(34. * (s.y - abs(s.x)) / sz)) : 1.) + (vec3(1., .72, .4) * .3 + .7 * k0) * gl * 2.6;
      if (close > 0.) {
        float cut1 = fea ? abs(s.y - .9 * abs(s.x) - .5 * (r2.y - .5) * sz) : abs(2. * s.x * (r.x - .5) + .7 * s.y + .7 * (r.z - .5) * sz);
        float le = min(e - .012, cut1 * (fea ? 1. : 1.2));
        float ream = .62 + .8 * n3(vec3(34. * s.x + 6. * s.y, 5. * s.y, 60. * r.x));
        sb *= mix(1., ream * (.06 + .94 * smoothstep(.012, .022 + px, le)), close);
        sb += vec3(1., .66, .3) * .12 * close * smoothstep(.008 + px, 0., abs(e - .012));
      }
      sa = cv;
    }
    // Let the pupil consume the breaking eye before its shards disappear.
    float dark = 0.;
    if (bare > 0. && sa < .98) {
      float Re = .13 + .37 * smoothstep(0., .6, fl);
      vec3 xx = normalize(cross(vec3(0., 1., 0.), Q));
      mat3 M = transpose(mat3(xx, cross(Q, xx), Q));
      float eyeB = dot(m, d);
      float eyeG = Re * Re - dot(m, m) + eyeB * eyeB;
      if (eyeG > 0.) {
        vec4 eye1 = ball(M * m, M * d, -eyeB - sqrt(eyeG), Re, M * L, px, 1., 0., smoothstep(.95, .35, fl));
        float in1 = smoothstep(0., 3. * px, sqrt(eyeG)) * (1. - sa);
        sb = (sb * sa + eye1.rgb * in1) / max(sa + in1, .001);
        sa += in1;
        dark = in1;
      }
    }
    body = sb;
    al = max(sa * smoothstep(0., .16, fl), dark);
    float bl = exp(-x * (ty == 5 ? 4.4 : 3.4) * (1. + 2.5 * g));
    vec3 K = ty == 5 ? mix(vec3(1., .2, .02), vec3(1., .72, .3), bl) : mix(col, vec3(1., .8, .5), .15 + .55 * bl);
    add += K * bl * fl * fl * fl * 3.2 * (1. - dark);
    halo *= .6 * fl;
    if (bare > 0.) {
      float Rr = .13 + .37 * smoothstep(0., .6, fl);
      float q1 = (x - 1.07 * Rr) / (.05 * Rr + 1.5 * px);
      add += vec3(1., .72, .4) * 2.2 * exp(-q1 * q1) * smoothstep(.8, .4, fl);
    }
  }

  float sh = 1. - halo * smoothstep(1.7, .5, x) * reach;
  c *= mix(1., sh, .62 * over);
  c = mix(c, body, al * vis);
  tr *= (1. - al) * sh;
  c += add * reach * vis;
  if (ghost > 0.) {
    c = mix(c, gc, ghost);
    tr = mix(tr, gt, ghost);
  }
}
`;

export const FIGURES = [TOOLS, MAP, EYE, THING].join('\n');