// Building blocks for the detailed calculation view: LaTeX equation lines, collapsible steps and the
// spectrum derivation shared by both modes. LaTeX is stored in data-tex and typeset on demand by the page.
import { G } from './spectrum.mjs';

export const TX = String.raw;
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const sum = a => a.reduce((s, v) => s + v, 0);

// At most two decimals; scientific notation keeps small non-zero values visible.
export const f = (v, d = 2) => Number.isFinite(v)
  ? v !== 0 && (Math.abs(v) < 0.01 || (Math.abs(v) < 1 && Math.abs(Math.round(v * 100) / 100 - v) > Math.abs(v) * 0.005))
    ? v.toExponential(2) : v.toLocaleString('en-US', { maximumFractionDigits: Math.min(2, d) })
  : '—';
export const val = (v, u = '') => `${f(v)}${u ? ' ' + u : ''}`;

const texClean = s => String(s).replace(/(\d),(?=\d{3}(?:\D|$))/g, '$1{,}')
  .replace(/(\d+(?:\.\d+)?)e([+-]?\d+)/g, (_, m, e) => `(${m}\\times10^{${Number(e)}})`)
  .replaceAll('×', '\\times ').replaceAll('−', '-').replace(/(?<!\\)\bmax\(/g, '\\max(');
const math = (s, cls = '') => `<div class="${cls} latex-line" data-tex="${esc(texClean(s))}">${esc(s)}</div>`;
const UNITS = { 'm/s²': TX`\mathrm{m/s^2}`, kN: TX`\mathrm{kN}`, kNm: TX`\mathrm{kN\,m}`, m: TX`\mathrm m`, t: TX`\mathrm t` };

export function equation(label, formula, sub, result, unit = '', ref = '') {
  const shown = label === 'Force balance' && Math.abs(result) < 1e-10 ? 0 : result;
  return `<div class="calc-equation"><div class="eq-label">${label}${ref ? `<span>${ref}</span>` : ''}</div>${math(formula, 'eq-formula')}${math((formula.includes('=') ? '\\approx ' : '') + sub, 'eq-sub')}${math(TX`\approx ${f(shown)}${unit ? '\\;' + (UNITS[unit] || unit) : ''}`, 'eq-result')}</div>`;
}

// openState: Map of step key → open flag preserved across re-renders.
export const detail = (openState, key, title, summary, content, open = false) =>
  `<details class="calc-step" data-step="${key}" ${(openState.has(key) ? openState.get(key) : open) ? 'open' : ''}><summary><span class="step-title">${title}</span><span class="step-preview">${summary}</span></summary><div class="step-content">${content}</div></details>`;
export const note = s => `<p class="calc-note">${s}</p>`;
export const header = (a, b) => `<h3 class="calc-subhead">${a}${b ? ` <span>${b}</span>` : ''}</h3>`;
export const pair = (x, y) => `<div class="calc-pair"><div>${header('Direction X')}${x}</div><div>${header('Direction Y')}${y}</div></div>`;

// Branch-by-branch derivation of Sd(T); the adopted value Sd comes from the solver.
export function spec(p, T, q, Sd) {
  const A = p.ag * p.gi * p.S, bc = p.profile === 'sg' && p.sgMethod !== 'na';
  const t = f(T), Q = f(q), a = f(A), b = f(p.tb), c = f(p.tc), d = f(p.td);
  let branch, raw, expr, sub;
  if (T < p.tb) {
    branch = 'Rising branch';
    if (bc) { expr = TX`\frac{a_g S}{q}\left(1+\frac{1.5T}{T_B}\right)`; sub = TX`\frac{${a}}{${Q}}\left(1+1.5\times\frac{${t}}{${b}}\right)`; raw = A * (1 + 1.5 * T / p.tb) / q; }
    else { expr = TX`a_gS\left[\frac23+\frac{T}{T_B}\left(\frac{2.5}{q}-\frac23\right)\right]`; sub = TX`${a}\left[\frac23+\frac{${t}}{${b}}\left(\frac{2.5}{${Q}}-\frac23\right)\right]`; raw = A * (2 / 3 + T / p.tb * (2.5 / q - 2 / 3)); }
  } else if (T <= p.tc) {
    branch = 'Plateau'; expr = TX`\frac{2.5a_g S}{q}`; sub = TX`\frac{2.5\times ${a}}{${Q}}`; raw = 2.5 * A / q;
  } else if (T <= p.td) {
    branch = 'Constant velocity'; expr = TX`\frac{2.5a_g S}{q}\frac{T_C}{T}`; sub = TX`\frac{2.5\times ${a}}{${Q}}\times\frac{${c}}{${t}}`; raw = 2.5 * A / q * p.tc / T;
  } else {
    branch = 'Constant displacement'; expr = TX`\frac{2.5a_g S}{q}\frac{T_C T_D}{T^2}`; sub = TX`\frac{2.5\times ${a}}{${Q}}\times\frac{${c}\times ${d}}{${t}^2}`; raw = 2.5 * A / q * p.tc * p.td / T ** 2;
  }
  const floor = T > p.tc && (!bc || p.sgMethod !== 'pure'), ar = p.ag * p.gi;
  return note(`${branch} · T = ${t} s; q = ${Q}. ${bc ? 'BC3 elastic spectrum scaled by γI/q.' : 'EC8 design spectrum.'}`)
    + equation('Unbounded spectral ordinate', TX`S_{d,\mathrm{raw}} = ` + expr, sub, raw, 'm/s²', bc ? 'BC3 §3.2' : 'EC8 §3.2.2.5')
    + (floor
      ? equation('Lower bound', TX`S_{d,\min}=\beta a_g`, `${f(p.beta)} × ${f(ar)}`, p.beta * ar, 'm/s²')
        + equation('Adopted spectral ordinate', TX`S_d=\max(S_{d,\mathrm{raw}},S_{d,\min})`, `max(${f(raw)}, ${f(p.beta * ar)})`, Sd, 'm/s²')
      : equation('Adopted spectral ordinate', TX`S_d=S_{d,\mathrm{raw}}`, f(raw), Sd, 'm/s²'));
}

export function common(p) {
  return equation('Design ground acceleration', TX`a_g=\gamma_I a_{gR}`, `${f(p.gi)} × ${f(p.ag)}`, p.ag * p.gi, 'm/s²')
    + equation('Ground acceleration ratio', TX`\alpha=\frac{a_g}{g}`, TX`\frac{${f(p.ag * p.gi)}}{${f(G)}}`, p.ag * p.gi / G)
    + equation('Ground amplification', TX`\alpha S=\frac{a_g}{g}S`, `${f(p.ag * p.gi / G)} × ${f(p.S)}`, p.ag * p.gi * p.S / G)
    + note(`Ground ${esc(p.ground)} · S = ${f(p.S)} · T<sub>B</sub> = ${f(p.tb)} s · T<sub>C</sub> = ${f(p.tc)} s · T<sub>D</sub> = ${f(p.td)} s. Displayed values are rounded to at most 2 decimal places (scientific notation for small values). Substitutions are approximate; the solver uses full precision.`);
}
