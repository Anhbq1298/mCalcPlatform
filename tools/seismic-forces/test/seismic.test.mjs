import test from 'node:test';
import assert from 'node:assert/strict';
import { verification } from '../src/verification.mjs';
import { analyse, params } from '../src/analyse.mjs';
import { defaultState, exampleState } from '../src/examples.mjs';
import { spectrum, G } from '../src/spectrum.mjs';
import { migrate } from '../src/state.mjs';

for (const mode of ['story', 'comp']) {
  test(`verification suite (${mode}): every non-source-variance check matches`, () => {
    const rows = verification(mode);
    assert.ok(rows.length > (mode === 'story' ? 200 : 20));
    const failed = rows.filter(r => r.category !== 'Source discrepancy' && !r.pass);
    assert.deepEqual(failed.map(r => r.name), []);
  });
}

test('JRC example state reproduces the published base shears', () => {
  const r = analyse(exampleState('jrc'));
  assert.deepEqual(r.errors, []);
  assert.ok(Math.abs(r.R.bx - 2676) <= 5 && Math.abs(r.R.by - 3621) <= 5);
  assert.ok(r.eligible);
});

test('BCA example is flagged ineligible (T1 = 3.3 s)', () => {
  const r = analyse(exampleState('bca'));
  assert.equal(r.eligible, false);
  assert.ok(r.alerts.some(a => a.tone === 'bad' && /NOT ELIGIBLE/.test(a.text)));
});

test('Hilti component example rounds to the published 0.36 kN', () => {
  const r = analyse(exampleState('hilti'));
  assert.equal(Math.round(r.rows[0].x.f * 100) / 100, 0.36);
});

test('Singapore profile enforces BC3 presets regardless of stale fields', () => {
  const s = defaultState();
  const p = params({ ...s.vals, ag: 9, s: 9, tb: 9, tc: 9, td: 9, beta: 0.9, class: 1.4, ground: 'C' });
  assert.deepEqual([p.ag, p.gi, p.S, p.tb, p.tc, p.td, p.beta], [0.175, 1.4, 1.6, 0.4, 1.1, 10.4, 0.2]);
});

test('EC8 design spectrum branches (Eqs. 3.13–3.16)', () => {
  const p = { profile: 'ec', ag: 0.25 * G, gi: 1, S: 1.2, tb: 0.15, tc: 0.5, td: 2, beta: 0.2 };
  const A = p.ag * p.S;
  assert.ok(Math.abs(spectrum(0, 3, p) - A * 2 / 3) < 1e-12);
  assert.ok(Math.abs(spectrum(0.3, 3, p) - A * 2.5 / 3) < 1e-12);
  assert.ok(Math.abs(spectrum(1, 3, p) - A * 2.5 / 3 * 0.5) < 1e-12);
  assert.ok(Math.abs(spectrum(10, 3, p) - 0.2 * p.ag) < 1e-12);
});

test('invalid storey schedules return errors instead of results', () => {
  const s = defaultState();
  s.stories[3].z = s.stories[2].z;
  const r = analyse(s);
  assert.equal(r.errors.length, 1);
  assert.equal(r.R, undefined);
});

test('legacy LFRS / NonLFRS project files migrate to the combined schema', () => {
  const lfrs = { version: 1, module: 'mSeismicForcesLFRS', mode: 'story', vals: { ...defaultState().vals, profile: 'ec', ground: 'B', class: '1' }, stories: defaultState().stories, components: [] };
  const m = migrate(lfrs);
  assert.equal(m.mode, 'story');
  assert.equal(m.stories.length, 10);
  assert.ok(m.components.length > 0, 'missing component schedule falls back to the sample');
  assert.equal(m.vals.class, 1);
  const non = migrate({ version: 1, module: 'mSeismicForcesNonLFRS', mode: 'comp', vals: lfrs.vals, stories: [], components: [{ name: 'X', type: 0, w: 1, z: 1, ta: 0, ga: 1, qa: 1 }] });
  assert.equal(non.mode, 'comp');
  assert.equal(non.components.length, 1);
  assert.deepEqual(analyse(non).errors, []);
});
