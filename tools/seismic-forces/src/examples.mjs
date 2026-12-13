// Default design state, sample rows and the published reference cases (JRC, BCA, Hilti).
import { G, SG, EC, SG_AGR, seismicWeight } from './spectrum.mjs';

export const makeStory = (i, z = 4 * i) => ({ name: 'L' + i, z, G: 20000, Q: 6000, psi: 0.3, phi: 0.8, w: 21440, lx: 40, ly: 30 });
export const makeComp = i => ({ name: 'C' + i, type: 3, w: 20, z: 30, ta: 0.2, ga: 1, qa: 1, critical: false });

export const sampleStories = () => Array.from({ length: 10 }, (_, i) => makeStory(i + 1));
export const sampleComponents = () => [
  { ...makeComp(1), name: 'Facade panel', type: 4, z: 36, qa: 2 },
  { ...makeComp(2), name: 'Roof parapet', type: 0, z: 40, w: 12, qa: 1 },
  { ...makeComp(3), name: 'MEP equipment', type: 8, z: 20, w: 30, qa: 1 },
];

// Spectrum fields that follow the selected profile, ground type and building class.
export function profileValues(profile, ground, cls) {
  const sg = profile !== 'ec';
  const set = sg ? SG : EC, key = set[ground] ? ground : sg ? 'D' : 'B';
  const [s, tb, tc, td] = set[key];
  const gi = sg ? (Number(cls) === 1.4 ? 1.4 : 1) : Number(cls) || 1;
  return { profile: sg ? 'sg' : 'ec', ground: key, class: gi, gi, s, tb, tc, td, ...(sg ? { ag: SG_AGR, beta: 0.2 } : {}) };
}

export function defaultVals() {
  return {
    project: 'Seismic action study', ...profileValues('sg', 'D', 1), tx: 1.2, ty: 1.4, qx: 1.5, qy: 1.5, system: 'rc',
    sgMethod: 'bc3', weightMode: 'loads', regular: false, modal: false, major: false, hScope: 0, h: 40, periodMode: 'res',
  };
}

export function defaultState(mode = 'story') {
  return { mode, vals: defaultVals(), stories: sampleStories(), components: sampleComponents(), bcaOnly: false };
}

// JRC 2012 EC8 worked examples §2.6.3 (Table 2.6.2): six-storey RC building, ground B, agR = 0.25g, q = 3.
export const jrcRows = () => [408, 396, 396, 396, 396, 372].map((m, i) => ({
  ...makeStory(i + 1, 4 + 3 * i), name: i === 5 ? 'Roof' : 'L' + (i + 1), w: m * G, lx: 30, ly: 14,
}));
export const jrcP = () => ({ profile: 'ec', ag: 0.25 * G, gi: 1, S: 1.2, tb: 0.15, tc: 0.5, td: 2, tx: 0.92, ty: 0.68, qx: 3, qy: 3, beta: 0.2 });

// BCA BC3:2013 example calculations pp. 9–13: 25-storey building, ground D, T = 3.3 s.
export const bcaRows = () => Array.from({ length: 25 }, (_, i) => {
  const G0 = 1664 * 7.05 + 1664 * 2.5 + 6016, Q = 1664 * 3.5, psi = 0.3, phi = i === 24 ? 1 : 0.8;
  return { ...makeStory(i + 2, 4 * (i + 1)), G: G0, Q, psi, phi, w: seismicWeight(G0, Q, psi, phi), lx: 52, ly: 32 };
});
export const bcaP = () => ({ profile: 'sg', ag: 0.175, gi: 1, S: 2.5, tb: 0.9, tc: 1.6, td: 4.6, tx: 3.3, ty: 3.3, qx: 1.5, qy: 1.5, beta: 0.2 });

export function exampleState(name, current = defaultState()) {
  const base = { ...current, vals: { ...current.vals }, bcaOnly: false };
  if (name === 'jrc') {
    Object.assign(base.vals, profileValues('ec', 'B', 1), { ag: 0.25 * G, beta: 0.2, tx: 0.92, ty: 0.68, qx: 3, qy: 3,
      system: 'other', weightMode: 'direct', regular: true, modal: true, major: false, hScope: 0 });
    return { ...base, mode: 'story', stories: jrcRows() };
  }
  if (name === 'bca') {
    Object.assign(base.vals, profileValues('sg', 'D', 1), { sgMethod: 'bc3', tx: 3.3, ty: 3.3, qx: 1.5, qy: 1.5,
      system: 'rc', weightMode: 'direct', regular: false, modal: false, major: false, hScope: 100 });
    return { ...base, mode: 'story', stories: bcaRows(), bcaOnly: true };
  }
  if (name === 'hilti') {
    Object.assign(base.vals, profileValues('ec', 'Custom', 1), { ag: 2.42, s: 1.35, tx: 1, ty: 1, h: 24, periodMode: 'res' });
    return { ...base, mode: 'comp', components: [{ ...makeComp(1), name: 'Pipe braced support', type: 8, w: 0.04 * G, z: 24, ta: 1, qa: 2 }] };
  }
  throw new Error('Unknown example: ' + name);
}
