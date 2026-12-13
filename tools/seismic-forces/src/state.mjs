// Design state normalisation. Accepts platform inputs (schema 1) and the standalone v1.0 project files
// (.msflfrs / .msfnonlfrs) and returns { mode, vals, stories, components, bcaOnly, ...unknown fields }.
import { defaultState, defaultVals, profileValues } from './examples.mjs';

const BOOLEAN = ['regular', 'modal', 'major'];
const NUMERIC = ['ag', 'gi', 's', 'tb', 'tc', 'td', 'tx', 'ty', 'qx', 'qy', 'beta', 'hScope', 'h', 'class'];
const toNum = v => v === '' || v === null || v === undefined ? NaN : Number(v);
const rowsOf = (list, fallback) => Array.isArray(list) && list.length ? list.map(r => ({ ...r })) : fallback;

export function migrate(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Invalid seismic design.');
  const base = defaultState();
  const legacyMode = raw.module === 'mSeismicForcesNonLFRS' ? 'comp' : raw.module === 'mSeismicForcesLFRS' ? 'story' : undefined;
  const mode = raw.mode === 'comp' || raw.mode === 'story' ? raw.mode : legacyMode ?? 'story';
  const source = raw.vals && typeof raw.vals === 'object' ? raw.vals : {};
  const vals = { ...defaultVals(), ...source };
  for (const key of NUMERIC) if (key in source) vals[key] = toNum(source[key]);
  for (const key of BOOLEAN) vals[key] = Boolean(vals[key]);
  // Re-apply the fixed preset values of the selected profile (legacy files store the disabled fields as text).
  const preset = profileValues(vals.profile, vals.ground, vals.class);
  Object.assign(vals, vals.profile === 'sg' ? preset : { profile: 'ec', ground: preset.ground, class: preset.class });
  if (!['bc3', 'pure', 'na'].includes(vals.sgMethod)) vals.sgMethod = 'bc3';
  if (!['loads', 'direct'].includes(vals.weightMode)) vals.weightMode = 'loads';
  if (!['res', 'rigid', 'manual'].includes(vals.periodMode)) vals.periodMode = 'res';
  const { module: _module, version: _version, ...rest } = raw;
  return {
    ...rest, mode, vals,
    stories: rowsOf(raw.stories, base.stories),
    components: rowsOf(raw.components, base.components),
    bcaOnly: mode === 'story' && Boolean(raw.bcaOnly),
  };
}
