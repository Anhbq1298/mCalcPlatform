// mPadFooting page controller: form ↔ design record, live calculation, batch cases and the platform adapter.
import { registerPage } from '../../../apps/tool-page.mjs';
import { toolStatusBadge } from '../../../apps/tool-status.mjs';
import toolManifest from '../tool.json' with { type: 'json' };
import { calculate, designStatus } from './calculate.mjs';
import { ACTION_KEYS, da1Cases, defaults } from './inputs.mjs';
import { buildForm, readValues, writeValues, readDa1, writeDa1 } from './form.mjs';
import { emptyState, migrate } from './state.mjs';
import { metricsHtml, errorMetricHtml, warningsHtml, summaryHtml, punchingHtml, detailsHtml } from './results.mjs';
import { pressureBlock } from './pressure-svg.mjs';
import { batchHtml, buildReport } from './report.mjs';
import { verificationHtml } from './verification-view.mjs';
import { benchmarkCase } from './benchmarks.mjs';
import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import '@fontsource/roboto/700.css';
import './style.css';

const byId = id => document.getElementById(id);
const KEYS = Object.keys(defaults());
const badge = toolStatusBadge(toolManifest);
if (badge) document.querySelector('.pad-header h1').after(badge);

let savedCases = [];
let lastResult = null;
let timer;
let serial = 0;

buildForm(byId('inputs'));
byId('verification').innerHTML = verificationHtml();

const caseName = () => byId('caseName').value.trim() || 'Current case';
const values = () => readValues(KEYS);
const currentActions = () => { const v = values(); return Object.fromEntries(ACTION_KEYS.map(k => [k, v[k]])); };

function snapshot() {
  return { values: values(), cases: structuredClone(savedCases), caseName: byId('caseName').value, footingId: byId('footingId').value,
    projectName: byId('projectName').value, da1: readDa1() };
}

function apply(state) {
  writeValues(state.values);
  writeDa1(state.da1);
  savedCases = structuredClone(state.cases);
  byId('caseName').value = state.caseName;
  byId('footingId').value = state.footingId;
  byId('projectName').value = state.projectName;
  run();
}

function batchResults() {
  const p = values();
  return [{ name: caseName(), actions: currentActions(), active: true }, ...savedCases].map((c, index) => {
    try { return { ...c, index, r: calculate({ ...p, ...c.actions }) }; }
    catch (error) { return { ...c, index, error: error.message }; }
  });
}

function run() {
  const status = byId('calculation-status');
  lastResult = null;
  try {
    const r = calculate(values());
    lastResult = r;
    const uid = 'ui' + ++serial;
    byId('metrics').innerHTML = metricsHtml(r);
    byId('warnings').innerHTML = warningsHtml(r);
    byId('summary').innerHTML = summaryHtml(r);
    byId('punch').innerHTML = punchingHtml(r);
    byId('details').innerHTML = detailsHtml(r);
    byId('plan').innerHTML = pressureBlock(r, r.U, 'ULS', uid + 'u');
    byId('section').innerHTML = pressureBlock(r, r.S, 'SLS', uid + 's');
    const results = batchResults();
    byId('batch').innerHTML = batchHtml(results);
    byId('printSheet').innerHTML = buildReport(r, results, { caseName: caseName(), projectName: byId('projectName').value,
      footingId: byId('footingId').value, version: toolManifest.version });
    status.textContent = `${designStatus(r)} · max UR ${Number.isFinite(r.ur) ? r.ur.toFixed(2) : '∞'}`;
    status.className = r.ur > 1 + 1e-8 ? 'bad' : '';
  } catch (error) {
    byId('metrics').innerHTML = errorMetricHtml(error.message);
    for (const id of ['summary', 'punch', 'details', 'plan', 'section', 'warnings', 'batch']) byId(id).innerHTML = '';
    byId('printSheet').innerHTML = '<p class="bad">Invalid inputs. Report unavailable.</p>';
    status.textContent = 'Invalid input';
    status.className = 'bad';
  }
  byId('printBtn').disabled = !lastResult;
}

const schedule = () => { clearTimeout(timer); timer = setTimeout(run, 120); };
byId('inputs').addEventListener('input', event => { if (!event.target.closest('.da1')) schedule(); });
byId('inputs').addEventListener('change', event => { if (event.target.tagName === 'SELECT') run(); });
for (const id of ['projectName', 'footingId', 'caseName']) byId(id).addEventListener('input', schedule);

byId('tabs').addEventListener('click', event => {
  const tab = event.target.closest('[data-tab]');
  if (!tab) return;
  document.querySelectorAll('.tabs button, .tab').forEach(x => x.classList.remove('active'));
  tab.classList.add('active');
  byId(tab.dataset.tab).classList.add('active');
});

const actions = {
  benchmark: el => { writeValues(benchmarkCase(Number(el.dataset.index))); run(); },
  'centre-load': () => { byId('lx').value = byId('ox').value; byId('ly').value = byId('oy').value; run(); },
  import: () => byId('legacy-file').click(),
  print: () => { run(); if (lastResult) window.print(); },
  'add-case': () => {
    calculate(values());
    savedCases.push({ name: caseName(), actions: currentActions() });
    byId('caseName').value = 'LC ' + (savedCases.length + 1);
    run();
  },
  'load-case': el => {
    const i = Number(el.dataset.index), c = savedCases[i];
    if (!c) return;
    try { calculate(values()); } catch (error) { throw new Error('Correct current inputs before switching cases: ' + error.message); }
    savedCases[i] = { name: caseName(), actions: currentActions() };
    writeValues(c.actions);
    byId('caseName').value = c.name;
    run();
  },
  'remove-case': el => { savedCases.splice(Number(el.dataset.index), 1); run(); },
  da1: () => {
    const base = values(), seq = savedCases.length + 1;
    const generated = da1Cases(base, readDa1()).map((actions, i) => {
      calculate({ ...base, ...actions });
      return { name: `DA1 C${i + 1} · ${seq}`, actions };
    });
    savedCases.push(...generated);
    run();
  },
};
document.addEventListener('click', event => {
  const el = event.target.closest('[data-action]');
  if (!el || !actions[el.dataset.action]) return;
  try { actions[el.dataset.action](el); } catch (error) { alert(error.message); }
});

byId('legacy-file').addEventListener('change', async event => {
  try {
    const file = event.target.files[0];
    if (file) apply(migrate(JSON.parse(await file.text())));
  } catch (error) { alert('Cannot open project: ' + error.message); }
  event.target.value = '';
});

apply(emptyState());

registerPage(toolManifest.id, {
  snapshot,
  migrate: inputs => migrate(inputs),
  restore: inputs => apply(migrate(inputs)),
  reset: () => apply(emptyState()),
  openNativeReport: () => { run(); if (lastResult) window.print(); else throw new Error('Correct the inputs before printing.'); },
});
