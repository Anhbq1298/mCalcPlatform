// Verification suite: published examples (JRC, BCA, Hilti), BC3 chart ordinates, and analytical checks.
// Rows in category 'Source discrepancy' document known differences in the printed sources.
import {
  G as g,
  SG,
  EC,
  elastic,
  spectrum,
  lam,
  seismicWeight,
  lateralEligible,
  bc3Scope,
  directionCases,
} from './spectrum.mjs';
import { distribute, solveStory, solveComp } from './solve.mjs';
import { jrcRows, jrcP, bcaRows, bcaP } from './examples.mjs';
import { BCA_F, BCA_V, BCA_M, BCA_TX, BCA_TY, BCA_CUM_TX, BCA_CUM_TY, BC3_CHART } from './verification-data.mjs';

const sum = a => a.reduce((s, v) => s + v, 0);
const COMPONENT = /^(Component|Hilti)/;

// mode 'story' returns building checks; 'comp' returns component checks.
export function verification(mode = 'story') {
  let out = [];
  function check(name, ref, got, tol, unit = '', note = '', category = 'Numerical') {
    let err = Math.abs(got - ref),
      pass = Number.isFinite(got) && err <= tol + 1e-10;
    out.push({ name, ref, got, tol, unit, note, pass, err, category });
  }
  let c = (name, ref, got, tol = 1e-9, unit = '', note = '') =>
    check(name, ref, got, tol, unit, note, 'Code / analytical');
  let j = solveStory(jrcRows(), jrcP());
  check('JRC base shear X', 2676, j.bx, 5, 'kN', 'Rounded masses/periods', 'JRC published');
  check('JRC base shear Y', 3621, j.by, 5, 'kN', 'Rounded masses/periods', 'JRC published');
  let fx = [162, 276, 394, 512, 630, 703],
    fy = [220, 373, 533, 692, 852, 951];
  j.out.forEach((r, i) => {
    check('JRC ' + r.name + ' Fx', fx[i], r.fx, 2, 'kN', '', 'JRC published');
    check('JRC ' + r.name + ' Fy', fy[i], r.fy, 2, 'kN', '', 'JRC published');
  });
  let b = bcaP(),
    br = bcaRows(),
    B = solveStory(br, b);
  check('BCA total weight', 582973, B.W, 0.5, 'kN', '', 'BCA published');
  check('BCA ΣWz', 30331392, B.D, 1, 'kNm', '', 'BCA published');
  check(
    'BCA exact base shear vs printed',
    21570,
    B.bx,
    1,
    'kN',
    'SOURCE VARIANCE: printed coefficient 3.7%; exact 0.175 m/s² gives 3.6038%.',
    'Source discrepancy',
  );
  check(
    'BCA exact elastic vs printed %g',
    5.5,
    (elastic(3.3, b) / g) * 100,
    0.005,
    '%g',
    'SOURCE VARIANCE: published graph uses nominal 0.018g, then rounds.',
    'Source discrepancy',
  );
  let nominal = { ...b, ag: 0.018 * g };
  check(
    'BCA nominal graph 5.5% (round 1 decimal)',
    5.5,
    Math.round((elastic(3.3, nominal) / g) * 100 * 10) / 10,
    1e-9,
    '%g',
    '',
    'BCA reproduction',
  );
  check('BCA rounded 5.5% / 1.5 → 3.7%', 3.7, Math.round((5.5 / 1.5) * 10) / 10, 1e-9, '%g', '', 'BCA reproduction');
  let b0 = 0.037 * B.W,
    bb = distribute(br, b0, b0);
  check('BCA rounded coefficient base shear', 21570, b0, 0.5, 'kN', '', 'BCA reproduction');

  bb.forEach((r, i) => {
    for (let [label, ref, got, tol, unit] of [
      ['F', BCA_F[i], r.fx, 0.55, 'kN'],
      ['V below', BCA_V[i], r.vx, 0.55, 'kN'],
      ['M below', BCA_M[i], r.mx, 1, 'kNm'],
      ['T from X force', BCA_TX[i], r.torx, 0.55, 'kNm'],
      ['T from Y force', BCA_TY[i], r.tory, 0.55, 'kNm'],
    ])
      check(
        'BCA ' + r.name + ' ' + label,
        ref,
        got,
        tol,
        unit,
        'Uses printed 3.7%; Fig. 7–9; torque labels mapped by perpendicular eccentricity',
        'BCA reproduction',
      );
  });
  bb.forEach((r, i) => {
    check(
      'BCA ' + r.name + ' cumulative torque from X',
      BCA_CUM_TX[i],
      r.cumtorx,
      1,
      'kNm',
      'Fig. 10, perpendicular dimension',
      'BCA reproduction',
    );
    check(
      'BCA ' + r.name + ' cumulative torque from Y',
      BCA_CUM_TY[i],
      r.cumtory,
      1,
      'kNm',
      'Fig. 10, perpendicular dimension',
      'BCA reproduction',
    );
  });
  check('BCA base torque from X', 34512, bb[0].cumtorx, 1, 'kNm', '', 'BCA reproduction');
  check('BCA base torque from Y', 56082, bb[0].cumtory, 1, 'kNm', '', 'BCA reproduction');
  // BC3 charts use nominal 0.018g, unlike §3.1's 0.175 m/s². Compare printed ordinates at selected points.
  for (let [k, pairs] of Object.entries(BC3_CHART)) {
    let [S, tb, tc, td] = SG[k],
      p = { ...b, S, tb, tc, td, ag: 0.018 * g };
    for (let [T, v] of pairs)
      check(
        'BC3 Fig. 3–5 ' + k + ' T=' + T,
        v,
        (elastic(T, p) / g) * 100,
        0.0051,
        '%g',
        T === 1.4 && k !== 'D'
          ? 'SOURCE VARIANCE: printed 1.4 s ordinate corresponds to 1.3 s by Eq. spectrum.'
          : 'Nominal graph acceleration only',
        T === 1.4 && k !== 'D' ? 'Source discrepancy' : 'BCA reproduction',
      );
  }
  let h = solveComp(0.04 * g, 1, 1, 1, 1, 1, (2.42 * 1.35) / g, 1, 2);
  check('Hilti A', 5.5, h.x.amp, 1e-10, '', '', 'Hilti published');
  check(
    'Hilti Sa printed',
    1.8,
    h.x.sa,
    0.005,
    '',
    'SOURCE VARIANCE: 2.42×1.35×5.5/9.81 = 1.83165; no exact match to printed intermediate.',
    'Source discrepancy',
  );
  check(
    'Hilti exact force rounded 2dp',
    0.36,
    Math.round(h.x.f * 100) / 100,
    1e-9,
    'kN',
    'Exact 40 kg weight',
    'Hilti published',
  );
  check('Hilti printed arithmetic', 0.36, (1.8 * 0.4) / 2, 1e-9, 'kN', 'Printed 0.1 kN/m × 4 m', 'Hilti published');
  // Analytical values (independent simple hand calculations).
  for (let [k, [S, tb, tc, td]] of Object.entries(SG)) {
    for (let gi of [1, 1.4]) {
      let p = { ...b, S, tb, tc, td, gi, beta: 0.2, sgMethod: 'na' };
      let A = 0.175 * gi * S;
      for (let [T, v] of [
        [0, (A * 2) / 3],
        [tb / 2, A * (2 / 3 + 0.5 * (2.5 / 1.5 - 2 / 3))],
        [tb, (A * 2.5) / 1.5],
        [tc, (A * 2.5) / 1.5],
        [td, Math.max(0.2 * 0.175 * gi, (((A * 2.5) / 1.5) * tc) / td)],
        [2 * td, Math.max(0.2 * 0.175 * gi, (((A * 2.5) / 1.5) * tc) / td / 4)],
        [1000, 0.2 * 0.175 * gi],
      ])
        c('EC8 ' + k + ' γ=' + gi + ' T=' + T, v, spectrum(T, 1.5, p));
      for (let T of [tb, tc, td]) {
        let left = spectrum(T - 1e-8, 1.5, p),
          right = spectrum(T + 1e-8, 1.5, p);
        c('Spectrum continuity ' + k + ' γ=' + gi + ' T=' + T, left, right, 1e-6);
      }
      c(
        'BC3 literal long period ' + k + ' γ=' + gi,
        (((A * 2.5) / 1.5) * tc * td) / 10000,
        spectrum(100, 1.5, { ...p, sgMethod: 'pure' }),
      );
      c('BC3 hybrid floor ' + k + ' γ=' + gi, 0.2 * 0.175 * gi, spectrum(100, 1.5, { ...p, sgMethod: 'bc3' }));
    }
  }
  for (let [k, [S, tb, tc, td]] of Object.entries(EC)) {
    if (k === 'Custom') continue;
    let p = { ...jrcP(), S, tb, tc, td };
    c('EC8 ' + k + ' zero-period', (p.ag * S * 2) / 3, spectrum(0, 3, p));
    c('EC8 ' + k + ' plateau', (p.ag * S * 2.5) / 3, spectrum(tc, 3, p));
    c('EC8 ' + k + ' long period floor', p.ag * 0.2, spectrum(100, 3, p));
  }
  for (let [T, tc, N, sg, v] of [
    [0.4, 0.5, 1, false, 1],
    [0.4, 0.5, 2, false, 1],
    [1, 0.5, 3, false, 0.85],
    [1.00001, 0.5, 3, false, 1],
    [1, 0.5, 3, true, 1],
    [0.99999, 0.5, 3, true, 0.85],
  ])
    c('Lambda ' + [T, tc, N, sg].join('/'), v, lam(T, tc, N, sg));
  for (let [T, tc, sg, regular, higher, v] of [
    [1.999, 1.6, true, true, true, 1],
    [2, 1.6, true, true, true, 0],
    [2, 0.5, false, true, true, 1],
    [2.001, 0.5, false, true, true, 0],
    [0.7, 0.15, false, true, true, 0],
    [1, 1.6, true, false, true, 0],
    [1, 1.6, true, true, false, 0],
  ])
    c(
      'Eligibility ' + [T, tc, sg, regular, higher].join('/'),
      v,
      +lateralEligible({ ...b, profile: sg ? 'sg' : 'ec', tx: T, ty: T, tc }, regular, higher),
    );
  for (let H of [19.99, 20, 20.01])
    for (let ground of ['C', 'D', 'S1'])
      for (let gi of [1, 1.4])
        c(
          'BC3 scope ' + [H, ground, gi].join('/'),
          +(H > 20 && (gi === 1.4 || ground !== 'C')),
          +bc3Scope(H, ground, gi),
        );
  for (let [psi, phi] of [
    [0.3, 1],
    [0.3, 0.8],
    [0.3, 0.5],
    [0.6, 1],
    [0.6, 0.8],
    [0.6, 0.5],
    [0.8, 1],
    [0, 1],
  ])
    c('Mass ψ₂=' + psi + ' φ=' + phi, 1000 + 500 * psi * phi, seismicWeight(1000, 500, psi, phi));
  let hand = distribute(
    [
      { z: 4, w: 100, lx: 20, ly: 10 },
      { z: 8, w: 200, lx: 20, ly: 10 },
    ],
    100,
    50,
  );
  for (let [i, key, v] of [
    [0, 'fx', 20],
    [1, 'fx', 80],
    [0, 'fy', 10],
    [1, 'fy', 40],
    [0, 'vx', 100],
    [1, 'vx', 80],
    [0, 'mx', 720],
    [1, 'mx', 320],
    [0, 'torx', 10],
    [1, 'torx', 40],
    [0, 'tory', 10],
    [1, 'tory', 40],
    [0, 'cumtorx', 50],
    [0, 'cumtory', 50],
  ])
    c('Two-storey hand ' + i + ' ' + key, v, hand[i][key]);
  for (let r of [j, B]) {
    c('Global equilibrium Fx', r.bx, sum(r.out.map(a => a.fx)), 1e-8);
    c('Global equilibrium Fy', r.by, sum(r.out.map(a => a.fy)), 1e-8);
    c('Base OTM from forces', sum(r.out.map(a => a.fx * a.z)), r.out[0].mx, 1e-7);
  }
  let cases = directionCases();
  c('100/30 number of signed cases', 8, cases.length);
  c('100/30 distinct cases', 8, new Set(cases.map(String)).size);
  c('100/30 scalar max for Ex=100 Ey=-50', 115, Math.max(...cases.map(([x, y]) => 100 * x - 50 * y)));
  c('100/30 scalar min', -115, Math.min(...cases.map(([x, y]) => 100 * x - 50 * y)));
  for (let [z, r, amp] of [
    [0, 0, 1],
    [0.5, 0, 1.75],
    [1, 0, 2.5],
    [0, 1, 2.5],
    [0.5, 1, 4],
    [1, 1, 5.5],
    [1, 2, 2.5],
    [0, 10, 1],
  ]) {
    let A = (0.175 * 3.2) / 9.81;
    let res = solveComp(20, z, 1, r, 1, 1, A, 1.5, 2);
    c('Component amp z/H=' + z + ' ratio=' + r, amp, res.x.amp);
    c('Component force z/H=' + z + ' ratio=' + r, amp * A * 15, res.x.f);
  }
  c('Component directional Tx≠Ty', 0.25, solveComp(1, 1, 1, 2, 1, 2, 0.1, 1, 1).x.f);
  c('Component directional Y resonance', 0.55, solveComp(1, 1, 1, 2, 1, 2, 0.1, 1, 1).y.f);
  c('Component resonance envelope independent of Ta', 0.55, solveComp(1, 1, 1, 99, 1, 2, 0.1, 1, 1, 'res').env);
  c('Component rigid independent of Ta', 0.25, solveComp(1, 1, 1, 99, 1, 2, 0.1, 1, 1, 'rigid').env);
  for (let [ground, [S, tb, tc, td]] of Object.entries(SG)) {
    for (let gi of [1, 1.4]) {
      let a = (0.175 * gi * S) / 9.81;
      let f = solveComp(10, 20, 40, 1, 1, 1, a, 1, 1);
      c('Component SG ' + ground + ' gamma=' + gi + ' mid-height resonance', (10 * 4 * 0.175 * gi * S) / 9.81, f.x.f);
    }
  }
  c('Eligibility SG direct spectrum at 2s', 0, +lateralEligible({ ...b, sgMethod: 'na', tx: 2, ty: 1 }, true, true));
  return out.filter(r => (mode === 'comp' ? COMPONENT.test(r.name) : !COMPONENT.test(r.name)));
}
