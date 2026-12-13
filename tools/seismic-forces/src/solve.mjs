// Lateral force method (EN 1998-1 §4.3.3.2) and non-structural element forces (§4.3.5).
import { G, spectrum, lam } from './spectrum.mjs';

const sum = a => a.reduce((s, v) => s + v, 0);

// Eq. 4.11 linear height distribution Fi = Fb·Wi·zi/ΣWj·zj, storey shears, overturning moments at the
// bottom of each storey and ±0.05·L⊥ accidental torsion (§4.3.2(1), §4.3.3.3.3). rows ascend in z.
export function distribute(rows, bx, by) {
  const D = sum(rows.map(r => r.w * r.z));
  const out = rows.map(r => ({ ...r, fx: bx * r.w * r.z / D, fy: by * r.w * r.z / D }));
  out.forEach((r, i) => {
    const z0 = i ? out[i - 1].z : 0, above = out.slice(i);
    r.vx = sum(above.map(a => a.fx));
    r.vy = sum(above.map(a => a.fy));
    r.mx = sum(above.map(a => a.fx * (a.z - z0)));
    r.my = sum(above.map(a => a.fy * (a.z - z0)));
    r.torx = 0.05 * r.ly * r.fx;
    r.tory = 0.05 * r.lx * r.fy;
    r.cumtorx = sum(above.map(a => 0.05 * a.ly * a.fx));
    r.cumtory = sum(above.map(a => 0.05 * a.lx * a.fy));
  });
  return out;
}

// Eq. 4.5: Fb = Sd(T1)·m·λ, with m = W/g. rows: [{ name, z (m), w (kN), lx, ly (m) }].
export function solveStory(rows, p) {
  const W = sum(rows.map(r => r.w)), D = sum(rows.map(r => r.w * r.z));
  const sx = spectrum(p.tx, p.qx, p), sy = spectrum(p.ty, p.qy, p);
  const bc3 = p.profile === 'sg' && p.sgMethod !== 'na';
  const lx = lam(p.tx, p.tc, rows.length, bc3), ly = lam(p.ty, p.tc, rows.length, bc3);
  const bx = sx / G * W * lx, by = sy / G * W * ly;
  return { W, D, sx, sy, lx, ly, bx, by, out: distribute(rows, bx, by) };
}

// Eqs. 4.24–4.25: Fa = Sa·Wa·γa/qa, Sa = αS[3(1 + z/H)/(1 + (1 − Ta/T1)²) − 0.5] ≥ αS.
// alphaS = γI·agR·S/g. pm: 'manual' uses Ta/T1, 'res' resonance (ratio 1), 'rigid' (ratio 0).
export function solveComp(w, z, H, ta, tx, ty, alphaS, ga, qa, pm = 'manual') {
  const calc = T => {
    const r = pm === 'res' ? 1 : pm === 'rigid' ? 0 : ta / T;
    const amp = Math.max(1, 3 * (1 + z / H) / (1 + (1 - r) ** 2) - 0.5), sa = alphaS * amp;
    return { r, amp, sa, f: sa * w * ga / qa };
  };
  const x = calc(tx), y = calc(ty);
  return { x, y, env: Math.max(x.f, y.f) };
}
