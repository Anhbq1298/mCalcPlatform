// On-screen results: status metrics, check summary, punching scan and the expandable calculation report.
import { designStatus } from './calculate.mjs';

const fmt = (v, n = 2) => Number.isFinite(v) ? v.toFixed(n) : '—';
const ur = v => Number.isFinite(v) ? fmt(v) : '∞';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function metricsHtml(r) {
  const status = designStatus(r), pass = status !== 'FAIL', cls = status === 'PASS' ? 'ok' : pass ? 'warn' : 'bad';
  const metric = (label, value, unit, valueCls = '') => `<div class="metric"><small>${label}</small><strong class="${valueCls}">${value}</strong><div class="unit">${unit}</div></div>`;
  return metric('DESIGN STATUS', status, r.review ? 'Independent checks required' : 'Calculated checks only', cls)
    + metric('MAX UTILIZATION', ur(r.ur), 'Limit 1.00', pass ? 'ok' : 'bad')
    + metric('SLS PEAK PRESSURE', fmt(r.S.max, 1), `kPa / ${r.p.qallow} allowable`)
    + metric('ULS CONTACT AREA', fmt(r.U.area / (r.B * r.L) * 100, 1) + '%', fmt(r.U.area, 2) + ' m²');
}

export const errorMetricHtml = message => `<div class="metric" style="grid-column:1/-1"><small>INPUT / ANALYSIS ERROR</small><strong class="bad" style="font-size:16px">${esc(message)}</strong></div>`;

export const warningsHtml = r => r.warnings.map(s => `<div class="warning">${esc(s)}</div>`).join('');

export function summaryHtml(r) {
  let last = '';
  return '<table class="results"><thead><tr><th>Design check</th><th>Demand</th><th>Resistance / limit</th><th>UR</th><th>Status</th><th>Reference</th></tr></thead><tbody>'
    + r.rows.map(a => {
      const group = last !== a.group ? `<tr class="group"><td colspan="6">${esc(a.group)}</td></tr>` : '';
      last = a.group;
      const ok = a.ur <= 1 + 1e-8;
      const state = ok ? (r.edge && a.group.startsWith('Punching') ? 'REVIEW' : 'OK') : 'FAIL';
      return group + `<tr><td>${esc(a.name)}</td><td>${fmt(a.ed)} ${a.unit}</td><td>${fmt(a.rd)} ${a.unit}</td><td><b class="${ok ? 'ok' : 'bad'}">${ur(a.ur)}</b><div class="bar"><i class="${ok ? '' : 'fail'}" style="width:${Math.min(100, a.ur * 100)}%"></i></div></td><td class="status ${ok ? 'ok' : 'bad'}">${state}</td><td>${esc(a.ref)}</td></tr>`;
    }).join('') + '</tbody></table>';
}

export function punchingHtml(r) {
  if (r.outside) return '<div class="note">NOT CHECKED — load outside column.</div>';
  const { face, punch, maxp } = r;
  return `<div class="note">${r.scan ? '80 internal rounded perimeters scanned.' : 'No full internal perimeter available; edge/corner check required.'} ${r.edge ? 'Incomplete edge/corner assessment.' : ''} Critical a = ${fmt(maxp.a * 1000, 1)} mm; d = ${fmt(r.d, 1)} mm. W-based eccentric β; biaxial and edge cases require independent verification.</div><table class="results"><tr><th>a (mm)</th><th>u (m)</th><th>Soil reaction (kN)</th><th>Vred (kN)</th><th>β</th><th>vEd (MPa)</th><th>vRd (MPa)</th><th>UR</th></tr>${[face, ...punch].map(a =>
    `<tr ${a === maxp ? 'class="governing"' : ''}><td>${fmt(a.a * 1000, 1)}</td><td>${fmt(a.u)}</td><td>${a === face ? 'Not deducted' : fmt(a.reaction, 1)}</td><td>${fmt(a.V, 1)}</td><td>${fmt(a.beta)}</td><td>${fmt(a.v, 3)}</td><td>${fmt(a.r, 3)}</td><td class="${a.ur <= 1 ? 'ok' : 'bad'}">${fmt(a.ur, 3)}</td></tr>`).join('')}</table>`;
}

const section = (title, body, open = false) => `<details ${open ? 'open' : ''}><summary>${title}</summary><div>${body}</div></details>`;

export function detailsHtml(r) {
  const { p, U, S, directions, maxp } = r;
  const eq = [['Nbase (kN)', U.N, S.N], ['Mx,base (kNm)', U.Mx, S.Mx], ['My,base (kNm)', U.My, S.My], ['ex (mm)', U.ex * 1000, S.ex * 1000],
    ['ey (mm)', U.ey * 1000, S.ey * 1000], ['qmax (kPa)', U.max, S.max], ['qmin (kPa)', U.min, S.min], ['Contact (m²)', U.area, S.area]];
  const parts = [
    section('Design basis', 'EN 1992-1-1:2004+A1:2014 (first generation), EN 1997-1:2004+A1:2013. User-specified design actions or limited DA1 G + one Q helper. National Annex confirmation required. See design messages for limitations.', true),
    section('Geometry and load transfer', `<p>Column centre: (${p.ox}, ${p.oy}) mm; applied load: (${p.lx}, ${p.ly}) mm, both relative to footing centre.</p><p>Clear cantilevers: −X ${fmt(r.clearance.xn * 1000, 0)} / +X ${fmt(r.clearance.xp * 1000, 0)} mm; −Y ${fmt(r.clearance.yn * 1000, 0)} / +Y ${fmt(r.clearance.yp * 1000, 0)} mm.</p><p class="mono">Mx,base = Mx,input + Hy·h + N·Yload; My,base = My,input + Hx·h + N·Xload<br>ULS moments relative to column: Mx = ${fmt(r.localMx)} kNm; My = ${fmt(r.localMy)} kNm.</p>`),
    section('Base reactions &amp; equilibrium', `<table class="results"><tr><th>Quantity</th><th>ULS</th><th>SLS</th></tr>${eq.map(([a, b, c]) => `<tr><td>${a}</td><td>${fmt(b, 3)}</td><td>${fmt(c, 3)}</td></tr>`).join('')}<tr><td>Relative equilibrium residual</td><td>${U.err.toExponential(2)}</td><td>${S.err.toExponential(2)}</td></tr></table><p class="mono">q(x,y) = max(0, A + Bx·x + By·y) kPa\nULS A = ${fmt(U.q.coeff[0], 3)}; Bx = ${fmt(U.q.coeff[1], 3)}; By = ${fmt(U.q.coeff[2], 3)}\nB' = B − 2|ex| = ${fmt(r.be, 3)} m\nL' = L − 2|ey| = ${fmt(r.le, 3)} m\nqEd = N / (B' L') = ${fmt(U.N / (r.be * r.le), 2)} kPa\nULS uniform downward weight = ${fmt(r.wu, 3)} kPa\nSliding normal force = ${fmt(r.Nslide, 2)} kN (footing and cover weight at γ = min(γG, 1.0))</p>`),
  ];
  if (r.outside) {
    parts.push(section('Structural checks not performed', '<p>Load point outside column footprint. Separate load path analysis required.</p>'));
  } else {
    const keys = [['Effective depth (mm)', 'eff'], ['Provided As (mm²/m)', 'As'], ['Minimum As (mm²/m)', 'amin'], ['Required As (mm²/m)', 'areq'],
      ['MEd (kNm/m)', 'M'], ['MRd (kNm/m)', 'MR'], ['VEd (kN/m)', 'V'], ['vRd,c (MPa)', 'vr'], ['Full-stress anchorage (mm)', 'lb'], ['Available straight length (mm)', 'avail']];
    parts.push(section('Concrete &amp; steel', `<p>fcd = αcc fck / γc = ${fmt(r.fcd)} MPa; fyd = fyk / γs = ${fmt(r.fyd)} MPa. Rectangular stress block λ = 0.8, η = 1.0 (fck ≤ 50 MPa).</p><table class="results"><tr><th>Quantity</th><th>X</th><th>Y</th></tr>${keys.map(([a, b]) => `<tr><td>${a}</td>${directions.map(o => `<td>${fmt(o[b])}</td>`).join('')}</tr>`).join('')}</table><p class="mono">As,min = max(0.26 fctm/fyk, 0.0013) × 1000d\nMRd = As fyd min(0.95d, d − 0.4x); x = As fyd / (0.8 b fcd)\nvRd,c = max(0.18/γc × k(100ρfck)^(1/3), 0.035 k^(3/2)√fck)\nAnchorage assumes good bond, straight bars, full fyd, no reductions.</p>`));
    parts.push(section('Punching', `<p class="mono">dmean = ${fmt(r.d)} mm\nu(a) = 2(cx + cy) + 2πa\nVred = Ncolumn + wULS Ainside − Rsoil,inside\nvEd = β Vred / (u d)\nvRd = min(vRd,max, vRd,c × 2d/a)\nCritical a = ${fmt(maxp.a * 1000, 1)} mm; UR = ${fmt(maxp.ur, 3)}</p>`));
  }
  parts.push(section('References &amp; verification', '<p>EC7 §6.5.2, §6.5.3, §6.5.4, §6.6 and Annex D; EC2 §6.1, §6.2.2, §6.4.3–5, §8.4, §9.2, §9.3.1.1 and §9.8. Applicable National Annex and current code edition must be confirmed.</p>'));
  parts.push(section('Demand / resistance substitutions', `<p>Base pressure: N<sub>Ed</sub> = ${fmt(p.Nu, 2)} + ${fmt(r.wu, 3)} × ${fmt(r.B * r.L, 3)} = ${fmt(U.N, 2)} kN.</p><p>Effective area: A′ = ${fmt(r.be, 3)} × ${fmt(r.le, 3)} = ${fmt(r.be * r.le, 3)} m²; q<sub>Ed</sub> = ${fmt(U.N, 2)} / ${fmt(r.be * r.le, 3)} = ${fmt(U.N / (r.be * r.le), 2)} kPa.</p>${r.outside ? '' : directions.map(x => `<p>${x.name}: A<sub>s,prov</sub> = ${fmt(x.As, 2)} mm²/m; d = ${fmt(x.eff, 1)} mm; M<sub>Ed</sub> = ${fmt(x.M, 2)} kNm/m; M<sub>Rd</sub> = ${fmt(x.MR, 2)} kNm/m; V<sub>Rd,c</sub> = ${fmt(x.vr, 4)} × ${fmt(x.eff, 1)} = ${fmt(x.vr * x.eff, 2)} kN/m.</p>`).join('')}<p>Sliding uses the selected Annex D or supplied friction model. Independent adverse sliding combinations and separately factored EQU moments must be provided; see Batch for the envelope.</p>`));
  return parts.join('');
}
