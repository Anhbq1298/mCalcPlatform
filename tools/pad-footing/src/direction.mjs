// Flexure, one-way shear, crack width and anchorage for one span direction of the pad (EN 1992-1-1:2004).
import { rect, strip } from './contact.mjs';

const vRdc = (d, As, fck, gc) => {
  const k = Math.min(2, 1 + Math.sqrt(200 / d)), rho = Math.min(0.02, As / (1000 * d));
  return Math.max(0.18 / gc * k * (100 * rho * fck) ** (1 / 3), 0.035 * k ** 1.5 * Math.sqrt(fck));
};
const asMin = (d, fctm, fyk) => Math.max(0.26 * fctm / fyk, 0.0013) * 1000 * d;

// §7.3.4 crack width under SLS moment Ms (kNm/m), cracked elastic section, kt = 0.4, k1 = 0.8, k2 = 0.5.
function crackWidth(g, Ms, As, dd, bar, sp) {
  const { h, fck, fyk, fctm } = g;
  if (Ms <= 0) return 0;
  if (As <= 0) return Infinity;
  const Ecm = 22000 * ((fck + 8) / 10) ** 0.3, n = 200000 / Ecm;
  const xx = (Math.sqrt((n * As) ** 2 + 2 * 1000 * n * As * dd) - n * As) / 1000;
  const sig = Ms * 1e6 / (As * (dd - xx / 3));
  if (sig >= fyk) return Infinity;
  const ce = h - dd - bar / 2, he = Math.min(2.5 * (h - dd), (h - xx) / 3, h / 2), rho = As / (1000 * he);
  const sr = sp <= 5 * (ce + bar / 2) ? 3.4 * ce + 0.8 * 0.5 * 0.425 * bar / rho : 1.3 * (h - xx);
  const eps = Math.max((sig - 0.4 * fctm / rho * (1 + n * rho)) / 200000, 0.6 * sig / 200000);
  return sr * eps;
}

// name 'X' or 'Y'; D: span along the direction (m); C: column size along it (m); T: transverse width (m);
// eff: effective depth (mm); As (mm²/m), phi and spacing (mm) of the bottom bars in this direction.
export function directionChecks(g, add, warnings, { name, D, C, T, eff, As, phi, spacing }) {
  const { p, B, L, h, U, S, wu, w, fcd, fyd, fctm, fck, fyk, gc } = g;
  const sectionDemand = (contact, sgn, t, face, end, weight) => {
    if (!p.stripMode) return strip(contact.q, name, sgn, t, face, end, weight);
    if (end <= face) return { V: 0, M: 0 };
    const f = sgn * face, e = sgn * end, lo = Math.min(f, e), hi = Math.max(f, e);
    const poly = name === 'X' ? rect(lo / (B / 2), hi / (B / 2), -1, 1) : rect(-1, 1, lo / (L / 2), hi / (L / 2));
    const r = contact.integrate(poly), len = end - face;
    return { V: r[0] / T - weight * len, M: (sgn * r[name === 'X' ? 1 : 2] - face * r[0]) / T - weight * len * len / 2 };
  };
  const o = name === 'X' ? g.ox : g.oy;
  let M = 0, V = 0, neg = 0, Vneg = 0, Ms = 0, Msn = 0, critical = '', shearSide = '';
  for (const s of [-1, 1]) {
    for (const t of [-T / 2, T / 2]) {
      const f = s * o + C / 2;
      const z = sectionDemand(U, s, t, f, D / 2, wu), v = sectionDemand(U, s, t, f + eff / 1000, D / 2, wu);
      if (z.M > M) { M = z.M; critical = (s > 0 ? '+' : '−') + name; }
      neg = Math.max(neg, -z.M);
      Vneg = Math.max(Vneg, -v.V);
      const zs = sectionDemand(S, s, t, f, D / 2, w);
      Ms = Math.max(Ms, zs.M);
      Msn = Math.max(Msn, -zs.M);
      if (Math.abs(v.V) > V) { V = Math.abs(v.V); shearSide = (s > 0 ? '+' : '−') + name; }
    }
  }
  // Bending, rectangular stress block λ = 0.8, η = 1 (fck ≤ 50 MPa).
  const amin = asMin(eff, fctm, fyk);
  const x = As * fyd / (0.8 * 1000 * fcd), z = Math.min(0.95 * eff, eff - 0.4 * x);
  const MR = x <= 0.45 * eff ? As * fyd * z / 1e6 : 0;
  const K = M * 1e6 / (1000 * eff * eff * fcd);
  const xs = K <= 0.288 ? eff * (1 - Math.sqrt(Math.max(0, 1 - 2 * K))) / 0.8 : NaN;
  const areq = Number.isFinite(xs) ? Math.max(amin, 0.8 * 1000 * fcd * xs / fyd, M * 1e6 / (0.95 * eff * fyd)) : Infinity;
  const flex = 'Flexure · EC2 6.1 / 9.2';
  // §9.3.1.1(3) recommended smax,slabs = 2h ≤ 250 mm in areas with concentrated loads.
  const smax = Math.min(2 * h, 250);
  add(flex, name + ' bending (1 m strip)', M, MR, 'kNm/m', '6.1');
  add(flex, name + ' minimum bottom steel', amin, As, 'mm²/m', '9.2.1.1');
  add(flex, name + ' main bar spacing', spacing, smax, 'mm', '9.3.1.1(3) concentrated load');
  const pt = name === 'X' ? p.ptx : p.pty, st = name === 'X' ? p.stx : p.sty;
  const dt = h - p.top - (name === 'X' ? 0 : p.ptx) - pt / 2, At = Math.PI * pt * pt / 4 * 1000 / st;
  const xt = At * fyd / (0.8 * 1000 * fcd);
  const Mt = xt <= 0.45 * dt ? At * fyd * Math.min(0.95 * dt, dt - 0.4 * xt) / 1e6 : 0;
  const cantilever = D / 2 - C / 2 - Math.abs(o);
  if (neg > 1e-6) {
    add(flex, name + ' reverse bending (top steel)', neg, Mt, 'kNm/m', '6.1');
    add(flex, name + ' minimum top steel', asMin(dt, fctm, fyk), At, 'mm²/m', '9.2.1.1');
    if (pt > 0) {
      add('Detailing · EC2 8.4', name + ' top straight anchorage', pt * fyd / (4 * 2.25 * 0.7 * fctm / gc),
        Math.max(0, cantilever * 1000 - p.top), 'mm', '8.4 conservative');
      add('Detailing · EC2 8.4', name + ' top spacing', st, smax, 'mm', '9.3.1.1(3) concentrated load');
    }
  }
  // One-way shear at d from the column face, §6.2.2(1), no av/2d enhancement.
  const vr = vRdc(eff, As, fck, gc);
  add('One-way shear · EC2 6.2.2', name + ' at d from column face', V, vr * eff, 'kN/m', '6.2.2');
  if (Vneg > 1e-7) {
    let vt = 0;
    for (const sg of [-1, 1]) {
      for (const tt of [-T / 2, T / 2]) vt = Math.max(vt, -sectionDemand(U, sg, tt, sg * o + C / 2 + dt / 1000, D / 2, wu).V);
    }
    add('One-way shear · EC2 6.2.2', name + ' reverse shear (top layer)', vt, At > 0 ? vRdc(dt, At, fck, gc) * dt : 0, 'kN/m', '6.2.2');
  }
  if (p.crackLim > 0) {
    const crack = 'Serviceability · EC2 7.3.4 screening', note = 'SLS input must be applicable quasi-permanent combination';
    add(crack, name + ' bottom crack width', crackWidth(g, Ms, As, eff, phi, spacing), p.crackLim, 'mm', note);
    if (Msn > 0) add(crack, name + ' top crack width', crackWidth(g, Msn, At, dt, pt, st), p.crackLim, 'mm', note);
  }
  // §8.4 straight anchorage at full fyd, good bond, fbd = 2.25 η1 η2 fctd.
  const fbd = 2.25 * 0.7 * fctm / gc, lb = phi * fyd / (4 * fbd), avail = cantilever * 1000 - p.cover;
  add('Detailing · EC2 8.4', name + ' straight anchorage (full fyd)', lb, Math.max(0, avail), 'mm', '8.4 conservative');
  if (x > 0.45 * eff) warnings.push(`${name}: neutral axis exceeds assumed ductility limit 0.45d; redesign section.`);
  return { name, eff, As, amin, areq, M, V, MR, vr, critical, shearSide, lb, avail, neg };
}
