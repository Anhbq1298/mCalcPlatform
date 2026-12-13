// Verification tab: live comparison of the engine against public worked examples.
import { benchmarkResults, jrcFactors, JRC_FACTORS } from './benchmarks.mjs';
import { table } from './report.mjs';

const fmt = (v, n = 2) => Number.isFinite(v) ? v.toFixed(n) : '—';

export function verificationHtml() {
  const cards = benchmarkResults().map((b, i) => `<div class="verification-card"><h3>${b.title}</h3><p>${b.desc} <a href="${b.url}" target="_blank" rel="noopener">Source ↗</a></p><button type="button" data-action="benchmark" data-index="${i}">Load inputs</button><p>${b.rows.filter(x => x.pass).length} / ${b.rows.length} quantities within tolerance</p><table class="results"><thead><tr><th>Quantity</th><th>Published</th><th>mPadFooting</th><th>Δ %</th><th>Result / notes</th></tr></thead><tbody>${b.rows.map(x =>
    `<tr><td>${x.name}</td><td>${x.reference} ${x.unit}</td><td>${fmt(x.actual, 3)}</td><td>${fmt(x.error * 100, 2)}%</td><td><b class="${x.pass ? 'ok' : 'bad'}">${x.pass ? 'MATCH' : 'DIFF'}</b> ${x.note}</td></tr>`).join('')}</tbody></table></div>`).join('');
  const jrc = table(['Case', 'Nq reference', 'Nq actual', 'Nγ reference', 'Nγ actual'], jrcFactors().map(r => [r.name, r.Nq, fmt(r.NqActual), r.Ng, fmt(r.NgActual)]));
  return `<h3>Public worked-example comparison</h3><p>Calculated live with this engine. Relative tolerance 2 %; published values are rounded. Agreement applies only to the listed quantities.</p>${cards}<p>Not validated here: full EC7 Annex D soil capacity, settlement, edge/corner punching, eccentric punching β, and all design combinations. This is a scoped benchmark, not certification.</p><h3>03 / JRC EC7 worked examples — Annex D bearing factors</h3><p>Table A.3.1, φ′k = 38°. Published Nq and Nγ only; not a validation of the entire strip footing calculation.</p>${jrc}<p><a href="${JRC_FACTORS.url}" target="_blank" rel="noopener">JRC EUR 26227 EN, worked examples</a></p><p>Release status: engineering preview. Annex D, eccentric punching, top steel, EQU and SLS extensions need project-specific review and independent validation.</p>`;
}
