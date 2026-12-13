// mSeismicForces page controller: building (LFRS) and component (non-LFRS) modes, verification view,
// exports and the platform design adapter.
import { convertLatexToMarkup } from 'mathlive';
import 'mathlive/fonts.css';
import 'mathlive/static.css';
import { registerPage } from '../../../apps/tool-page.mjs';
import { toolStatusBadge } from '../../../apps/tool-status.mjs';
import toolManifest from '../tool.json' with { type: 'json' };
import { analyse } from './analyse.mjs';
import { defaultState, exampleState, makeStory, makeComp, sampleStories, sampleComponents } from './examples.mjs';
import { migrate } from './state.mjs';
import { FIELD_IDS, readVals, writeVals, presetChange } from './form.mjs';
import { storyTable, componentTable, applyEdit, STORY_HINT, COMP_HINT } from './schedule.mjs';
import { alertsHtml, kpisHtml, outputHtml, chartsHtml, statusText, OUT_NOTE } from './view.mjs';
import { elevationSvg } from './charts.mjs';
import { detailHtml } from './detail.mjs';
import { verificationHtml } from './verify-view.mjs';
import { resultsCsv, calculationTex } from './export.mjs';
import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import '@fontsource/roboto/700.css';
import './style.css';

const byId = id => document.getElementById(id);
const badge = toolStatusBadge(toolManifest);
if (badge) document.querySelector('.titlebar h1').append(' ', badge);

let state = defaultState();
let view = 'calc';
let last = null;
let axis = 'X';
let notesOpen = false;
const openSteps = new Map();

const rows = () => state.mode === 'story' ? state.stories : state.components;

function typeset(root) {
  for (const el of root.querySelectorAll('.latex-line:not([data-rendered])')) {
    if (el.closest('details:not([open])')) continue;
    try { el.innerHTML = convertLatexToMarkup(el.dataset.tex, { defaultMode: 'math' }); } catch { /* keep the plain-text fallback */ }
    el.dataset.rendered = 'true';
  }
}

function drawSchedule() {
  const story = state.mode === 'story';
  byId('inputTitle').textContent = story ? 'Storey schedule' : 'Component schedule';
  byId('inputHint').textContent = story ? STORY_HINT : COMP_HINT;
  byId('inputTable').innerHTML = story ? storyTable(state.stories, state.vals.weightMode === 'direct')
    : componentTable(state.components, state.vals.periodMode === 'manual');
}

function render() {
  const story = state.mode === 'story';
  byId('modeLabel').textContent = story ? 'LFRS' : 'Non-LFRS';
  byId('basisLine').textContent = story ? 'Equivalent lateral force method · EN 1998-1 §4.3.3.2 · Singapore BC3:2013'
    : 'Non-structural elements · EN 1998-1 §4.3.5 · Singapore BC3:2013 ground parameters';
  byId('resultTitle').textContent = story ? 'Equivalent lateral forces' : 'Component horizontal seismic forces';
  byId('outTitle').textContent = story ? 'Storey force schedule' : 'Component force schedule';
  byId('codeBadge').textContent = state.vals.profile === 'sg' ? 'SG · BC3:2013' : 'EN 1998-1 · custom';
  last = analyse(state);
  const ok = !last.errors.length;
  byId('alerts').innerHTML = alertsHtml(last, notesOpen);
  byId('kpis').innerHTML = ok ? kpisHtml(last) : '';
  byId('charts').innerHTML = ok ? chartsHtml(last) : '';
  byId('outputTable').innerHTML = ok ? outputHtml(last) : '';
  byId('outNote').textContent = ok ? OUT_NOTE[last.kind] : '';
  byId('elevation').innerHTML = elevationSvg(ok ? last : null, axis);
  byId('formulas').innerHTML = ok ? detailHtml(last, openSteps) : '';
  typeset(byId('formulas'));
  const status = view === 'verify' ? { text: 'Verification view', bad: false } : statusText(last);
  byId('liveStatus').textContent = status.text;
  byId('liveStatus').classList.toggle('invalid', status.bad);
  document.querySelectorAll('[data-result-action]').forEach(b => { b.disabled = view === 'verify' || !ok; });
}

function showView() {
  const verify = view === 'verify';
  for (const [id, key] of [['tabStory', 'story'], ['tabComp', 'comp'], ['tabVerify', 'verify']]) {
    const active = verify ? key === 'verify' : key === state.mode;
    byId(id).classList.toggle('active', active);
    byId(id).setAttribute('aria-current', active ? 'page' : 'false');
  }
  byId('calc').classList.toggle('hidden', verify);
  byId('verify').classList.toggle('hidden', !verify);
  byId('quick').classList.toggle('hidden', verify);
  byId('storyOptions').classList.toggle('hidden', state.mode !== 'story');
  byId('compOptions').classList.toggle('hidden', state.mode !== 'comp');
}

function apply(next) {
  state = next;
  openSteps.clear();
  writeVals(state.vals);
  showView();
  drawSchedule();
  render();
}

function download(name, data, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([data], { type }));
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const fileBase = () => (state.vals.project || 'mSeismicForces').replace(/[^\p{L}\p{N} ._-]+/gu, '').trim() || 'mSeismicForces';

byId('design-inputs').addEventListener('input', event => {
  const id = event.target.id;
  if (!FIELD_IDS.includes(id)) return;
  state.vals = presetChange(id, readVals());
  if (['profile', 'ground', 'class'].includes(id)) writeVals(state.vals);
  if (['weightMode', 'periodMode'].includes(id)) drawSchedule();
  render();
});
byId('inputTable').addEventListener('input', event => {
  const el = event.target, row = rows()[Number(el.dataset.row)];
  if (!row || !el.dataset.key) return;
  if (applyEdit(row, el)) drawSchedule();
  render();
});
byId('alerts').addEventListener('toggle', event => { if (event.target.matches('.design-notes')) notesOpen = event.target.open; }, true);
byId('formulas').addEventListener('toggle', event => {
  if (!event.target.matches('details.calc-step')) return;
  openSteps.set(event.target.dataset.step, event.target.open);
  if (event.target.open) typeset(event.target);
}, true);
for (const [id, open] of [['expandSteps', true], ['collapseSteps', false]]) {
  byId(id).addEventListener('click', () => byId('formulas').querySelectorAll('details.calc-step').forEach(d => {
    d.open = open;
    openSteps.set(d.dataset.step, open);
  }));
}
document.querySelector('.direction-toggle').addEventListener('click', event => {
  const button = event.target.closest('[data-axis]');
  if (!button) return;
  axis = button.dataset.axis;
  document.querySelectorAll('[data-axis]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.axis === axis)));
  byId('elevation').innerHTML = elevationSvg(last?.errors.length ? null : last, axis);
});
document.querySelector('.modebar').addEventListener('click', event => {
  const button = event.target.closest('[data-mode]');
  if (!button) return;
  if (button.dataset.mode === 'verify') view = 'verify';
  else { view = 'calc'; state.mode = button.dataset.mode; drawSchedule(); }
  showView();
  render();
});

let printSteps = null;
window.addEventListener('beforeprint', () => {
  printSteps = [...byId('formulas').querySelectorAll('details')].map(d => [d, d.open]);
  for (const [d] of printSteps) d.open = true;
  const notes = document.querySelector('.design-notes');
  if (notes) { printSteps.push([notes, notes.open]); notes.open = true; }
  typeset(byId('formulas'));
});
window.addEventListener('afterprint', () => { for (const [d, open] of printSteps ?? []) d.open = open; printSteps = null; });

const actions = {
  'add-row': () => {
    if (state.mode === 'story') state.stories.push(makeStory(state.stories.length + 1, (state.stories.at(-1)?.z || 0) + 4));
    else state.components.push(makeComp(state.components.length + 1));
    drawSchedule(); render();
  },
  'remove-row': el => { rows().splice(Number(el.dataset.row), 1); drawSchedule(); render(); },
  'sample-rows': () => {
    state.bcaOnly = false;
    if (state.mode === 'story') { state.stories = sampleStories(); state.vals.hScope = 0; writeVals(state.vals); }
    else state.components = sampleComponents();
    drawSchedule(); render();
  },
  csv: () => { if (last && !last.errors.length) download(fileBase() + '_results.csv', resultsCsv(last), 'text/csv'); },
  tex: () => { if (last && !last.errors.length) download(fileBase() + '_calculation.tex', calculationTex(last, state.vals.project, toolManifest.version)); },
  print: () => window.print(),
  verify: () => { byId('verifyResults').innerHTML = verificationHtml(state.mode); },
  example: el => { view = 'calc'; apply(exampleState(el.dataset.example, state)); },
  import: () => byId('legacy-file').click(),
};
document.addEventListener('click', event => {
  const el = event.target.closest('[data-action]');
  if (el && actions[el.dataset.action]) actions[el.dataset.action](el);
});

byId('legacy-file').addEventListener('change', async event => {
  try {
    const file = event.target.files[0];
    if (file) { view = 'calc'; apply(migrate(JSON.parse(await file.text()))); }
  } catch (error) { alert('Cannot open project: ' + error.message); }
  event.target.value = '';
});

const params = new URLSearchParams(location.search);
apply(defaultState(params.get('mode') === 'comp' ? 'comp' : 'story'));

registerPage(toolManifest.id, {
  snapshot: () => structuredClone(state),
  migrate: inputs => migrate(inputs),
  restore: inputs => { view = 'calc'; apply(migrate(inputs)); },
  reset: () => { view = 'calc'; apply(defaultState(state.mode)); },
  openNativeReport: () => { if (!last || last.errors.length) throw new Error('Correct the inputs before printing.'); window.print(); },
});
