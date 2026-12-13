// Rigid-base, compression-only soil contact under biaxial eccentricity.
// Pressure q(x, y) = max(0, c0 + c1·ξ + c2·η) with ξ = 2x/B and η = 2y/L. The three coefficients are
// solved by damped Newton iteration so that the compressive pressure volume reproduces N, Mx and My.
// Polygon moments are exact for the affine field (degree-two triangle quadrature).

export const rect = (x0 = -1, x1 = 1, y0 = -1, y1 = 1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

// Sutherland–Hodgman clip of polygon p to the half-plane c0 + c1·x + c2·y ≥ 0.
export function clip(p, c) {
  const out = [];
  const f = ([x, y]) => c[0] + c[1] * x + c[2] * y;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], fa = f(a), fb = f(b);
    if (fa >= 0) out.push(a);
    if ((fa >= 0) !== (fb >= 0)) {
      const t = fa / (fa - fb);
      out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
    }
  }
  return out;
}

// [∫1, ∫x, ∫y, ∫x², ∫xy, ∫y²] over a convex polygon.
export function moments(p) {
  const z = [0, 0, 0, 0, 0, 0];
  for (let i = 1; i < p.length - 1; i++) {
    const v = [p[0], p[i], p[i + 1]];
    const A = Math.abs((v[1][0] - v[0][0]) * (v[2][1] - v[0][1]) - (v[1][1] - v[0][1]) * (v[2][0] - v[0][0])) / 2;
    for (let j = 0; j < 3; j++) {
      const x = (4 * v[j][0] + v[(j + 1) % 3][0] + v[(j + 2) % 3][0]) / 6;
      const y = (4 * v[j][1] + v[(j + 1) % 3][1] + v[(j + 2) % 3][1]) / 6;
      [1, x, y, x * x, x * y, y * y].forEach((k, l) => { z[l] += A * k / 3; });
    }
  }
  return z;
}

const multiply = (m, c) => [
  m[0] * c[0] + m[1] * c[1] + m[2] * c[2],
  m[1] * c[0] + m[3] * c[1] + m[4] * c[2],
  m[2] * c[0] + m[4] * c[1] + m[5] * c[2],
];

function solve3(matrix, rhs) {
  const a = matrix.map((row, i) => [...row, rhs[i]]);
  for (let i = 0; i < 3; i++) {
    let j = i;
    for (let k = i + 1; k < 3; k++) if (Math.abs(a[k][i]) > Math.abs(a[j][i])) j = k;
    [a[i], a[j]] = [a[j], a[i]];
    const t = a[i][i];
    if (Math.abs(t) < 1e-15) throw new Error('Contact solution singular');
    for (let k = i; k < 4; k++) a[i][k] /= t;
    for (let l = 0; l < 3; l++) {
      if (l === i) continue;
      const q = a[l][i];
      for (let k = i; k < 4; k++) a[l][k] -= q * a[i][k];
    }
  }
  return a.map(row => row[3]);
}

// B, L in m; N in kN (downward positive); Mx, My in kNm at the footing centre (pressure toward +Y, +X).
export function contact(B, L, N, Mx, My) {
  if (N <= 0 || Math.abs(My / N) >= B / 2 || Math.abs(Mx / N) >= L / 2) {
    throw new Error('No compression-only equilibrium: resultant outside base or N ≤ 0.');
  }
  const J = B * L / 4;
  const t = [N / J, My / (J * B / 2), Mx / (J * L / 2)];
  let c = [t[0] / 4, 3 * t[1] / 4, 3 * t[2] / 4];
  const norm = x => Math.hypot(...x) / t[0];
  let err = Infinity;
  for (let i = 0; i < 100; i++) {
    const m = moments(clip(rect(), c));
    const r = multiply(m, c).map((v, j) => v - t[j]);
    err = norm(r);
    if (err < 1e-10) break;
    const d = solve3([[m[0], m[1], m[2]], [m[1], m[3], m[4]], [m[2], m[4], m[5]]], r);
    let accepted = false;
    for (let f = 1; f > 1e-9; f /= 2) {
      const cc = c.map((v, j) => v - f * d[j]);
      const e = norm(multiply(moments(clip(rect(), cc)), cc).map((v, j) => v - t[j]));
      if (e < err) { c = cc; accepted = true; break; }
    }
    if (!accepted) break;
  }
  if (err > 1e-7) throw new Error('Contact solver did not converge.');
  const poly = clip(rect(), c);
  const q = (x, y) => Math.max(0, c[0] + c[1] * x / (B / 2) + c[2] * y / (L / 2));
  // Affine coefficients in physical coordinates (kPa, kPa/m), used by the line-strip integration.
  q.coeff = [c[0], c[1] / (B / 2), c[2] / (L / 2)];
  const corners = rect().map(([x, y]) => q(x * B / 2, y * L / 2));
  return {
    c, poly, q, area: moments(poly)[0] * J, max: Math.max(...corners), min: Math.min(...corners), err,
    N, Mx, My, ex: My / N, ey: Mx / N,
    // Resultant [F, Mx-about-origin·x, ·y] of compressive pressure inside a normalized polygon.
    integrate(p) {
      const r = multiply(moments(clip(p, c)), c);
      return [r[0] * J, r[1] * J * B / 2, r[2] * J * L / 2];
    },
  };
}

// Normalized polygon of a rectangle cx × cy with corners rounded at offset a (inscribed, 24 segments per arc).
export function rounded(cx, cy, a, B, L, ox = 0, oy = 0) {
  const pts = [];
  for (const [x, y, start] of [[cx / 2, cy / 2, 0], [-cx / 2, cy / 2, 90], [-cx / 2, -cy / 2, 180], [cx / 2, -cy / 2, 270]]) {
    for (let i = 0; i <= 24; i++) {
      const t = (start + i * 90 / 24) * Math.PI / 180;
      pts.push([(ox + x + a * Math.cos(t)) / (B / 2), (oy + y + a * Math.sin(t)) / (L / 2)]);
    }
  }
  return pts;
}

// Shear and moment per metre on a 1 m strip along `axis` at transverse position `trans`, from `face` to `end`
// (distances from the footing centre on side `sgn`), net of uniform downward load w. Exact for the clipped line.
export function strip(q, axis, sgn, trans, face, end, w) {
  if (end <= face) return { V: 0, M: 0 };
  const len = end - face;
  const c = q.coeff;
  const at = s => axis === 'X' ? c[0] + c[1] * sgn * s + c[2] * trans : c[0] + c[1] * trans + c[2] * sgn * s;
  const raw0 = at(face), raw1 = at(end);
  let a = 0, b = len;
  if (raw0 < 0 && raw1 < 0) { a = 0; b = 0; }
  else if (raw0 < 0) a = len * -raw0 / (raw1 - raw0);
  else if (raw1 < 0) b = len * raw0 / (raw0 - raw1);
  const slope = (raw1 - raw0) / len;
  return {
    V: raw0 * (b - a) + slope * (b * b - a * a) / 2 - w * len,
    M: raw0 * (b * b - a * a) / 2 + slope * (b ** 3 - a ** 3) / 3 - w * len * len / 2,
  };
}
