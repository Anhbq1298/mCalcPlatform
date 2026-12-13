// Seismic parameter form: reads/writes `vals` and keeps preset-controlled fields in step with the profile.
import { SG, EC, EC_IMPORTANCE, SG_IMPORTANCE } from './spectrum.mjs';
import { profileValues } from './examples.mjs';

export const FIELD_IDS = ['project', 'profile', 'ground', 'class', 'ag', 'gi', 's', 'tb', 'tc', 'td', 'tx', 'ty', 'qx', 'qy', 'system',
  'sgMethod', 'beta', 'weightMode', 'regular', 'modal', 'major', 'hScope', 'h', 'periodMode'];
const TEXT = new Set(['project', 'profile', 'ground', 'system', 'sgMethod', 'weightMode', 'periodMode']);
const EC_DEFAULT_AG = 0.25 * 9.81;
const byId = id => document.getElementById(id);

function options(profile) {
  const sg = profile === 'sg';
  byId('ground').innerHTML = Object.keys(sg ? SG : EC).map(k => `<option>${k}</option>`).join('');
  byId('class').innerHTML = (sg ? SG_IMPORTANCE : EC_IMPORTANCE).map(([v, label]) => `<option value="${v}">${label}</option>`).join('');
}

function lockPresets(sg) {
  for (const id of ['ag', 'gi', 's', 'tb', 'tc', 'td']) byId(id).disabled = sg;
  byId('betaLabel').classList.toggle('hidden', sg);
  byId('sgMethodLabel').classList.toggle('hidden', !sg);
}

export function writeVals(vals) {
  options(vals.profile);
  for (const id of FIELD_IDS) {
    const el = byId(id), v = vals[id];
    if (el.type === 'checkbox') el.checked = Boolean(v);
    else el.value = v === undefined || v === null || (typeof v === 'number' && Number.isNaN(v)) ? '' : String(v);
  }
  lockPresets(vals.profile === 'sg');
}

export function readVals() {
  const vals = {};
  for (const id of FIELD_IDS) {
    const el = byId(id);
    vals[id] = el.type === 'checkbox' ? el.checked : TEXT.has(id) ? el.value : el.value.trim() === '' ? NaN : Number(el.value);
  }
  return vals;
}

// Applies the side effects of changing profile, ground type or building class. Returns the updated vals.
export function presetChange(id, vals) {
  if (id === 'profile') {
    const sg = vals.profile === 'sg';
    const next = { ...vals, ...profileValues(vals.profile, sg ? 'D' : 'B', 1) };
    if (!sg) Object.assign(next, { ag: EC_DEFAULT_AG, class: 1, gi: 1 });
    return next;
  }
  if (id === 'ground') {
    const preset = profileValues(vals.profile, vals.ground, vals.class);
    return { ...vals, s: preset.s, tb: preset.tb, tc: preset.tc, td: preset.td };
  }
  if (id === 'class') return { ...vals, gi: Number(vals.class) };
  return vals;
}
