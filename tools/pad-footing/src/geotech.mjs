// Geotechnical, stability and serviceability rows (EN 1997-1:2004 §6.5–6.6 and project screening checks).
import { annexD } from './annex-d.mjs';

const GEO = 'Geotechnical · EC7', STAB = 'Stability · project SLS', EQU = 'EQU · user-combined';

export function geotechChecks(g, add, warnings) {
  const { p, B, L, U, S, wSlide } = g;
  const be = B - 2 * Math.abs(U.ex), le = L - 2 * Math.abs(U.ey);
  // Sliding (§6.5.3): footing and cover weight are favourable, so they enter with γG,inf ≤ 1.0 while the
  // bearing check keeps the unfavourable factor gW. Uplift stays unfavourable (gU).
  const Nslide = p.Nu + wSlide * B * L;
  const ground = p.groundMode ? annexD(p, be, le, U.N, p.Hxu, p.Hyu, Nslide) : null;
  const qRd = ground ? ground.qrd : p.qRd;
  const urBear = qRd > 0 || ground
    ? add(GEO, 'ULS effective-area bearing', U.N / (be * le), qRd, 'kPa', '6.5.2 / Annex D') : null;
  if (qRd === 0 && !ground) warnings.push('ULS GEO bearing not checked: no design bearing resistance supplied. SLS allowable is not a substitute.');
  if (p.gcw === 0) warnings.push('Footing self-weight omitted. For benchmark reproduction only or when weight is explicitly included in input actions; verify net structural pressure separately.');
  add(GEO, 'SLS peak contact pressure', S.max, p.qallow, 'kPa', '6.6 / project limit');
  const slideN = p.slN > 0 ? Math.min(p.slN, Nslide) : Nslide;
  const HRd = ground ? ground.hrd : p.mu * slideN;
  add(GEO, 'ULS sliding (no passive resistance)', Math.hypot(p.Hxu, p.Hyu), HRd, 'kN', '6.5.3');

  const Sground = p.groundMode
    ? annexD({ ...p, gPhi: 1, gC: 1, gCu: 1, gR: 1, gRh: 1, slN: 0 }, B - 2 * Math.abs(S.ex), L - 2 * Math.abs(S.ey), S.N, p.Hxs, p.Hys)
    : null;
  const slRes = Sground ? Sground.hrd : p.mu * S.N;
  if (p.slFS > 0) add(STAB, 'SLS sliding FS', p.slFS * Math.hypot(p.Hxs, p.Hys), slRes, 'kN', 'Project FS');
  if (p.otFS > 0) {
    add(STAB, 'SLS overturning X edge', p.otFS * Math.abs(S.My), S.N * B / 2, 'kNm', 'Net resultant indicator; not EQU');
    add(STAB, 'SLS overturning Y edge', p.otFS * Math.abs(S.Mx), S.N * L / 2, 'kNm', 'Net resultant indicator; not EQU');
  }
  if (p.equDx > 0) add(EQU, 'EQU X moment equilibrium', p.equDx, p.equRx, 'kNm', 'EC0 EQU; user factored actions');
  if (p.equDy > 0) add(EQU, 'EQU Y moment equilibrium', p.equDy, p.equRy, 'kNm', 'EC0 EQU; user factored actions');
  let settlement = null;
  if (p.Es > 0) {
    // Elastic half-space screening: s = Δq B (1 − ν²) I / E.
    settlement = Math.max(0, S.N / (B * L) - p.qOver) * Math.min(B, L) * (1 - p.nuSoil ** 2) * p.settI / (p.Es * 1000) * 1000;
    add('Serviceability · screening', 'Elastic settlement (user I)', settlement, p.settLim, 'mm', 'Elastic screening only');
  }
  add(GEO, 'SLS contact loss', 100 * (1 - S.area / (B * L)), 100 - p.minContact, '%', 'Project limit');
  if (Math.abs(U.ex) > B / 3 || Math.abs(U.ey) > L / 3) warnings.push('EC7 6.5.4: eccentricity exceeds one-third of base dimension. Special precautions required.');
  if (U.area < B * L * (1 - 1e-8)) warnings.push('ULS partial contact: compression-only equilibrium used; rigid-base assumption must be appropriate.');
  if (S.area < B * L * (1 - 1e-8)) warnings.push('SLS partial contact: review settlement and rotation.');
  return { ground, qRd, urBear, settlement, be, le, Nslide, HRd };
}
