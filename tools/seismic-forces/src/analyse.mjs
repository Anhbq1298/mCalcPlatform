// Pure analysis of a seismic-forces design state. No DOM access.
// state = { mode: 'story' | 'comp', vals, stories, components, bcaOnly } (see examples.mjs for defaults).
import { G, SG, SG_AGR, COMPONENT_TYPES, seismicWeight, lateralEligible, bc3Scope } from './spectrum.mjs';
import { solveStory, solveComp } from './solve.mjs';

const toNum = v => typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
const valid = (x, min = 0, max = Infinity) => Number.isFinite(x) && x >= min && x <= max;
const sum = a => a.reduce((s, v) => s + v, 0);

// Spectrum parameters. The Singapore profile fixes agR, γI (class), S, TB, TC, TD and β to BC3:2013 values.
export function params(vals) {
  const p = {
    profile: vals.profile === 'ec' ? 'ec' : 'sg', ground: String(vals.ground), ag: toNum(vals.ag), gi: toNum(vals.gi),
    S: toNum(vals.s), tb: toNum(vals.tb), tc: toNum(vals.tc), td: toNum(vals.td), tx: toNum(vals.tx), ty: toNum(vals.ty),
    qx: toNum(vals.qx), qy: toNum(vals.qy), beta: toNum(vals.beta), sgMethod: vals.sgMethod || 'bc3',
  };
  if (p.profile === 'sg') {
    const preset = SG[p.ground] ?? SG.D;
    [p.S, p.tb, p.tc, p.td] = preset;
    p.ground = SG[p.ground] ? p.ground : 'D';
    p.ag = SG_AGR;
    p.gi = toNum(vals.class) === 1.4 ? 1.4 : 1;
    p.beta = 0.2;
  }
  return p;
}

const note = (text, tone = 'notice') => ({ text, tone });

export function analyse(state) {
  const { vals } = state, p = params(vals), sg = p.profile === 'sg', errors = [], alerts = [];
  if (![p.ag, p.gi, p.S, p.tb, p.tc, p.td, p.tx, p.ty].every(x => valid(x, 1e-9)) || p.tb > p.tc || p.tc > p.td) {
    errors.push('Invalid spectrum / period inputs. Require positive values and TB ≤ TC ≤ TD.');
  }
  return state.mode === 'comp' ? components(state, p, sg, errors, alerts) : storeys(state, p, sg, errors, alerts);
}

function storeys(state, p, sg, errors, alerts) {
  const { vals } = state;
  if (!valid(p.qx, 1) || !valid(p.qy, 1) || (!sg && !valid(p.beta, 0, 1))) errors.push('q must be ≥1; β must be 0–1.');
  const direct = vals.weightMode === 'direct';
  const rows = (state.stories ?? []).map(r => ({ ...r, w: direct ? toNum(r.w) : seismicWeight(r.G, r.Q, r.psi, r.phi) }));
  const bad = (r, i) => !valid(r.z, 1e-9) || !valid(r.w, 0) || !valid(r.lx, 0) || !valid(r.ly, 0)
    || (!direct && (!valid(r.G, 0) || !valid(r.Q, 0) || !valid(r.psi, 0, 1) || !valid(r.phi, 0, 1)))
    || (i && r.z <= rows[i - 1].z);
  if (!rows.length || rows.some(bad) || sum(rows.map(r => r.w)) <= 0) {
    errors.push('Storeys require ascending positive elevations, valid nonnegative weights/dimensions and total weight >0. ψ₂ and φ must be 0–1.');
  }
  const hInput = toNum(vals.hScope);
  if (!valid(hInput, 0) || (rows.length && hInput > rows.at(-1).z)) errors.push('BC3 habitable height must be 0 or within the modelled height.');
  if (errors.length) return { kind: 'story', p, errors, alerts };
  const H = rows.at(-1).z, eligible = lateralEligible(p, !!vals.regular, !!vals.modal);
  const hScope = hInput || H, applicable = bc3Scope(hScope, p.ground, p.gi);
  if (sg) {
    alerts.push(note(`2013 basis only; consolidated 2021 NA not verified. Project QP must approve spectrum convention. BC3 scope height = ${hScope.toFixed(2)} m${hInput === 0 ? ' (assumed highest modelled level).' : '.'}`));
    const basis = p.sgMethod === 'na' ? 'direct EC8 spectrum with 2013 SG parameters'
      : p.sgMethod === 'pure' ? 'literal BC3 §3.2 (no floor)' : 'BC3 elastic scaling + EC8/2013 NA descending-branch floor β=0.2 (hybrid)';
    alerts.push(note(`SG spectrum convention: ${basis}. Short-period expressions differ; confirm adopted project basis.`));
    alerts.push(vals.major ? note('Existing / very major A&A: manually assess scope under BC3 §1.1.')
      : applicable ? note('BC3 Fig.1: enhanced robustness screening applies for selected new-building height/ground/class.', 'good')
        : note('BC3 Fig.1: enhanced robustness screening not triggered for selected new building; confirm scope and other project requirements.'));
    const cap = vals.system === 'rc' ? 1.5 : vals.system === 'steel' ? 2 : Infinity;
    if (Math.max(p.qx, p.qy) > cap) alerts.push(note('q exceeds DCL reference limit; justify system / ductility and regularity before use.', 'bad'));
    if (Math.min(p.qx, p.qy) < 1.5) alerts.push(note('q below BC3 §3.3 reference minimum of 1.5; conservative force sensitivity only.'));
  }
  alerts.push(eligible
    ? note('Lateral-force eligibility: user-confirmed regularity/higher-mode criteria and both periods within limit.', 'good')
    : note('NOT ELIGIBLE for lateral-force design: use modal response spectrum analysis. Results below are illustrative only.', 'bad'));
  if (state.bcaOnly) alerts.push(note('BCA example: all 25 storeys reconstructed from Fig. 5. Exact spectrum used here; rounded 3.7% reproduction is isolated in Verification. NOT eligible for lateral-force design.', 'bad'));
  alerts.push(note('Planar or 3D model: when torsion is not modelled explicitly, apply the §4.3.3.2.4 amplification δ = 1 + 0.6x/Le instead of the floor torques. Vertical seismic action (§4.3.3.5.2) is not calculated.'));
  return { kind: 'story', p, errors, alerts, R: solveStory(rows, p), H, eligible, applicable, hScope, hInput, direct,
    regular: !!vals.regular, modal: !!vals.modal, major: !!vals.major };
}

function components(state, p, sg, errors, alerts) {
  const { vals } = state, H = toNum(vals.h), pm = vals.periodMode || 'res';
  const list = state.components ?? [];
  const bad = r => !valid(r.w, 0) || !valid(r.z, 0, H) || (pm === 'manual' && !valid(r.ta, 0))
    || !valid(r.ga, r.critical ? 1.5 : 1) || !valid(r.qa, 1, COMPONENT_TYPES[r.type]?.[1] || 1);
  if (!valid(H, 1e-9) || !list.length || list.some(bad)) errors.push('Require H>0, 0≤z≤H, W≥0, valid period, γₐ≥1 (critical ≥1.5) and 1≤qₐ≤type cap.');
  if (errors.length) return { kind: 'comp', p, errors, alerts };
  const a = p.ag * p.gi * p.S / G;
  const rows = list.map(r => ({ ...r, ...solveComp(r.w, r.z, H, r.ta, p.tx, p.ty, a, r.ga, r.qa, pm) }));
  if (rows.some(r => r.critical)) alerts.push(note('Critical / particularly dangerous items: simplified results are screening only. Use realistic supporting structure response spectra under EC8 §4.3.5.1(2)P.', 'bad'));
  if (rows.some(r => r.type === 8 && r.qa > 1)) alerts.push(note('Other / MEP qₐ >1 requires independent justification (e.g. relevant product or fastening provisions); Table 4.4 does not explicitly classify every MEP item.'));
  if (sg) alerts.push(note('SG ground parameters from BC3 used with EC8 §4.3.5 (2013 basis; 2021 NA not independently verified). The BC3 building-scope screen is not a blanket component exemption.'));
  alerts.push(note('Non-structural elements only; secondary structural members under EC8 §4.2.2 require a separate structural verification. Horizontal force magnitudes at component centre of mass; verify attachments, anchorage, load transfer, drift compatibility and governing direction separately.'));
  return { kind: 'comp', p, errors, alerts, H, pm, a, rows };
}
