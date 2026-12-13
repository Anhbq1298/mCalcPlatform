// Public worked examples reproduced by the engine. Used by the Verification tab and by the test suite.
import { calculate } from './calculate.mjs';
import { annexD } from './annex-d.mjs';
import { defaults } from './inputs.mjs';

export const BENCHMARK_INPUTS = [
  { B: 2.4, L: 2.4, h: 500, cx: 350, cy: 350, cover: 50, fck: 30, fyk: 500, px: 16, py: 16, sx: 250, sy: 250, gcw: 0,
    qRd: 0, qallow: 200, Nu: 1567.5, Ns: 1105, Mxu: 0, Myu: 0, Hxu: 0, Hyu: 0, Mxs: 0, Mys: 0, Hxs: 0, Hys: 0 },
  { B: 3.1, L: 3.1, h: 650, cx: 450, cy: 450, cover: 50, fck: 25, fyk: 450, acc: 1, px: 16, py: 16, sx: 200, sy: 200,
    gcw: 24, qRd: 0, qallow: 200, mu: 0.5, surcharge: 18 * 0.5 * (3.1 * 3.1 - 0.45 * 0.45) / (3.1 * 3.1),
    Nu: 1912.5, Ns: 1370, Mxu: 0, Myu: 99, Hxu: 38.25, Hyu: 0, Mxs: 0, Mys: 70, Hxs: 27, Hys: 0 },
];

export const benchmarkCase = i => ({ ...defaults(), ...BENCHMARK_INPUTS[i] });

function row(name, reference, actual, unit, tol = 0.02, note = '') {
  const error = (actual - reference) / Math.abs(reference);
  return { name, reference, actual, unit, tol, error, note, pass: Math.abs(error) <= tol };
}

export function benchmarkResults() {
  const a = calculate(benchmarkCase(0)), b = calculate(benchmarkCase(1));
  const p2 = a.punch.at(-1), m = a.directions[0].M * a.L, vd = (a.directions[0].V + a.directions[1].V) / 2;
  const k = Math.min(2, 1 + Math.sqrt(200 / a.d)), rho = a.asx / (1000 * a.d);
  const vc = Math.max(0.18 / a.p.gc * k * (100 * rho * a.p.fck) ** (1 / 3), 0.035 * k ** 1.5 * Math.sqrt(a.p.fck));
  return [
    {
      title: '01 / MPA The Concrete Centre — concentric EC2 pad',
      url: 'https://www.concretecentre.com/TCC/media/TCCMediaLibrary/Presentations/Lecture-10-Foundations-jb-23-Nov-16.pdf',
      desc: 'Lecture 10, slides 13–15. Reproduces the example’s omission of footing weight and its mean-depth convention for comparison only; live design checks use distinct X and Y depths. No ULS ground resistance was provided. The live Y-layer bending UR is 1.010 (nominal H16@250, dY = 426 mm, 0.95d cap), although the source mean-depth comparison passes; the source also lists 10 bars rather than the nominal per-metre area.',
      rows: [
        row('ULS column action', 1567.5, a.p.Nu, 'kN'),
        row('Net ULS pressure', 272, a.U.max - a.wu, 'kPa'),
        row('Column-face moment, full width', 343, m, 'kNm'),
        row('Mean effective depth', 434, a.d, 'mm'),
        row('Flexural steel at source lever arm (mean d)', 1914, m * 1e6 / (a.fyd * 0.95 * a.d), 'mm²', 0.02, 'Source uses z = 0.95d; not the governing direction-specific output.'),
        row('One-way shear at mean d', 161, vd, 'kN/m', 0.02, 'Average of X/Y shear forces; uniform pressure makes this exact.'),
        row('One-way shear stress at mean d', 0.37, vd / a.d, 'MPa'),
        row('Concrete shear resistance at mean d', 0.42, vc, 'MPa'),
        row('2d perimeter', 6854, p2.u * 1000, 'mm'),
        row('2d reduced punching force', 560, p2.V, 'kN'),
        row('2d punching stress', 0.188, p2.v, 'MPa'),
      ],
    },
    {
      title: '02 / STATIX — eccentric EC2 pad, Part B',
      url: 'https://statix.engineering/calculators/examples/pad-footing-example-1.html',
      desc: 'B1–B8. Backfill is represented by its equivalent uniform surface weight. Compares gross bearing, net pressure and X-strip structural demands. The default Y strip uses the peak transverse edge instead of the source average; select the full-width average strip to compare. Eccentric punching uses the W-based moment increment.',
      rows: [
        row('ULS column force', 1912.5, b.p.Nu, 'kN'),
        row('SLS total vertical force', 1604.6, b.S.N, 'kN'),
        row('SLS base moment', 87.55, b.S.My, 'kNm'),
        row('SLS maximum pressure', 184.6, b.S.max, 'kPa'),
        row('SLS minimum pressure', 149.3, b.S.min, 'kPa'),
        row('ULS base moment', 123.86, b.U.My, 'kNm'),
        row('ULS maximum net pressure', 224, b.U.max - b.wu, 'kPa'),
        row('X bending moment', 190.4, b.directions[0].M, 'kNm/m'),
        row('X minimum steel', 877, b.directions[0].amin, 'mm²/m'),
        row('X one-way shear', 159.8, b.directions[0].V, 'kN/m'),
        row('X one-way shear resistance', 0.348, b.directions[0].vr, 'MPa'),
        row('Y bending — different strip convention', 174.7, b.directions[1].M, 'kNm/m', 0.02, 'Expected conservative difference; source average pressure vs peak transverse strip.'),
      ],
    },
  ];
}

// JRC EUR 26227 EN, Table A.3.1, φ′k = 38°: published Nq and Nγ for DA1 C1 (γφ = 1) and C2 (γφ = 1.25).
export const JRC_FACTORS = { url: 'https://publications.jrc.ec.europa.eu/repository/handle/JRC85029',
  rows: [['DA1 C1', 1, 48.87, 74.8], ['DA1 C2', 1.25, 23.17, 27.72]] };

export function jrcFactors() {
  return JRC_FACTORS.rows.map(([name, gPhi, Nq, Ng]) => {
    const a = annexD({ ...defaults(), groundMode: 1, phiK: 38, gPhi }, 1.5, 21.4, 5000, 0, 0);
    return { name, Nq, Ng, NqActual: a.Nq, NgActual: a.Ng };
  });
}
