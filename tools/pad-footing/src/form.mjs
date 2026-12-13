// Input panels for mPadFooting, generated from SECTIONS / LOADS. Values are read and written by key.
import { SECTIONS, LOADS, DA1_DEFAULTS } from './inputs.mjs';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function field([key, label, value, unit, options]) {
  if (options) {
    return `<label class="field wide"><span>${esc(label)}</span><select id="${key}">${options.map(([v, text]) =>
      `<option value="${v}" ${v === value ? 'selected' : ''}>${esc(text)}</option>`).join('')}</select></label>`;
  }
  return `<label class="field"><span>${esc(label)}</span><input type="number" step="any" id="${key}" value="${value}"><span class="unit">${unit}</span></label>`;
}

const LOAD_NOTE = 'N positive downward; signed Mx/My produce pressure toward +Y/+X (pressure-moment convention, not right-hand vector signs). Mx/My are specified at the load point, not at the footing centre. Hx/Hy add overturning H × footing thickness. Input already-combined actions, excluding footing and cover weight.';

function actionsTable() {
  return `<div class="fields"><table class="loadtable"><tr><th>Action</th><th>ULS</th><th>SLS</th></tr>${LOADS.map(([k, l, u, s]) =>
    `<tr><td>${l}</td><td><input type="number" step="any" id="${k}u" value="${u}" aria-label="${l} ULS"></td><td><input type="number" step="any" id="${k}s" value="${s}" aria-label="${l} SLS"></td></tr>`).join('')}</table></div><div class="note">${LOAD_NOTE}</div>`;
}

function da1Panel() {
  const input = (id, label) => `<label>${label} <input id="${id}" type="number" step="any" value="${DA1_DEFAULTS[id]}"></label>`;
  return `<details class="panel input-group da1"><summary>DA1 combination helper · EC7 recommended factors</summary><div class="fields"><p class="note">One permanent source + one leading variable action. Factors apply to the complete source, not individual components. Adds C1/C2 to the batch. Does not generate all load patterns or EQU. Requires an Annex D ground model.</p><table class="loadtable"><tr><th>Action</th><th>Gk</th><th>Qk</th></tr>${LOADS.map(([k, l]) =>
    `<tr><td>${l}</td><td><input id="G${k}" type="number" step="any" value="${DA1_DEFAULTS['G' + k]}"></td><td><input id="Q${k}" type="number" step="any" value="${DA1_DEFAULTS['Q' + k]}"></td></tr>`).join('')}</table>${
    input('daG1', 'G factor C1') + input('daQ1', 'Q factor C1') + input('daG2', 'G factor C2') + input('daQ2', 'Q factor C2')
    + input('daW1', 'Weight factor C1') + input('daW2', 'Weight factor C2')}<button type="button" data-action="da1">Add DA1 C1 / C2</button></div></details>`;
}

export function buildForm(host) {
  host.innerHTML = SECTIONS.map(section => {
    let body = section.actions ? actionsTable() : `<div class="fields">${section.fields.map(field).join('')}</div>`;
    if (section.loadPoint) body += '<div class="note">All X/Y offsets are measured from the footing centre. Load coordinates are independent of the column. <button type="button" data-action="centre-load">Centre load on column</button></div>';
    return section.advanced
      ? `<details class="panel input-group"><summary>${esc(section.title)}</summary>${body}</details>`
      : `<div class="panel"><div class="heading">${esc(section.title)}</div>${body}</div>`;
  }).join('') + da1Panel();
}

const byId = id => document.getElementById(id);

export function readValues(keys) {
  return Object.fromEntries(keys.map(k => [k, byId(k).value === '' ? NaN : Number(byId(k).value)]));
}

export function writeValues(values) {
  for (const [k, v] of Object.entries(values)) {
    const el = byId(k);
    if (el) el.value = Number.isFinite(v) ? String(v) : '';
  }
}

export const readDa1 = () => Object.fromEntries(Object.keys(DA1_DEFAULTS).map(k => [k, byId(k).value]));
export const writeDa1 = values => { for (const k of Object.keys(DA1_DEFAULTS)) if (k in values) byId(k).value = values[k]; };
