// Input definitions for mPadFooting. Every key here is part of the saved design schema (schema 1).
// [key, label, default, unit, options?]. `options` renders a select whose values are numbers.
export const GROUND_MODES = [[0, 'Supplied qRd and μd'], [1, 'EC7 Annex D · drained'], [2, 'EC7 Annex D · undrained']];
export const STRIP_MODES = [[0, 'Peak transverse-edge 1 m strip'], [1, 'Full-width average strip']];

export const SECTIONS = [
  { title: 'Geometry', fields: [
    ['B', 'Footing length X', 3, 'm'], ['L', 'Footing length Y', 3, 'm'], ['h', 'Footing thickness', 650, 'mm'],
    ['cx', 'Column size X', 500, 'mm'], ['cy', 'Column size Y', 500, 'mm'],
    ['ox', 'Column centre X', 0, 'mm'], ['oy', 'Column centre Y', 0, 'mm'],
    ['cover', 'Bottom nominal cover', 75, 'mm'], ['top', 'Top nominal cover', 50, 'mm'],
  ] },
  { title: 'Load application point', loadPoint: true, fields: [['lx', 'Load point X', 0, 'mm'], ['ly', 'Load point Y', 0, 'mm']] },
  { title: 'Applied actions at footing top', actions: true, fields: [] },
  { title: 'Materials / National Annex', fields: [
    ['fck', 'Concrete fck', 32, 'MPa'], ['fyk', 'Rebar fyk', 500, 'MPa'], ['gc', 'γc', 1.5, ''], ['gs', 'γs', 1.15, ''],
    ['acc', 'αcc flexure', 0.85, ''], ['accp', 'αcc punching (0 = use flexure)', 0, ''],
    ['gcw', 'Concrete unit weight (0 = omit)', 25, 'kN/m³'], ['gW', 'ULS weight factor (unfavourable)', 1.35, ''],
    ['vmax', 'Punching vRd,max coefficient', 0.4, ''], ['beta', 'Minimum punching β', 1, ''],
  ] },
  { title: 'Bottom reinforcement (X lower layer)', fields: [
    ['px', 'X bar diameter', 20, 'mm'], ['sx', 'X bar spacing', 150, 'mm'], ['py', 'Y bar diameter', 20, 'mm'], ['sy', 'Y bar spacing', 150, 'mm'],
  ] },
  { title: 'Top reinforcement (X outer layer)', fields: [
    ['ptx', 'X top diameter (0 = absent)', 12, 'mm'], ['stx', 'X top spacing', 200, 'mm'],
    ['pty', 'Y top diameter (0 = absent)', 12, 'mm'], ['sty', 'Y top spacing', 200, 'mm'],
  ] },
  { title: 'Ground resistance · EC7', fields: [
    ['groundMode', 'Bearing / sliding model', 0, '', GROUND_MODES],
    ['qRd', 'ULS design bearing qRd (0 = absent)', 300, 'kPa'], ['qallow', 'SLS allowable contact pressure', 200, 'kPa'],
    ['mu', 'Design base friction μd (0 = none)', 0.45, ''], ['surcharge', 'Permanent cover load', 0, 'kPa'],
    ['minContact', 'SLS minimum contact', 100, '%'],
  ] },
  { title: 'Annex D soil parameters', advanced: true, fields: [
    ['phiK', 'Characteristic φ′', 30, '°'], ['cohK', 'Characteristic c′', 0, 'kPa'], ['cuK', 'Characteristic cu', 75, 'kPa'],
    ['gammaEff', 'Effective soil unit weight below base', 18, 'kN/m³'],
    ['qOver', 'Effective overburden at base (total if undrained)', 18, 'kPa'],
    ['deltaRatio', 'δd / φ′d (drained interface)', 0.67, ''],
  ] },
  { title: 'Ground partial factors', advanced: true, fields: [
    ['gPhi', 'γ tan φ′', 1, ''], ['gC', 'γ c′', 1, ''], ['gCu', 'γ cu', 1, ''],
    ['gR', 'γR bearing', 1, ''], ['gRh', 'γR sliding', 1, ''],
  ] },
  { title: 'Water uplift and sliding normal force', advanced: true, fields: [
    ['uplift', 'Base water uplift U (characteristic, uniform)', 0, 'kN'], ['gU', 'ULS uplift factor', 1.35, ''],
    ['slN', 'Independent sliding design normal N (0 = automatic)', 0, 'kN'],
  ] },
  { title: 'Serviceability and stability options', advanced: true, fields: [
    ['slFS', 'SLS minimum sliding FS (0 = off)', 0, ''], ['otFS', 'SLS minimum overturning FS (0 = off)', 0, ''],
    ['Es', 'Soil Young modulus (0 = off)', 0, 'MPa'], ['nuSoil', 'Soil Poisson ratio', 0.3, ''],
    ['settLim', 'Elastic settlement limit', 25, 'mm'], ['settI', 'Settlement influence factor', 1, ''],
    ['crackLim', 'SLS crack width limit (0 = off)', 0, 'mm'], ['stripMode', 'Strip model', 0, '', STRIP_MODES],
  ] },
  { title: 'EQU · user-factored toe moments', advanced: true, fields: [
    ['equDx', 'X destabilising moment (0 = off)', 0, 'kNm'], ['equRx', 'X stabilising moment', 0, 'kNm'],
    ['equDy', 'Y destabilising moment (0 = off)', 0, 'kNm'], ['equRy', 'Y stabilising moment', 0, 'kNm'],
  ] },
];

// [key, label, ULS default, SLS default]. Stored as `${key}u` and `${key}s`.
export const LOADS = [['N', 'N (kN)', 1300, 950], ['Mx', 'Mx (kNm)', 100, 70], ['My', 'My (kNm)', 150, 100],
  ['Hx', 'Hx (kN)', 40, 28], ['Hy', 'Hy (kN)', 25, 18]];

// Action-dependent keys that each load case stores as a snapshot.
export const ACTION_KEYS = ['Nu', 'Mxu', 'Myu', 'Hxu', 'Hyu', 'Ns', 'Mxs', 'Mys', 'Hxs', 'Hys', 'lx', 'ly',
  'gW', 'gPhi', 'gC', 'gCu', 'gR', 'gRh', 'gU', 'slN', 'equDx', 'equRx', 'equDy', 'equRy'];

export function defaults() {
  const out = {};
  for (const section of SECTIONS) for (const [key, , value] of section.fields) out[key] = value;
  for (const [key, , uls, sls] of LOADS) { out[key + 'u'] = uls; out[key + 's'] = sls; }
  return out;
}

export const DA1_DEFAULTS = { daG1: 1.35, daQ1: 1.5, daG2: 1, daQ2: 1.3, daW1: 1.35, daW2: 1,
  GN: 750, QN: 200, GMx: 0, QMx: 0, GMy: 0, QMy: 0, GHx: 0, QHx: 0, GHy: 0, QHy: 0 };

// DA1 Combination 1 / 2 action sets from one permanent source and one leading variable action.
// EC7 Annex A recommended factors: C1 A1+M1+R1, C2 A2+M2+R1. Throws on missing or invalid input.
export function da1Cases(base, da) {
  if (base.groundMode === 0) throw new Error('Select Annex D drained or undrained mode first.');
  const n = key => {
    const value = Number(da[key]);
    if (da[key] === '' || da[key] === null || !Number.isFinite(value)) throw new Error('Missing DA1 input: ' + key);
    return value;
  };
  return [1, 2].map(i => {
    const actions = { ...Object.fromEntries(ACTION_KEYS.map(k => [k, base[k]])),
      gW: n('daW' + i), gPhi: i === 1 ? 1 : 1.25, gC: i === 1 ? 1 : 1.25, gCu: i === 1 ? 1 : 1.4, gR: 1, gRh: 1,
      // C2 uses γG = 1.0 on every permanent action, including the water uplift source.
      gU: i === 1 ? base.gU : 1, slN: 0, equDx: 0, equRx: 0, equDy: 0, equRy: 0 };
    for (const [k] of LOADS) {
      actions[k + 'u'] = n('daG' + i) * n('G' + k) + n('daQ' + i) * n('Q' + k);
      actions[k + 's'] = n('G' + k) + n('Q' + k);
    }
    return actions;
  });
}
