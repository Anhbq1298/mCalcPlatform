// Design record for mPadFooting (schema 1):
// { values: { <input key>: number }, cases: [{ name, actions }], caseName, footingId, projectName, da1 }.
// Unknown top-level fields are preserved. Also converts standalone v1.0 project files (.mpf).
import { ACTION_KEYS, DA1_DEFAULTS, defaults } from './inputs.mjs';

const finite = (source, base) => Object.fromEntries(Object.entries(base).map(([k, v]) => [k, Number.isFinite(source?.[k]) ? source[k] : v]));

function cases(list, values) {
  if (!Array.isArray(list)) return [];
  return list.filter(c => typeof c?.name === 'string' && ACTION_KEYS.slice(0, 12).every(k => Number.isFinite(c.actions?.[k])))
    .map(c => ({ ...c, actions: finite(c.actions, Object.fromEntries(ACTION_KEYS.map(k => [k, values[k]]))) }));
}

export function emptyState() {
  return { values: defaults(), cases: [], caseName: 'LC 1', footingId: 'F01', projectName: '', da1: { ...DA1_DEFAULTS } };
}

export function migrate(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Invalid pad footing design.');
  const legacy = raw.app === 'mPadFooting';
  if (legacy && !raw.inputs) throw new Error('Invalid project');
  const { app: _app, version: _version, inputs: _inputs, meta: _meta, ...rest } = raw;
  const values = finite(legacy ? raw.inputs : raw.values, defaults());
  return {
    ...(legacy ? {} : rest),
    values,
    cases: cases(raw.cases, defaults()),
    caseName: (legacy ? raw.meta?.caseName : raw.caseName) || 'LC 1',
    footingId: (legacy ? raw.meta?.footing : raw.footingId) || 'F01',
    projectName: (legacy ? raw.meta?.project : raw.projectName) || '',
    da1: { ...DA1_DEFAULTS, ...(raw.da1 && typeof raw.da1 === 'object' ? raw.da1 : {}) },
  };
}
