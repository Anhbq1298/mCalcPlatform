// SVG charts: response spectrum, force distributions and the schematic elevation. Pure string builders.
import { G, elastic, spectrum } from './spectrum.mjs';
import { solveComp } from './solve.mjs';

const BLUE = '#2B3A8C', TEAL = '#168077', GREY = '#7f8ca2';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (x, d = 2) => Number.isFinite(x)
  ? x !== 0 && Math.abs(x) < 0.01 ? x.toExponential(2) : x.toLocaleString('en-US', { minimumFractionDigits: Math.min(2, Math.max(0, d)), maximumFractionDigits: Math.min(2, Math.max(0, d)) })
  : '—';

function lineChart(title, series, xmax, ymax, xlab, ylab) {
  const W = 460, H = 230, l = 52, r = 16, t = 18, b = 36;
  const x = v => l + v / xmax * (W - l - r), y = v => H - b - v / ymax * (H - t - b);
  let s = `<div class="chart"><b>${title}</b><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}">`;
  for (let i = 0; i <= 4; i++) {
    const a = i / 4;
    s += `<path d="M${l} ${y(a * ymax)}H${W - r} M${x(a * xmax)} ${t}V${H - b}" stroke="#d5ddda" fill="none"/><text x="${l - 5}" y="${y(a * ymax) + 4}" text-anchor="end" font-size="10" fill="#56636A">${fmt(a * ymax, ymax < 0.1 ? 3 : ymax < 4 ? 2 : ymax < 20 ? 1 : 0)}</text><text x="${x(a * xmax)}" y="${H - b + 15}" text-anchor="middle" font-size="10" fill="#56636A">${fmt(a * xmax, xmax < 0.1 ? 3 : xmax < 2 ? 2 : xmax < 12 ? 1 : 0)}</text>`;
  }
  s += `<path d="M${l} ${t}V${H - b}H${W - r}" fill="none" stroke="#56636A"/>`;
  for (const a of series) {
    s += `<polyline points="${a.data.map(v => `${x(v[0])},${y(v[1])}`).join(' ')}" fill="none" stroke="${a.color}" stroke-width="2.4"/>`;
    if (a.data.length <= 30) s += a.data.map(v => `<circle cx="${x(v[0])}" cy="${y(v[1])}" r="3" fill="${a.color}" stroke="white" stroke-width=".6"/>`).join('');
  }
  s += `<text x="${W / 2}" y="${H - 3}" font-size="10" text-anchor="middle">${xlab}</text><text x="12" y="12" font-size="10">${ylab}</text></svg><div class="muted">${series.map(a => `<span style="color:${a.color};margin-right:14px">● ${a.name}</span>`).join('')}</div></div>`;
  return s;
}

export function spectrumChart(p) {
  const xmax = Math.max(4, p.tx * 1.15, p.ty * 1.15, Math.min(p.td, 12));
  const ts = [...Array.from({ length: 151 }, (_, i) => xmax * i / 150), p.tb, p.tc, p.td, p.tx, p.ty].filter(t => t <= xmax).sort((a, b) => a - b);
  const series = [
    { name: 'Elastic × γI', color: GREY, data: ts.map(t => [t, elastic(t, p) * p.gi / G]) },
    { name: 'Design X', color: BLUE, data: ts.map(t => [t, spectrum(t, p.qx, p) / G]) },
    { name: 'Design Y', color: TEAL, data: ts.map(t => [t, spectrum(t, p.qy, p) / G]) },
  ];
  return lineChart('Horizontal response spectrum', series, xmax, Math.max(...series.flatMap(s => s.data.map(v => v[1]))) * 1.1, 'Period T (s)', 'S/g');
}

export function storyCharts(last) {
  const { R, p, H } = last;
  const series = [{ name: 'Fx', color: BLUE, data: [[0, 0], ...R.out.map(r => [r.fx, r.z])] }, { name: 'Fy', color: TEAL, data: [[0, 0], ...R.out.map(r => [r.fy, r.z])] }];
  return spectrumChart(p) + lineChart('Storey force distribution', series, Math.max(...R.out.flatMap(r => [r.fx, r.fy])) * 1.1, H * 1.05, 'Force (kN)', 'z (m)');
}

export function componentCharts(last) {
  const ratio = Array.from({ length: 101 }, (_, i) => i / 25);
  const series = [0, 0.5, 1].map((z, i) => ({ name: 'z/H = ' + z, color: [GREY, TEAL, BLUE][i],
    data: ratio.map(r => [r, solveComp(1, z, 1, r, 1, 1, last.a, 1, 1).x.sa]) }));
  return lineChart('Component acceleration amplification', series, 4, Math.max(last.a * 5.5, 1e-8) * 1.1, 'Tₐ / T₁', 'Sₐ');
}

// Schematic elevation with floor (or component) force arrows in the selected direction.
export function elevationSvg(last, axisName) {
  if (!last?.R && !last?.rows) return '<div class="empty-diagram">Enter valid parameters to display the elevation.</div>';
  const st = last.kind === 'story', axis = axisName.toLowerCase(), rows = st ? last.R.out : last.rows;
  const H = st ? rows.at(-1).z : last.H;
  const force = r => st ? r['f' + axis] : r[axis].f;
  const max = Math.max(0, ...rows.map(force));
  const top = 24, bottom = 280, x0 = 150, x1 = 235, sy = z => bottom - (bottom - top) * z / H, color = axisName === 'X' ? BLUE : TEAL;
  let s = `<svg viewBox="0 0 500 312" role="img" aria-label="Schematic elevation with ${axisName} horizontal ${st ? 'storey' : 'component'} forces"><defs><marker id="arrowhead" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6" fill="none" stroke="${color}" stroke-width="1.3"/></marker></defs><g font-family="inherit" font-size="11" fill="#56636A"><path d="M${x0} ${top}V${bottom}H${x1}V${top}Z" fill="#e2e8e5" stroke="#56636A" stroke-width="1.2"/><path d="M${x0 - 12} ${bottom}H${x1 + 12}" stroke="#1F2A30" stroke-width="2"/><path d="M35 ${top}V${bottom}M29 ${top}H41M29 ${bottom}H41" stroke="#56636A"/><text x="24" y="${(top + bottom) / 2}" transform="rotate(-90 24 ${(top + bottom) / 2})" text-anchor="middle">H = ${fmt(H, 2)} m</text><text x="${x0}" y="299">Seismic base</text><text x="210" y="15" fill="${color}">F${axisName} (kN)</text>`;
  for (let x = x0 - 8; x < x1 + 12; x += 10) s += `<path d="M${x} ${bottom}l-6 7" stroke="#56636A" stroke-width=".7"/>`;
  const stride = Math.max(1, Math.ceil(rows.length / Math.max(1, Math.floor((bottom - top) / 15))));
  if (!st) for (let i = 1; i < 4; i++) s += `<path d="M${x0} ${sy(i * H / 4)}H${x1}" stroke="#aab7b2" stroke-dasharray="4 3"/>`;
  let lastLabel = -100;
  [...rows].sort((a, b) => b.z - a.z).forEach((r, i) => {
    const y = sy(r.z), f = force(r), l = max ? f / max * 140 : 0;
    s += st ? `<path d="M${x0} ${y}H${x1}" stroke="#56636A" stroke-width=".8"/>` : `<rect x="${x1 - 8}" y="${y - 5}" width="16" height="10" fill="#D99A0F" stroke="#855700"/>`;
    s += f > 0 ? `<path d="M${x1 + 7} ${y}H${x1 + 7 + Math.max(2, l)}" stroke="${color}" stroke-width="1.5" marker-end="url(#arrowhead)"/>` : `<circle cx="${x1 + 7}" cy="${y}" r="2" fill="${color}"/>`;
    if (i % stride === 0 && y - lastLabel >= 14) {
      lastLabel = y;
      const label = String(r.name).length > 15 ? String(r.name).slice(0, 13) + '…' : String(r.name);
      s += `<text x="${x0 - 5}" y="${y + 3}" text-anchor="end">${esc(label)}</text><text x="${x1 + 17 + Math.max(2, l)}" y="${y + 3}" fill="${color}">${fmt(f, st ? 0 : 2)}</text>`;
    }
  });
  return s + `</g></svg><p class="muted">${st ? 'Floor arrows show individual Fᵢ, not cumulative storey shear.' : 'Markers show component elevations only; intermediate lines are schematic, not actual floors.'} Arrow lengths scaled to the largest force in the selected direction. Labels may be thinned at closely spaced levels; see the complete schedule.</p>`;
}
