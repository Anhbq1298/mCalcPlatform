// Editable storey / component schedule. Rows carry data-row and data-key; the page applies edits to state.
import { COMPONENT_TYPES } from './spectrum.mjs';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shown = v => v === null || v === undefined || (typeof v === 'number' && Number.isNaN(v)) ? '' : v;

function cell(i, key, value, type = 'number', disabled = false) {
  return `<input aria-label="${key} row ${i + 1}" class="${type === 'text' ? 'name' : ''}" type="${type}" ${type === 'number' ? 'step="any"' : ''} value="${esc(shown(value))}" ${disabled ? 'disabled' : ''} data-row="${i}" data-key="${key}">`;
}
const head = cols => `<thead><tr>${cols.map(x => '<th>' + x + '</th>').join('')}</tr></thead>`;
const remove = i => `<button type="button" class="noPrint" data-action="remove-row" data-row="${i}" aria-label="Remove row ${i + 1}">×</button>`;

export const STORY_HINT = 'Elevations measured from seismic base; G includes self-weight + SDL. Input one effective Q factor per level or direct W. Lx/Ly are plan dimensions.';
export const COMP_HINT = 'Weight in kN; z from seismic base. Select component class; qₐ = 1 is a conservative default. For life-safety / dangerous items use the critical flag.';

export function storyTable(stories, direct) {
  const keys = direct ? ['w'] : ['G', 'Q', 'psi', 'phi'];
  return head(['Level', 'z (m)', ...(direct ? ['W (kN)'] : ['G (kN)', 'Q (kN)', 'ψ₂', 'φ']), 'Lx (m)', 'Ly (m)', ''])
    + `<tbody>${stories.map((r, i) => `<tr><td>${cell(i, 'name', r.name, 'text')}</td><td>${cell(i, 'z', r.z)}</td>${keys.map(k => `<td>${cell(i, k, r[k])}</td>`).join('')}<td>${cell(i, 'lx', r.lx)}</td><td>${cell(i, 'ly', r.ly)}</td><td>${remove(i)}</td></tr>`).join('')}</tbody>`;
}

export function componentTable(components, manual) {
  return head(['Component', 'Type (Table 4.4)', 'Wₐ (kN)', 'z (m)', 'Tₐ (s)', 'γₐ', 'qₐ', 'Critical', ''])
    + `<tbody>${components.map((r, i) => `<tr><td>${cell(i, 'name', r.name, 'text')}</td><td><select aria-label="Component type row ${i + 1}" data-row="${i}" data-key="type">${COMPONENT_TYPES.map((a, j) => `<option value="${j}" ${j === r.type ? 'selected' : ''}>${esc(a[0])} [≤${a[1]}]</option>`).join('')}</select></td>${['w', 'z', 'ta', 'ga', 'qa'].map(k => `<td>${cell(i, k, r[k], 'number', k === 'ta' && !manual)}</td>`).join('')}<td><input type="checkbox" ${r.critical ? 'checked' : ''} data-row="${i}" data-key="critical" aria-label="Critical component row ${i + 1}"></td><td>${remove(i)}</td></tr>`).join('')}</tbody>`;
}

// Applies one schedule edit to a row; returns true when the schedule must be redrawn (type change resets qa).
export function applyEdit(row, el) {
  const key = el.dataset.key;
  if (key === 'critical') { row.critical = el.checked; return false; }
  if (key === 'type') { row.type = Number(el.value); row.qa = 1; return true; }
  row[key] = key === 'name' ? el.value : el.value.trim() === '' ? NaN : Number(el.value);
  return false;
}
