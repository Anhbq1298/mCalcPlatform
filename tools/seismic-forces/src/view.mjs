// Result panels: KPIs, applicability notes, force schedule and charts for an analysis result.
import { storyCharts, componentCharts } from './charts.mjs';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (x, d = 2) => Number.isFinite(x)
  ? x !== 0 && Math.abs(x) < 0.01 ? x.toExponential(2) : x.toLocaleString('en-US', { minimumFractionDigits: Math.min(2, Math.max(0, d)), maximumFractionDigits: Math.min(2, Math.max(0, d)) })
  : '—';
const kpi = (label, value, unit = '', feature = false) => `<div class="kpi${feature ? ' feature' : ''}"><span>${label}</span><b>${value}</b><span>${unit}</span></div>`;
export const table = (headers, rows) => `<thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody>`;
const notice = a => `<div class="notice ${a.tone}">${esc(a.text)}</div>`;

// Errors and warnings stay visible; neutral notes collapse into "Design notes".
export function alertsHtml(last, notesOpen) {
  if (last.errors.length) return last.errors.map(text => notice({ text, tone: 'bad' })).join('');
  const info = last.alerts.filter(a => a.tone === 'notice'), rest = last.alerts.filter(a => a.tone !== 'notice');
  return rest.map(notice).join('') + (info.length ? `<details class="design-notes" ${notesOpen ? 'open' : ''}><summary>Design notes (${info.length})</summary>${info.map(notice).join('')}</details>` : '');
}

export function kpisHtml(last) {
  if (last.kind === 'story') {
    const { R } = last, xGoverns = R.bx >= R.by;
    const bx = kpi('Base shear X', fmt(R.bx, 0), 'kN · ' + fmt(R.bx / R.W * 100, 3) + '% W', xGoverns);
    const by = kpi('Base shear Y', fmt(R.by, 0), 'kN · ' + fmt(R.by / R.W * 100, 3) + '% W', !xGoverns);
    return (xGoverns ? bx : by) + kpi('Seismic weight W', fmt(R.W, 0), 'kN') + (xGoverns ? by : bx)
      + kpi('λ X / Y', fmt(R.lx, 2) + ' / ' + fmt(R.ly, 2)) + kpi('Base OTM X / Y', fmt(R.out[0].mx, 0) + ' / ' + fmt(R.out[0].my, 0), 'kNm (from X / Y forces)');
  }
  const max = k => Math.max(...last.rows.map(r => k(r)));
  return kpi('Envelope', fmt(max(r => r.env)), 'kN', true) + kpi('αS', fmt(last.a, 5), 'g-normalized')
    + kpi('Max Fx', fmt(max(r => r.x.f)), 'kN') + kpi('Max Fy', fmt(max(r => r.y.f)), 'kN');
}

export function outputHtml(last) {
  if (last.kind === 'story') {
    return table(['Level', 'z (m)', 'W (kN)', 'Fx (kN)', 'Fy (kN)', 'Vx (kN)', 'Vy (kN)', 'OTMx* (kNm)', 'OTMy* (kNm)', '±Tz, X (kNm)', '±Tz, Y (kNm)', 'ΣTz,X (kNm)', 'ΣTz,Y (kNm)'],
      last.R.out.slice().reverse().map(r => [esc(r.name), ...[r.z, r.w, r.fx, r.fy, r.vx, r.vy, r.mx, r.my, r.torx, r.tory, r.cumtorx, r.cumtory].map(v => fmt(v))]));
  }
  return table(['Component', 'z/H', 'Tₐ/T₁X', 'Tₐ/T₁Y', 'SₐX', 'SₐY', 'Fx (kN)', 'Fy (kN)', 'Envelope (kN)'],
    last.rows.map(r => [esc(r.name), fmt(r.z / last.H, 3), fmt(r.x.r, 3), fmt(r.y.r, 3), fmt(r.x.sa, 5), fmt(r.y.sa, 5), fmt(r.x.f, 3), fmt(r.y.f, 3), fmt(r.env, 3)]));
}

export const OUT_NOTE = {
  story: '*Overturning moment from X or Y forces at bottom of each storey; not global-axis moment labels. V sums forces at and above level. Tz per floor and cumulative torque at storey bottom; apply ± signs consistently per direction across all floors. For BC3 §5.1 add W and geometric imperfection effects; generic EC8 uses EN 1990 seismic combination (ψ₂, not ψE). Combine effects as ±EX ±0.3EY and ±0.3EX ±EY (or SRSS where appropriate).',
  comp: 'Envelope = max(Fx,Fy), not a combined biaxial demand. Critical items: screening only. For roof-mounted items above H, assess actual supporting level and project-specific dynamic model.',
};

export const chartsHtml = last => last.kind === 'story' ? storyCharts(last) : componentCharts(last);

export function statusText(last) {
  if (!last || last.errors.length) return { text: 'Invalid or incomplete inputs', bad: true };
  if (last.kind === 'story' && !last.eligible) return { text: 'Illustrative results · method ineligible', bad: true };
  if (last.alerts.some(a => a.tone === 'bad')) return { text: 'Calculated · review warnings', bad: true };
  return { text: 'Calculated · engineering review required', bad: false };
}
