// Wires the form to the math and draws the result card.
import { parseNumber, validateInputs, recommend, compareCurrent } from './calc.js';
import { formatNumber, formatRanges, fill } from './format.js';

const COPY = {
  heading: 'Rekommenderad Mpl',
  packs: 'Beställer {n} förp ({st} st)',
  before: 'Kvar när leveransen kommer: {x}',
  after: 'Efter leverans: {y} av {H}',
  range: 'Fungerar: Mpl {ranges}',
  days: 'Mpl räcker ca {d} {unit}',
  minSales: 'Mpl behöver vara minst {n} för att räcka en dags försäljning.',
  minFaces: 'Mpl behöver vara minst {n}, en per face.',
  impossible: 'Ingen Mpl undviker överlager med de här siffrorna.',
  fixShelf: 'Det skulle fungera med hyllstorlek {H}.',
  fixPack: 'Det skulle fungera med förp.st {P}.',
  errWhole: '{label} ska vara ett helt tal, 1 eller mer.',
  errNumber: '{label} ska vara ett tal, t.ex. {ex}.',
  cmp: {
    ok: 'Nuvarande Mpl {m} fungerar.',
    over: 'Nuvarande Mpl {m} → {x} st hamnar ovanför hyllan.',
    low: 'Nuvarande Mpl {m} → alla faces har inte varor när leveransen kommer.',
    sales: 'Nuvarande Mpl {m} → räcker inte en dags försäljning.',
    invalid: 'Mpl måste vara mindre än hyllstorlek.',
  },
};

const FIELD_IDS = ['snittPerDag', 'forpSt', 'hyllstorlek', 'faces'];
const LABELS = {
  snittPerDag: 'Snitt/dag', forpSt: 'Förp.St', hyllstorlek: 'Hyllstorlek', faces: 'Faces',
};
const errorText = (key) => (key === 'snittPerDag'
  ? fill(COPY.errNumber, { label: LABELS[key], ex: '1,8' })
  : fill(COPY.errWhole, { label: LABELS[key] }));
const $ = (id) => document.getElementById(id);
const el = Object.fromEntries(
  [...FIELD_IDS, 'djup', 'nuvarandeMpl', 'useFacesDepth', 'depthBox', 'facesEcho',
    'recEmpty', 'recBody', 'recHeading', 'recMpl', 'recLines', 'recRange', 'recWarning',
    'recCompare', 'segStock', 'segDelivery', 'shelfEdge', 'form'].map((id) => [id, $(id)]),
);

function syncShelfSize() {
  const on = el.useFacesDepth.checked;
  el.depthBox.hidden = !on;
  el.hyllstorlek.readOnly = on;
  el.hyllstorlek.classList.toggle('is-computed', on);
  if (!on) return;
  const faces = parseNumber(el.faces.value);
  const djup = parseNumber(el.djup.value);
  el.facesEcho.textContent = faces ?? 'faces';
  const ok = Number.isInteger(faces) && Number.isInteger(djup) && faces >= 1 && djup >= 1;
  el.hyllstorlek.value = ok ? String(faces * djup) : '';
}

function line(text, kind) {
  const li = document.createElement('li');
  li.className = `line line--${kind}`;
  li.textContent = text;
  return li;
}

function drawShelf(inputs, e) {
  const H = inputs.hyllstorlek;
  const delivery = e.packs * inputs.forpSt;
  const stock = e.mpl;
  const span = Math.max(H, stock + delivery);
  const pct = (n) => `${(n / span) * 100}%`;
  el.segStock.style.width = pct(stock);
  el.segDelivery.style.width = pct(delivery);
  el.shelfEdge.style.left = pct(H);
  // one tick per item, when there are few enough to see
  const track = el.segStock.parentElement;
  track.style.setProperty('--unit', span <= 60 ? `calc(100% / ${span})` : '0px');
}

function showWarning(text, tone, extra = []) {
  el.recWarning.hidden = !text;
  el.recWarning.dataset.tone = tone ?? '';
  const head = document.createElement('strong');
  head.textContent = text ?? '';
  const rest = extra.map((t) => {
    const span = document.createElement('span');
    span.className = 'result__fix';
    span.textContent = t;
    return span;
  });
  el.recWarning.replaceChildren(head, ...rest);
}

function render() {
  syncShelfSize();
  const raw = Object.fromEntries(FIELD_IDS.map((id) => [id, el[id].value]));
  const v = validateInputs(raw);

  for (const id of FIELD_IDS) {
    el[id].toggleAttribute('aria-invalid', !v.ok && v.errors.includes(id));
  }
  el.recCompare.hidden = true;

  if (!v.ok) {
    el.recBody.hidden = true;
    el.recEmpty.hidden = v.errors.length > 0;
    const msgs = v.errors.map(errorText);
    showWarning(msgs[0] ?? null, 'error', msgs.slice(1));
    return;
  }

  const { inputs } = v;
  const r = recommend(inputs);
  el.recEmpty.hidden = true;

  if (r.status === 'impossible') {
    el.recBody.hidden = true;
    const fixes = [
      r.fix.hyllstorlek && fill(COPY.fixShelf, { H: r.fix.hyllstorlek }),
      r.fix.forpSt && fill(COPY.fixPack, { P: r.fix.forpSt }),
    ].filter(Boolean);
    const why = fill(r.minReason === 'sales' ? COPY.minSales : COPY.minFaces, { n: r.minMpl });
    showWarning(COPY.impossible, 'over', [why, ...fixes]);
  } else {
    const e = r.recommended;
    el.recBody.hidden = false;
    el.recHeading.textContent = COPY.heading;
    el.recMpl.textContent = String(e.mpl);
    const lines = [
      line(fill(COPY.before, { x: e.mpl }), 'stock'),
      line(fill(COPY.packs, { n: e.packs, st: e.packs * inputs.forpSt }), 'delivery'),
      line(fill(COPY.after, { y: formatNumber(e.after), H: inputs.hyllstorlek }), 'edge'),
    ];
    if (inputs.snittPerDag > 0) {
      const d = formatNumber(e.mpl / inputs.snittPerDag);
      lines.push(line(fill(COPY.days, { d, unit: d === '1' ? 'dag' : 'dagar' }), 'days'));
    }
    el.recLines.replaceChildren(...lines);
    el.recRange.textContent = r.working.length > 1
      ? fill(COPY.range, { ranges: formatRanges(r.working) }) : '';
    el.recRange.hidden = r.working.length <= 1;
    drawShelf(inputs, e);
    showWarning(null);
  }

  const current = parseNumber(el.nuvarandeMpl.value);
  if (current !== null) {
    const c = compareCurrent(inputs, current);
    el.recCompare.hidden = false;
    el.recCompare.dataset.verdict = c.verdict;
    el.recCompare.textContent = fill(COPY.cmp[c.verdict], {
      m: current, x: c.overBy,
    });
  }
}

el.form.addEventListener('input', render);
el.form.addEventListener('submit', (ev) => ev.preventDefault());
render();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* offline support is a bonus */ });
}
