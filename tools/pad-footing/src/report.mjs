// A4 report sheets, batch schedule and envelope. Pure HTML builders; ctx carries title-block text.
import { designStatus } from './calculate.mjs';
import { LOADS } from './inputs.mjs';
import { pressureBlock } from './pressure-svg.mjs';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v, n = 2) => Number.isFinite(v) ? v.toFixed(n) : v === Infinity ? '∞' : '—';
let serial = 0;

export const table = (headers, rows, cls = '') => `<table class="rt ${cls}"><thead><tr>${headers.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${row.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

const failed = a => a.ur > 1 + 1e-8;
const checks = r => table(['Design check', 'Demand', 'Resistance / limit', 'UR', 'Result'], r.rows.map(a => [esc(a.name),
  `${num(a.ed, 3)} ${a.unit}`, `${num(a.rd, 3)} ${a.unit}`, num(a.ur, 3),
  `<b class="${failed(a) ? 'bad' : 'ok'}">${failed(a) ? 'FAIL' : r.edge && a.group.startsWith('Punching') ? 'REVIEW' : 'OK'}</b>`]));
const statusClass = r => r.ur > 1 ? 'bad' : r.review ? 'warn' : 'ok';

function page(ctx, n, title, body, caseLabel = ctx.caseName) {
  return `<section class="report-page"><div class="titleblock"><div><b class="brand">m<span>Pad</span>Footing</b><small>REINFORCED CONCRETE · FOUNDATION DESIGN</small></div><div class="tb-meta">Project: ${esc(ctx.projectName || '—')}<br>Footing: ${esc(ctx.footingId || 'F01')} &nbsp; | &nbsp; Case: ${esc(caseLabel)}<br>EN 1992 / EN 1997 · v${esc(ctx.version)}</div></div><div class="report-title"><span>${String(n).padStart(2, '0')}</span><h2>${esc(title)}</h2></div>${body}<div class="report-footer">mEngineering · v${esc(ctx.version)} · Preliminary calculations / verify design scope <span>Sheet ${n}</span></div></section>`;
}

// results: [{ name, active?, index, r?, error? }]; controls adds Load / remove buttons for saved cases.
export function batchTable(results, controls = false) {
  return table(['Load case', 'ULS qmax (kPa)', 'SLS qmax (kPa)', 'ULS contact %', 'SLS contact %', 'Max UR', 'Status', ...(controls ? ['Actions'] : [])],
    results.map(c => [esc(c.name) + (c.active ? ' <small>(current)</small>' : ''),
      ...(c.r ? [num(c.r.U.max, 1), num(c.r.S.max, 1), num(c.r.U.area / (c.r.B * c.r.L) * 100, 1), num(c.r.S.area / (c.r.B * c.r.L) * 100, 1),
        num(c.r.ur, 3), `<b class="${statusClass(c.r)}">${designStatus(c.r)}</b>`]
        : ['—', '—', '—', '—', '—', `<span class="bad" title="${esc(c.error)}">ERROR</span>`]),
      ...(controls ? [c.active ? '—' : `<button type="button" data-action="load-case" data-index="${c.index - 1}">Load</button> <button type="button" data-action="remove-case" data-index="${c.index - 1}" aria-label="Remove ${esc(c.name)}">×</button>`] : [])]));
}

export function envelope(results) {
  const map = new Map();
  for (const c of results) {
    if (!c.r) continue;
    for (const row of c.r.rows) {
      const key = row.group + '|' + row.name;
      if (!map.has(key) || row.ur > map.get(key).row.ur) map.set(key, { c, row });
    }
  }
  return table(['Check', 'Governing case', 'Demand', 'Resistance', 'UR'], [...map.values()].map(({ c, row: a }) =>
    [esc(a.name), esc(c.name), `${num(a.ed, 3)} ${a.unit}`, `${num(a.rd, 3)} ${a.unit}`, num(a.ur, 3)]));
}

export function batchHtml(results) {
  return `<h3>Load case schedule</h3><p>All cases share current geometry, materials, reinforcement and resistance. Input each pair of already-combined ULS/SLS actions separately; the DA1 helper generates a limited G + one Q pair; other combinations must be supplied separately. Saved cases are snapshots of the applied actions and load coordinates.</p>${batchTable(results, true)}<h3>Envelope by check</h3>${results.some(c => c.error) ? '<p class="bad">One or more cases failed to calculate. Envelope is incomplete.</p>' : ''}${envelope(results)}`;
}

function groundSheet(a) {
  const g = a.ground;
  return `<h3>Ground resistance parameters</h3>${table(['Parameter', 'Value'], [
    ['Mode', ['Supplied', 'Annex D drained', 'Annex D undrained'][a.p.groundMode]], ['Effective area (m²)', num(a.be * a.le)],
    ['qRd (kPa)', num(a.qRdUsed)], ['γ tan φ / γ c / γ cu', `${a.p.gPhi} / ${a.p.gC} / ${a.p.gCu}`], ['γR bearing / sliding', `${a.p.gR} / ${a.p.gRh}`],
    ['Effective soil weight (kN/m³)', a.p.gammaEff], ['Overburden at base (kPa)', a.p.qOver], ['Uniform uplift (kN)', a.p.uplift],
    ['Sliding normal force (kN)', num(a.Nslide)], ['Sliding normal force override (kN)', a.p.slN], ['Settlement influence factor', a.p.settI],
    ['SLS crack limit (mm)', a.p.crackLim],
    ...(g ? Object.entries(g).filter(([k]) => !['qrd', 'hrd'].includes(k)).map(([k, v]) => [k, num(v, 3)]) : []),
  ])}<div class="formula">Drained: qRd = (c′d Nc sc ic + q′ Nq sq iq + 0.5 γ′ B′ Nγ sγ iγ)/γR. Undrained: qRd = ((π+2) cu,d sc ic + q)/γR. Base and surface horizontal. Sliding ignores passive resistance; footing and cover weight enter the sliding normal force with γ ≤ 1.0.</div>`;
}

const directionRows = [['Effective depth (mm)', 'eff'], ['Critical moment side', 'critical'], ['MEd (kNm/m)', 'M'], ['MRd (kNm/m)', 'MR'],
  ['Required As (mm²/m)', 'areq'], ['Provided As (mm²/m)', 'As'], ['Minimum As (mm²/m)', 'amin'], ['Critical shear side', 'shearSide'],
  ['VEd (kN/m)', 'V'], ['vRd,c (MPa)', 'vr'], ['Straight anchorage required (mm)', 'lb'], ['Available length (mm)', 'avail']];

export function buildReport(r, results, ctx) {
  const { p, U, S } = r, uid = 'rp' + ++serial;
  const p1 = `<h3>1. Design input</h3><div class="report-cols"><div>${table(['Geometry', 'Value'], [
    ['Footing X × Y', `${num(r.B * 1000, 0)} × ${num(r.L * 1000, 0)} mm`], ['Thickness', p.h + ' mm'], ['Column X × Y', `${p.cx} × ${p.cy} mm`],
    ['Column offset X / Y', `${p.ox} / ${p.oy} mm`], ['Load point X / Y', `${p.lx} / ${p.ly} mm`], ['Bottom cover', p.cover + ' mm']])}</div><div>${table(['Materials / ground', 'Value'], [
    ['Concrete', `C${p.fck} / fcd ${num(r.fcd)} MPa`], ['Steel', `${p.fyk} / fyd ${num(r.fyd)} MPa`], ['γc / γs / αcc', `${p.gc} / ${p.gs} / ${p.acc}`],
    ['Bottom steel X / Y', `H${p.px}@${p.sx} / H${p.py}@${p.sy}`], ['Top steel X / Y', `H${p.ptx}@${p.stx} / H${p.pty}@${p.sty}`],
    ['ULS qRd / SLS qallow', `${r.qRdUsed ? num(r.qRdUsed, 1) : 'not supplied'} / ${p.qallow} kPa`], ['μd / cover surcharge', `${p.mu} / ${num(p.surcharge)} kPa`]])}</div></div><h3>2. Applied actions at footing top</h3>${table(['Action', 'ULS', 'SLS'], LOADS.map(([k, l]) => [l, num(p[k + 'u']), num(p[k + 's'])]))}<p>Footing unit weight = ${p.gcw} kN/m³; ULS permanent weight factor = ${p.gW}. Uniform downward weight: ULS ${num(r.wu, 3)} kPa; SLS ${num(r.w, 3)} kPa. Signed pressure-moment convention: My toward +X; Mx toward +Y.</p><h3>3. Design summary</h3><div class="report-verdict"><b class="${statusClass(r)}">${designStatus(r)}</b><span>Governing UR: ${num(r.ur, 3)}</span><span>Calculated checks only</span></div>${checks(r)}`;
  const p2 = `<h3>4. Bearing contact pressure and equilibrium</h3>${pressureBlock(r, U, 'ULS', uid + 'u')}${pressureBlock(r, S, 'SLS', uid + 's')}${table(['Base equilibrium', 'ULS', 'SLS'], [
    ['Nbase (kN)', num(U.N), num(S.N)], ['Mx,base (kNm)', num(U.Mx), num(S.Mx)], ['My,base (kNm)', num(U.My), num(S.My)],
    ['ex / ey (mm)', `${num(U.ex * 1000, 1)} / ${num(U.ey * 1000, 1)}`, `${num(S.ex * 1000, 1)} / ${num(S.ey * 1000, 1)}`],
    ['Residual (relative)', U.err.toExponential(2), S.err.toExponential(2)]])}<div class="formula">Nbase = N + wBL; Mx,base = Mx + Hy·h + N·Yload; My,base = My + Hx·h + N·Xload.<br>q(x,y) = max(0, a + bx·x + by·y), integrated over the compression polygon to enforce equilibrium.</div>`;
  const p3 = `<h3>5. Geotechnical checks · EC7</h3><div class="formula">B′ = B − 2|ex| = ${num(r.be, 3)} m; L′ = L − 2|ey| = ${num(r.le, 3)} m<br>qEd = Nbase/(B′L′) = ${num(U.N, 2)}/(${num(r.be, 3)} × ${num(r.le, 3)}) = <b>${num(U.N / (r.be * r.le), 2)} kPa</b><br>ULS sliding HEd = √(Hx² + Hy²) = ${num(Math.hypot(p.Hxu, p.Hyu))} kN; HRd = ${num(r.HRd)} kN (normal force ${num(r.Nslide)} kN).</div><p>qEd (effective area) is distinct from peak contact stress. See the ground calculation sheet for Annex D factors and the sliding resistance. SLS peak pressure is checked against the project limit. Net-resultant stability indicators are not independent EQU; optional EQU compares user-factored toe moments.</p><h3>6. Flexure and one-way shear · EC2</h3>${r.outside ? '<p class="bad">Not checked: load outside column footprint.</p>'
    : table(['Quantity', 'X direction', 'Y direction'], directionRows.map(([l, k]) => [l, ...r.directions.map(a => typeof a[k] === 'number' ? num(a[k], k === 'vr' ? 3 : 2) : esc(a[k]))]))}<div class="formula">As,min = max(0.26 fctm/fyk, 0.0013) × bd<br>MRd = As fyd min(0.95d, d − 0.4x); x = As fyd/(0.8 b fcd)<br>vRd,c = max[(0.18/γc)k(100ρfck)^(1/3), 0.035k^(3/2)√fck]<br>VEd and MEd use ${p.stripMode ? 'full-width average' : 'peak transverse-edge'} 1 m strips and net pressure q − w.</div><h3>7. Punching shear · EC2 6.4</h3>${r.outside ? '<p>Not checked.</p>'
    : table(['Perimeter', 'a (mm)', 'u (m)', 'Vred (kN)', 'β', 'vEd (MPa)', 'vRd (MPa)', 'UR'], [['Column face', r.face], ['Critical internal', r.maxp]].map(([l, a]) =>
      [l, num(a.a * 1000, 1), num(a.u, 3), num(a.V), num(a.beta, 3), num(a.v, 3), num(a.r, 3), num(a.ur, 3)]))}<div class="formula">dmean = ${num(r.d, 1)} mm; u(a) = 2(cx + cy) + 2πa; vEd = βVred/(ud); β increment uses kM/W on rounded perimeter (absolute sum for biaxial screening). Face β uses 2d and unreduced N. vRd = min(vRd,max, vRd,c·2d/a) for internal perimeters.</div>`;
  const p4 = `<h3>8. Scope and design notes · engineering preview</h3>${r.warnings.map(w => `<p class="report-note">${esc(w)}</p>`).join('')}<h3>9. References</h3><p>EN 1992-1-1:2004+A1:2014 §§6.1, 6.2, 6.4, 8.4, 9.2, 9.3, 9.8; EN 1997-1:2004+A1:2013 §§6.5–6.6, Annex D. Applicable National Annex and code edition to be confirmed. Public benchmark comparisons are in the Verification tab.</p><p>Report layout inspired by the PROKON C15 product specification: independent ULS/SLS bearing diagrams and design output per case. No claim of identical algorithms or PROKON numerical validation.</p>`;
  const pages = [page(ctx, 1, 'Design data & summary', p1), page(ctx, 2, 'Bearing pressure diagrams', p2),
    page(ctx, 3, 'Design calculations', p3), page(ctx, 4, 'Design limitations & references', p4)];
  const saved = results.filter(c => !c.active);
  if (saved.length) {
    pages.push(page(ctx, 5, 'Batch case summary & envelope', `<p>Shared geometry and design parameters; user-entered ULS/SLS pairs. Every valid case has its own pressure and check sheets below.</p>${batchTable(results)}${results.some(c => c.error) ? '<p class="bad">Envelope incomplete — calculation errors present.</p>' : ''}<h3>Governing check by case</h3>${envelope(results)}`));
  }
  pages.push(page(ctx, pages.length + 1, 'Ground calculation · ' + ctx.caseName, groundSheet(r)));
  for (const c of saved) {
    if (!c.r) { pages.push(page(ctx, pages.length + 1, 'Case error · ' + c.name, `<p class="bad">${esc(c.error)}</p>`, c.name)); continue; }
    const a = c.r;
    pages.push(page(ctx, pages.length + 1, 'Pressure · ' + c.name, pressureBlock(a, a.U, 'ULS', 'batch' + ++serial) + pressureBlock(a, a.S, 'SLS', 'batch' + ++serial), c.name));
    pages.push(page(ctx, pages.length + 1, 'Checks · ' + c.name, `<h3>${esc(c.name)} · ${designStatus(a)}</h3>${table(['Action', 'ULS', 'SLS'], LOADS.map(([k, l]) => [l, num(a.p[k + 'u']), num(a.p[k + 's'])]))}${checks(a)}`, c.name));
    pages.push(page(ctx, pages.length + 1, 'Ground · ' + c.name, groundSheet(a), c.name));
  }
  return pages.join('');
}
