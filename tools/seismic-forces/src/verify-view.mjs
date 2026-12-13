// Verification tab: runs the suite for the active mode and tabulates matches and documented source variances.
import { verification } from './verification.mjs';
import { table } from './view.mjs';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (x, d = 5) => Number.isFinite(x)
  ? x !== 0 && Math.abs(x) < 0.01 ? x.toExponential(2) : x.toLocaleString('en-US', { maximumFractionDigits: Math.min(2, d) })
  : '—';
const kpi = (label, value, unit = '') => `<div class="kpi"><span>${label}</span><b>${value}</b><span>${unit}</span></div>`;

const NOTE = {
  story: 'BCA 25-storey reproduction uses the published 3.7% only in tests; exact design calculations remain unchanged. BC3 charts use nominal 0.018g; §3.1 uses 0.175 m/s². T = 3.3 s is ineligible. Consolidated 2021 NA and live ETABS comparison remain unverified.',
  comp: 'Hilti printed Sa differs from exact arithmetic; the final force rounds to the published 0.36 kN. Singapore component tests are analytical, not a published Singapore component example. Consolidated 2021 NA remains unverified.',
};

export function verificationHtml(mode) {
  const rows = verification(mode);
  const variance = rows.filter(r => r.category === 'Source discrepancy'), other = rows.filter(r => r.category !== 'Source discrepancy');
  return `<div class="kpis">${kpi('Numerical checks matched', other.filter(r => r.pass).length + ' / ' + other.length)}${kpi('Source discrepancies', variance.length, 'Not counted as PASS')}${kpi('Unexpected failures', other.filter(r => !r.pass).length)}</div>`
    + `<div class="notice notice">${esc(NOTE[mode])}</div>`
    + `<div class="tablewrap"><table>${table(['Group / check', 'Reference', 'Calculated', 'Absolute difference', 'Tolerance', 'Status', 'Note'], rows.map(r => [
      esc(r.category + ' / ' + r.name), fmt(r.ref) + ' ' + r.unit, fmt(r.got) + ' ' + r.unit, fmt(r.err), r.tol.toExponential(2),
      `<b class="${r.pass ? 'pass' : 'fail'}">${r.pass ? 'MATCH' : r.category === 'Source discrepancy' ? 'SOURCE VARIANCE' : 'FAIL'}</b>`, esc(r.note)]))}</table></div>`;
}
