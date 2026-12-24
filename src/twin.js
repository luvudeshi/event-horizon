export const HOUR = { open: .85, go: 2.1, merge: 16.1, end: 18.1 };
export const MASS = .62;

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const clamp01 = x => clamp(x, 0, 1);
const s01 = (a, b, t) => { const x = clamp01((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const D = HOUR.merge - HOUR.open;

// Rotate the orbit in place so the two holes fit a tall view.
export function turn(p, { n, k }, share = 1) {
  const angle = k * share, c = Math.cos(angle), s = Math.sin(angle), d = 1 - c;
  const x = p[0], y = p[1], z = p[2], nx = n[0], ny = n[1], nz = n[2];
  p[0] = x * c + (ny * z - nz * y) * s + nx * (nx * x + ny * y + nz * z) * d;
  p[1] = y * c + (nz * x - nx * z) * s + ny * (nx * x + ny * y + nz * z) * d;
  p[2] = z * c + (nx * y - ny * x) * s + nz * (nx * x + ny * y + nz * z) * d;
  return p;
}

export function orbit(f, a0, still = false, out = { p: [0, 0, 0], m: MASS, a: 1 }, roll = null) {
  const x = Math.max(0, f - HOUR.open), a = .04 + .96 * s01(0, 1.1, x);
  let radius, angle, height;
  if (still) {
    radius = 6.6;
    angle = a0 + .22 * x;
    height = 0;
  } else {
    const N = D + .4, left = Math.max(1e-4, 1 - x / N);
    radius = (6.6 + 1.2 * s01(0, 2, x)) * left ** .3;
    angle = a0 + .46 * N / .55 * (1 - left ** .55);
    height = .5 * (1 - s01(0, 4, x));
  }
  out.p[0] = Math.cos(angle) * radius;
  out.p[1] = height;
  out.p[2] = Math.sin(angle) * radius;
  out.m = MASS;
  out.a = a;
  if (roll) turn(out.p, roll, 1);
  return out;
}

const end = new Float64Array(3);
const J = new Float64Array(6);
const baseMiss = new Float64Array(3);
const oldMiss = new Float64Array(3);
const trial = new Float64Array(6);
const perturbed = new Float64Array(3);
const basisDir = new Float64Array(3);
const lastPlace = new Float64Array(3);
const lastDir = new Float64Array(3);
const lastJ = new Float64Array(6);
let lastKey = null, lastOk = false, basisReady = false;

function stepAt(r) {
  return r < 2.6 ? .045 + .165 * clamp01((r - 1) / 1.6) : clamp(.11 * r - .07, .2, r < 13 ? 1.5 : 3);
}

function follow(E, dx, dy, dz, Q, M, x, y, z) {
  let px = E[0], py = E[1], pz = E[2], vx = dx, vy = dy, vz = dz;
  let dp = 0, best = 1e9;
  const far = Math.hypot(x, y, z) + 1.5;
  end[0] = x - px; end[1] = y - py; end[2] = z - pz;
  for (let i = 0; i < 150; i++) {
    const qx = px - Q[0], qy = py - Q[1], qz = pz - Q[2];
    const r1 = Math.sqrt(px * px + py * py + pz * pz), r2 = Math.sqrt(qx * qx + qy * qy + qz * qz);
    if (1 / r1 + M / r2 > 1) break;
    if (r1 > far && px * vx + py * vy + pz * vz > 0 && best < 1e8) break;
    const n = r2 / M;
    const dt = Math.min(stepAt(r1), n < 2.6 ? M * (.045 + .165 * clamp01((n - 1) / 1.6)) : .11 * r2 - .07 * M);
    const k1x = py * vz - pz * vy, k1y = pz * vx - px * vz, k1z = px * vy - py * vx;
    const k2x = qy * vz - qz * vy, k2y = qz * vx - qx * vz, k2z = qx * vy - qy * vx;
    const l1 = k1x * k1x + k1y * k1y + k1z * k1z, l2 = k2x * k2x + k2y * k2y + k2z * k2z;
    const r15 = r1 * r1 * r1 * r1 * r1, r25 = r2 * r2 * r2 * r2 * r2, pull = .75 * (dt + dp);
    vx -= pull * (l1 * px / r15 + M * l2 * qx / r25);
    vy -= pull * (l1 * py / r15 + M * l2 * qy / r25);
    vz -= pull * (l1 * pz / r15 + M * l2 * qz / r25);
    dp = dt;
    const vv = vx * vx + vy * vy + vz * vz;
    let k = ((x - px) * vx + (y - py) * vy + (z - pz) * vz) / vv / dt;
    if (k > 0 || i === 0) {
      k = clamp(k, 0, 1);
      const mx = x - px - vx * dt * k, my = y - py - vy * dt * k, mz = z - pz - vz * dt * k;
      const miss = mx * mx + my * my + mz * mz;
      if (miss < best) {
        best = miss;
        end[0] = mx; end[1] = my; end[2] = mz;
      }
    }
    px += vx * dt; py += vy * dt; pz += vz * dt;
  }
  return best;
}

function basis(d, out) {
  let ax = -d[2], az = d[0], al = Math.hypot(ax, az);
  if (al < 1e-12) { ax = 1; az = 0; al = 1; }
  ax /= al; az /= al;
  out[0] = ax; out[1] = 0; out[2] = az;
  out[3] = -az * d[1]; out[4] = az * d[0] - ax * d[2]; out[5] = ax * d[1];
}

function tilt(d, a, b, out) {
  if (!basisReady || d[0] !== basisDir[0] || d[1] !== basisDir[1] || d[2] !== basisDir[2]) {
    basis(d, trial);
    basisDir[0] = d[0]; basisDir[1] = d[1]; basisDir[2] = d[2];
    basisReady = true;
  }
  let x = d[0] + trial[0] * a + trial[3] * b;
  let y = d[1] + trial[1] * a + trial[4] * b;
  let z = d[2] + trial[2] * a + trial[5] * b;
  const l = Math.hypot(x, y, z) || 1;
  out[0] = x / l; out[1] = y / l; out[2] = z / l;
}

function slope(E, Q, M, x, y, z, d, miss) {
  const h = 2e-4;
  tilt(d, h, 0, perturbed);
  follow(E, perturbed[0], perturbed[1], perturbed[2], Q, M, x, y, z);
  J[0] = (end[0] - miss[0]) / h; J[1] = (end[1] - miss[1]) / h; J[2] = (end[2] - miss[2]) / h;
  tilt(d, 0, h, perturbed);
  follow(E, perturbed[0], perturbed[1], perturbed[2], Q, M, x, y, z);
  J[3] = (end[0] - miss[0]) / h; J[4] = (end[1] - miss[1]) / h; J[5] = (end[2] - miss[2]) / h;
}

function hunt(E, Q, M, x, y, z, d, warm, most) {
  let best = follow(E, d[0], d[1], d[2], Q, M, x, y, z);
  baseMiss[0] = end[0]; baseMiss[1] = end[1]; baseMiss[2] = end[2];
  if (best < 4e-4) return best;
  let fresh = !!warm, big = .35;
  if (!fresh) { slope(E, Q, M, x, y, z, d, baseMiss); fresh = true; }
  for (let i = 0; i < most; i++) {
    const a1 = J[0] * J[0] + J[1] * J[1] + J[2] * J[2];
    const a2 = J[3] * J[3] + J[4] * J[4] + J[5] * J[5];
    const ab = J[0] * J[3] + J[1] * J[4] + J[2] * J[5];
    const g1 = J[0] * baseMiss[0] + J[1] * baseMiss[1] + J[2] * baseMiss[2];
    const g2 = J[3] * baseMiss[0] + J[4] * baseMiss[1] + J[5] * baseMiss[2];
    const lambda = .001 * (a1 + a2), aa = a1 + lambda, cc = a2 + lambda, det = aa * cc - ab * ab;
    let sa = det ? -(cc * g1 - ab * g2) / det : 0;
    let sb = det ? -(-ab * g1 + aa * g2) / det : 0;
    let sl = Math.hypot(sa, sb);
    if (sl > big) { sa *= big / sl; sb *= big / sl; sl = big; }
    if (sl < 1e-12) break;
    tilt(d, sa, sb, perturbed);
    const next = follow(E, perturbed[0], perturbed[1], perturbed[2], Q, M, x, y, z);
    if (next < best) {
      const previous = best;
      const wasFresh = fresh;
      oldMiss[0] = baseMiss[0]; oldMiss[1] = baseMiss[1]; oldMiss[2] = baseMiss[2];
      for (let row = 0; row < 3; row++) {
        const col = row, other = row + 3;
        const residual = end[row] - oldMiss[row] - J[col] * sa - J[other] * sb;
        J[col] += residual * sa / (sl * sl);
        J[other] += residual * sb / (sl * sl);
      }
      best = next;
      baseMiss[0] = end[0]; baseMiss[1] = end[1]; baseMiss[2] = end[2];
      d[0] = perturbed[0]; d[1] = perturbed[1]; d[2] = perturbed[2];
      fresh = false;
      if (best < 4e-4) return best;
      if (best > previous * .25 && !wasFresh) { slope(E, Q, M, x, y, z, d, baseMiss); fresh = true; }
    } else if (fresh) {
      big = Math.min(big, sl) * .35;
      if (big < 1e-4) break;
    } else {
      slope(E, Q, M, x, y, z, d, baseMiss);
      fresh = true;
    }
  }
  return best;
}

export const saw = { leap: false, miss: 0 };

export function rough(E, Q, M, x, y, z, d) {
  const nx = Q[0] - E[0], ny = Q[1] - E[1], nz = Q[2] - E[2];
  const Dl = Math.hypot(nx, ny, nz), Ds = Math.hypot(x - E[0], y - E[1], z - E[2]);
  const inv = 1 / (Dl || 1), N2x = nx * inv, N2y = ny * inv, N2z = nz * inv;
  const k = d[0] * N2x + d[1] * N2y + d[2] * N2z;
  const bx = d[0] - k * N2x, by = d[1] - k * N2y, bz = d[2] - k * N2z;
  const b = Math.hypot(bx, by, bz), behind = Ds - Dl;
  if (behind > 0 && k > 0 && b > 1e-6) {
    let t = (b + Math.sqrt(b * b + 8 * M * behind / (Dl * Ds))) / 2;
    if (behind > M) t = Math.max(t, 2.75 * M / Dl);
    const vx = k * N2x + bx * t / b, vy = k * N2y + by * t / b, vz = k * N2z + bz * t / b;
    const l = Math.hypot(vx, vy, vz) || 1;
    d[0] = vx / l; d[1] = vy / l; d[2] = vz / l;
  }
  return d;
}

function side(vx, vy, vz, ux, uy, uz, sx, sy, sz) {
  const vu = vx * ux + vy * uy + vz * uz, su = sx * ux + sy * uy + sz * uz;
  return (vx - ux * vu) * (sx - ux * su) + (vy - uy * vu) * (sy - uy * su) + (vz - uz * vu) * (sz - uz * su);
}

export function see(E, Q, M, x, y, z, d, key) {
  saw.leap = false;
  const qx = x - Q[0], qy = y - Q[1], qz = z - Q[2];
  if (qx * qx + qy * qy + qz * qz < (1.03 * M) ** 2) {
    saw.miss = Infinity;
    return false;
  }
  const d0x = d[0], d0y = d[1], d0z = d[2];
  const ex = -E[0], ey = -E[1], ez = -E[2], el = Math.hypot(ex, ey, ez) || 1;
  const n0x = ex / el, n0y = ey / el, n0z = ez / el;
  const n2x0 = Q[0] - E[0], n2y0 = Q[1] - E[1], n2z0 = Q[2] - E[2];
  const dl = Math.hypot(n2x0, n2y0, n2z0) || 1;
  const n2x = n2x0 / dl, n2y = n2y0 / dl, n2z = n2z0 / dl;
  const Ds = Math.hypot(x - E[0], y - E[1], z - E[2]), behind = Ds - dl;
  const k = d0x * n2x + d0y * n2y + d0z * n2z;
  const near = lastOk && key === lastKey && (x - lastPlace[0]) ** 2 + (y - lastPlace[1]) ** 2 + (z - lastPlace[2]) ** 2 < 1.5;
  let miss = 1e9, usedNear = false;
  if (near) {
    d[0] = lastDir[0]; d[1] = lastDir[1]; d[2] = lastDir[2];
    J.set(lastJ);
    miss = hunt(E, Q, M, x, y, z, d, true, 6);
    const right = side(d[0], d[1], d[2], n0x, n0y, n0z, d0x, d0y, d0z) > 0;
    const right2 = !(behind >= M && k >= 0) || side(d[0], d[1], d[2], n2x, n2y, n2z, d0x, d0y, d0z) > 0;
    if (miss < .01 && right && right2) usedNear = true;
  }
  if (!usedNear) {
    d[0] = d0x; d[1] = d0y; d[2] = d0z;
    rough(E, Q, M, x, y, z, d);
    miss = hunt(E, Q, M, x, y, z, d, false, 9);
    saw.leap = near && (d[0] - lastDir[0]) ** 2 + (d[1] - lastDir[1]) ** 2 + (d[2] - lastDir[2]) ** 2 > 1e-3;
  }
  saw.miss = Math.sqrt(miss);
  lastPlace[0] = x; lastPlace[1] = y; lastPlace[2] = z;
  lastDir[0] = d[0]; lastDir[1] = d[1]; lastDir[2] = d[2];
  lastJ.set(J);
  lastKey = key;
  lastOk = miss < .01;
  return miss < .16;
}