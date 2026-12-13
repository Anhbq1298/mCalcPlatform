import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate, designStatus } from '../src/calculate.mjs';
import { contact } from '../src/contact.mjs';
import { annexD } from '../src/annex-d.mjs';
import { punchingW } from '../src/punching.mjs';
import { benchmarkResults, benchmarkCase, jrcFactors } from '../src/benchmarks.mjs';
import { defaults, da1Cases, DA1_DEFAULTS } from '../src/inputs.mjs';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} ≠ ${b} ± ${tol}`);
const find = (r, name) => r.rows.find(x => x.name === name);

test('published MPA and STATIX quantities are reproduced within 2 %', () => {
  for (const bench of benchmarkResults()) {
    for (const row of bench.rows) {
      // Rows documented as a different (conservative) convention must not fall below the published value.
      if (row.note.startsWith('Expected conservative')) assert.ok(row.actual >= row.reference, row.name);
      else assert.ok(row.pass, `${bench.title}: ${row.name} ${row.actual} vs ${row.reference}`);
    }
  }
});

test('JRC Annex D bearing factors for φ′k = 38°', () => {
  for (const r of jrcFactors()) {
    // Published to four significant figures.
    near(r.NqActual / r.Nq, 1, 0.005, r.name + ' Nq');
    near(r.NgActual / r.Ng, 1, 0.005, r.name + ' Nγ');
  }
});

test('contact solver: full contact reproduces N/A ± 6M/(BL²)', () => {
  const c = contact(3, 2, 1200, 0, 300);
  near(c.max, 1200 / 6 + 6 * 300 / (2 * 9), 1e-6);
  near(c.min, 1200 / 6 - 6 * 300 / (2 * 9), 1e-6);
  near(c.area, 6, 1e-9);
});

test('contact solver: uniaxial partial contact gives triangular block 3(B/2 − e)', () => {
  const B = 3, L = 2, N = 1000, e = 0.8, c = contact(B, L, N, 0, N * e);
  const len = 3 * (B / 2 - e);
  near(c.area, len * L, 1e-6);
  near(c.max, 2 * N / (len * L), 1e-6);
  const [F, My, Mx] = c.integrate([[-1, -1], [1, -1], [1, 1], [-1, 1]]);
  near(F, N, 1e-6);
  near(My, N * e, 1e-6);
  near(Mx, 0, 1e-6);
});

test('biaxial partial contact satisfies equilibrium', () => {
  const c = contact(2.5, 2.5, 900, 250, 300);
  // integrate() returns [ΣF, ΣF·x, ΣF·y]; ΣF·x balances My and ΣF·y balances Mx.
  const [F, My, Mx] = c.integrate([[-1, -1], [1, -1], [1, 1], [-1, 1]]);
  near(F, 900, 1e-5);
  near(Mx, 250, 1e-5);
  near(My, 300, 1e-5);
  assert.ok(c.area < 2.5 * 2.5);
});

test('EC2 Eq. 6.41 is recovered at a = 2d', () => {
  const c1 = 0.5, c2 = 0.4, d = 0.45;
  near(punchingW(c1, c2, 2 * d), c1 * c1 / 2 + c1 * c2 + 4 * c2 * d + 16 * d * d + 2 * Math.PI * d * c1, 1e-12);
});

test('undrained Annex D vertical capacity without inclination', () => {
  const p = { ...defaults(), groundMode: 2, cuK: 60, gCu: 1.4, qOver: 20 };
  const r = annexD(p, 2, 3, 1000, 0, 0);
  near(r.qrd, (Math.PI + 2) * (60 / 1.4) * (1 + 0.2 * 2 / 3) + 20, 1e-9);
});

test('sliding uses favourable footing weight (γG,inf = 1.0) when gW > 1', () => {
  const p = { ...defaults(), gW: 1.35, surcharge: 10, uplift: 0 };
  const r = calculate(p);
  const dead = 25 * 0.65 + 10;
  near(r.Nslide, p.Nu + dead * p.B * p.L, 1e-9);
  near(find(r, 'ULS sliding (no passive resistance)').rd, p.mu * r.Nslide, 1e-9);
  assert.ok(r.Nslide < r.U.N, 'sliding normal must be below the bearing normal');
  const same = calculate({ ...p, gW: 1 });
  near(same.Nslide, same.U.N, 1e-9);
});

test('load outside the column keeps soil, stability and EQU rows but drops EC2 rows', () => {
  const p = { ...defaults(), lx: 900, otFS: 1.5, equDx: 100, equRx: 200, Es: 30 };
  const r = calculate(p);
  assert.ok(r.outside);
  for (const name of ['SLS overturning X edge', 'EQU X moment equilibrium', 'Elastic settlement (user I)', 'ULS sliding (no passive resistance)']) {
    assert.ok(find(r, name), name);
  }
  assert.ok(!r.rows.some(x => /^(Flexure|Punching|One-way|Detailing)/.test(x.group)));
});

test('default design calculates and reports a status', () => {
  const r = calculate(defaults());
  assert.ok(['PASS', 'REVIEW', 'FAIL'].includes(designStatus(r)));
  assert.ok(Number.isFinite(r.ur));
  assert.ok(r.U.err < 1e-7 && r.S.err < 1e-7);
});

test('invalid inputs throw readable errors', () => {
  assert.throws(() => calculate({ ...defaults(), fck: 60 }), /Supported fck/);
  assert.throws(() => calculate({ ...defaults(), ox: 2000 }), /outside the footing/);
  assert.throws(() => calculate({ ...defaults(), Nu: NaN }), /Fill all/);
});

test('DA1 helper: C2 uses M2 factors and γ = 1.0 on permanent actions', () => {
  const base = { ...defaults(), groundMode: 1 };
  const [c1, c2] = da1Cases(base, DA1_DEFAULTS);
  near(c1.Nu, 1.35 * 750 + 1.5 * 200, 1e-9);
  near(c2.Nu, 750 + 1.3 * 200, 1e-9);
  assert.equal(c2.gPhi, 1.25);
  assert.equal(c2.gU, 1);
  assert.equal(c1.Ns, 950);
  assert.throws(() => da1Cases({ ...base, groundMode: 0 }, DA1_DEFAULTS), /Annex D/);
  for (const c of [c1, c2]) assert.ok(calculate({ ...base, ...c }));
});

test('benchmark inputs are complete design records', () => {
  for (const i of [0, 1]) assert.deepEqual(Object.keys(benchmarkCase(i)).sort(), Object.keys(defaults()).sort());
});
