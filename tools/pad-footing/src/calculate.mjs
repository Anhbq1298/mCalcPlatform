// mPadFooting calculation entry point. Pure function of the input record; throws on invalid input.
// Units: B, L (m); h, cx, cy, offsets, covers, bars (mm); actions kN / kNm; pressures kPa.
import { contact } from './contact.mjs';
import { validate } from './validate.mjs';
import { geotechChecks } from './geotech.mjs';
import { directionChecks } from './direction.mjs';
import { scanPunching } from './punching.mjs';

const STRUCTURAL = ['Flexure', 'One-way shear', 'Punching', 'Detailing', 'Serviceability · EC2'];

export function calculate(p) {
  validate(p);
  const { B, L, h, fck, fyk, gc, gs, acc, gcw, gW, surcharge, px, sx, py, sy } = p;
  const cx = p.cx / 1000, cy = p.cy / 1000;
  const dx = h - p.cover - px / 2, dy = h - p.cover - px - py / 2, d = (dx + dy) / 2;
  const ox = p.ox / 1000, oy = p.oy / 1000, lx = p.lx / 1000, ly = p.ly / 1000;
  const clearance = { xp: B / 2 - ox - cx / 2, xn: B / 2 + ox - cx / 2, yp: L / 2 - oy - cy / 2, yn: L / 2 + oy - cy / 2 };
  const minClear = Math.min(...Object.values(clearance));
  if (minClear < -1e-9) throw new Error('Column footprint extends outside the footing.');
  if (Math.abs(lx) > B / 2 + 1e-9 || Math.abs(ly) > L / 2 + 1e-9) throw new Error('Load point must lie within footing plan.');
  const outside = Math.abs(lx - ox) > cx / 2 + 1e-9 || Math.abs(ly - oy) > cy / 2 + 1e-9;

  // Uniform downward load from footing and cover, net of uniform base uplift (kPa).
  const dead = gcw * h / 1000 + surcharge;
  const w = dead - p.uplift / (B * L);
  const wu = dead * gW - p.uplift * p.gU / (B * L);
  const wSlide = dead * Math.min(gW, 1) - p.uplift * p.gU / (B * L);
  const U = contact(B, L, p.Nu + wu * B * L, p.Mxu + p.Hyu * h / 1000 + p.Nu * ly, p.Myu + p.Hxu * h / 1000 + p.Nu * lx);
  const S = contact(B, L, p.Ns + w * B * L, p.Mxs + p.Hys * h / 1000 + p.Ns * ly, p.Mys + p.Hxs * h / 1000 + p.Ns * lx);
  const localMx = p.Mxu + p.Hyu * h / 1000 + p.Nu * (ly - oy), localMy = p.Myu + p.Hxu * h / 1000 + p.Nu * (lx - ox);
  const fcd = acc * fck / gc, fyd = fyk / gs, fctm = 0.3 * fck ** (2 / 3);
  const asx = Math.PI * px * px / 4 * 1000 / sx, asy = Math.PI * py * py / 4 * 1000 / sy;

  let rows = [], warnings = [];
  const add = (group, name, ed, rd, unit, ref, ratio) => {
    const ur = ratio ?? (rd > 0 ? ed / rd : ed <= 1e-9 ? 0 : Infinity);
    rows.push({ group, name, ed, rd, unit, ref, ur });
    return ur;
  };
  const g = { p, B, L, h, cx, cy, ox, oy, lx, ly, U, S, w, wu, wSlide, fcd, fyd, fctm, fck, fyk, gc, acc,
    asx, asy, dx, dy, d, localMx, localMy, minClear };
  const geo = geotechChecks(g, add, warnings);
  if (p.Nu <= 0 || p.Ns <= 0) warnings.push('Column uplift / low compression: column-to-footing tension transfer and top steel are outside scope.');
  const directions = [
    directionChecks(g, add, warnings, { name: 'X', D: B, C: cx, T: L, eff: dx, As: asx, phi: px, spacing: sx }),
    directionChecks(g, add, warnings, { name: 'Y', D: L, C: cy, T: B, eff: dy, As: asy, phi: py, spacing: sy }),
  ];
  const { face, punch, maxp, scan, edge } = scanPunching(g, U);
  add('Punching · EC2 6.4', 'Column face (no soil deduction)', face.v, face.r, 'MPa', '6.4.5(3)');
  if (scan) add('Punching · EC2 6.4', 'Critical internal perimeter', maxp.v, maxp.r, 'MPa', '6.4.4(2)');
  if (edge) warnings.push('2d perimeter intersects footing edge. Edge/corner punching not implemented; internal scan alone cannot establish adequacy.');
  const eccentric = Math.hypot(localMx, localMy) > 1e-7;
  if (eccentric) warnings.push('Eccentric punching: EC2 6.39/6.41 W-based uniaxial increment; absolute biaxial increments added as a screening upper-bound model. Uses larger applied/residual moment per axis. Independent biaxial validation required.');
  warnings.push('Scope: horizontal base, homogeneous ground, one rectangular column; no shear reinforcement, detailed settlement, restraint crack control, column bearing/dowels, automatic EQU or global stability. Annex D uses user-selected factors and effective dimensions; groundwater uplift is uniform input and effective soil parameters must be supplied. Independent GEO/sliding combinations and Singapore NA confirmation required.');
  warnings.push(`Flexure/shear use ${p.stripMode ? 'full-width average strips; verify local load distribution' : 'peak transverse-edge 1 m strips'}. Punching ρ assumes bottom bars continuous and fully anchored. Verify detailing and load combinations separately.`);
  if (outside) {
    // Only the structural (EC2) rows depend on the column load path; soil, stability and EQU rows remain valid.
    rows = rows.filter(row => !STRUCTURAL.some(prefix => row.group.startsWith(prefix)));
    warnings = warnings.filter(x => !/punching|reverse bending|neutral axis|Flexure\/shear/i.test(x));
    warnings.push('Load point is outside the column footprint. Global soil equilibrium only; EC2 flexure, shear, punching and anchorage are NOT checked. A separate load-transfer model is required.');
  }
  const ur = Math.max(...rows.map(x => x.ur));
  const partial = U.area < B * L * (1 - 1e-8) || S.area < B * L * (1 - 1e-8);
  const review = !!geo.ground || p.stripMode === 1 || p.crackLim > 0 || p.Es > 0 || p.uplift > 0 || p.equDx > 0
    || p.equDy > 0 || geo.qRd === 0 || gcw === 0 || outside || edge || p.Nu <= 0 || p.Ns <= 0
    || Math.abs(U.ex) > B / 3 || Math.abs(U.ey) > L / 3 || eccentric || Math.hypot(ox, oy) > 1e-9 || partial;
  if (p.crackLim > 0) warnings.push('Crack width screening: bending only, high-bond bars, long-term kt=0.4, no restraint or imposed strain; supply appropriate SLS actions and verify independently.');
  if (p.equDx > 0 || p.equDy > 0) warnings.push('EQU checks compare separately supplied factored stabilising/destabilising moments about the same toe; user must generate all directions/combinations.');
  if (p.slN === 0) warnings.push(`Sliding normal force = N + ${gW > 1 ? 'footing and cover weight at γG,inf = 1.0' : 'footing and cover weight'} − γU·U from this case. Provide a separate minimum normal force or adverse sliding combinations.`);
  if (p.uplift > 0 && p.groundMode === 2) warnings.push('Undrained total-stress model: confirm that specified uplift is an external water action and is not double-counted in total overburden.');
  if (p.uplift > 0) warnings.push('Uniform uplift γU·U is applied in every check. It is favourable for bearing, so confirm γU for the bearing combination. Buoyancy, seepage and hydraulic failure require separate checks.');
  if (geo.settlement !== null) warnings.push('Settlement is an elastic influence-factor screening indicator only, not EC7 settlement verification.');
  if (geo.ground) warnings.push('Annex D: homogeneous soil, horizontal base and ground surface; no layered soil, slope or nearby excavation. Factors must be confirmed.');
  return {
    ground: geo.ground, settlement: geo.settlement, qRdUsed: geo.qRd, urBear: geo.urBear, be: geo.be, le: geo.le,
    Nslide: geo.Nslide, HRd: geo.HRd, p, B, L, cx, cy, h, ox, oy, lx, ly, clearance, localMx, localMy, outside, edge, scan,
    dx, dy, d, wu, w, wSlide, U, S, fcd, fyd, fctm, asx, asy, rows, punch, face, maxp, warnings, directions, ur, review,
  };
}

export const designStatus = r => r.ur > 1 + 1e-8 ? 'FAIL' : r.review ? 'REVIEW' : 'PASS';
