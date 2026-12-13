// Punching shear of the pad under the column, EN 1992-1-1:2004 §6.4.4(2) and §6.4.5(3).
import { rounded } from './contact.mjs';

// Plastic modulus of a rounded perimeter at distance a from a rectangular column (§6.4.3(3), Eq. 6.40),
// generalising Eq. 6.41 (a = 2d). cAlong is parallel to the eccentricity.
export function punchingW(cAlong, cAcross, a) {
  return cAlong * cAlong / 2 + cAcross * cAlong + 2 * cAcross * a + 4 * a * a + Math.PI * a * cAlong;
}

// Table 6.1, k as a function of c1/c2, interpolated.
export function punchingK(r) {
  const pts = [[0.5, 0.45], [1, 0.6], [2, 0.7], [3, 0.8]];
  if (r <= 0.5) return 0.45;
  for (let i = 1; i < pts.length; i++) {
    if (r <= pts[i][0]) return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * (r - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]);
  }
  return 0.8;
}

// Σ k|M|/W for the two axes. Mx (moment about X) acts along Y, so c1 = cy for that term.
export function momentIncrement(cx, cy, a, mx, my) {
  return punchingK(cy / cx) * Math.abs(mx) / punchingW(cy, cx, a) + punchingK(cx / cy) * Math.abs(my) / punchingW(cx, cy, a);
}

// Scans the column face and 80 internal rounded perimeters 0 < a ≤ min(2d, clear cantilever).
// g: geometry/material context from calculate(); U: ULS contact. Returns { face, punch, maxp, scan, edge }.
export function scanPunching(g, U) {
  const { p, B, L, cx, cy, ox, oy, wu, localMx, localMy, minClear, dx, dy, d, asx, asy, fck, gc, acc } = g;
  const dm = d / 1000;
  const k = Math.min(2, 1 + Math.sqrt(200 / d));
  const rho = Math.min(0.02, Math.sqrt(asx / (1000 * dx) * asy / (1000 * dy)));
  const vc = Math.max(0.18 / gc * k * (100 * rho * fck) ** (1 / 3), 0.035 * k ** 1.5 * Math.sqrt(fck));
  const limit = Math.max(0, Math.min(minClear, 2 * dm));
  const edge = limit < 2 * dm - 1e-9, scan = limit > 1e-8;
  const nu = 0.6 * (1 - fck / 250);
  const vrmax = p.vmax * nu * (p.accp || acc) * fck / gc;
  const uniform = Math.abs(U.c[1]) + Math.abs(U.c[2]) < 1e-8;

  function check(a) {
    const u = 2 * (cx + cy) + 2 * Math.PI * a;
    // Inscribed polygon, so the soil-reaction deduction is slightly conservative.
    const reaction = U.integrate(rounded(cx, cy, a, B, L, ox, oy));
    const area = cx * cy + 2 * (cx + cy) * a + Math.PI * a * a;
    if (uniform) {
      reaction[0] = area * U.q(ox, oy);
      reaction[1] = reaction[0] * ox;
      reaction[2] = reaction[0] * oy;
    }
    const V = a === 0 ? Math.max(0, p.Nu) : Math.max(0, p.Nu + wu * area - reaction[0]);
    // Residual moment about the column centre after the soil reaction inside the perimeter.
    const mx = a === 0 ? localMx : localMx - (reaction[2] - oy * reaction[0]);
    const my = a === 0 ? localMy : localMy - (reaction[1] - ox * reaction[0]);
    // §6.4.5(3): the column-face check uses β of the basic control perimeter.
    const aBeta = a === 0 ? 2 * dm : a;
    const uBeta = 2 * (cx + cy) + 2 * Math.PI * aBeta;
    const mxUse = a === 0 ? localMx : Math.max(Math.abs(localMx), Math.abs(mx));
    const myUse = a === 0 ? localMy : Math.max(Math.abs(localMy), Math.abs(my));
    const force = Math.max(p.beta * V, V + uBeta * momentIncrement(cx, cy, aBeta, mxUse, myUse));
    const beta = V > 1e-9 ? force / V : force > 1e-9 ? Infinity : 1;
    const v = force / (u * dm * 1000);
    const r = a === 0 ? vrmax : Math.min(vrmax, vc * 2 * dm / a);
    return { a, u, V, beta, v, r, ur: v / r, reaction: reaction[0], mx, my };
  }

  const face = check(0);
  const punch = [];
  let maxp = null;
  for (let i = 1; scan && i <= 80; i++) {
    const r = check(limit * i / 80);
    punch.push(r);
    if (!maxp || r.ur > maxp.ur) maxp = r;
  }
  return { face, punch, maxp: scan ? maxp : face, scan, edge, vc, vrmax };
}
