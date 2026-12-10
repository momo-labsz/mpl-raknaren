// The Mpl math. Pure functions, no DOM.
//
// Mpl = minimum presentation lager. The store system orders in time, so the
// delivery arrives while the Mpl is still on the shelf. It orders the gap,
// Hyllstorlek − Mpl, rounded UP to whole packs. So:
//   after the delivery = Mpl + packs × Förp.St, and it must fit on the shelf;
//   the Mpl must keep at least one item on every face;
//   the Mpl must cover at least one day's sales (Snitt/dag).

const FIELDS = ['snittPerDag', 'forpSt', 'hyllstorlek', 'faces'];
const WHOLE = new Set(['forpSt', 'hyllstorlek', 'faces']);
const EPS = 1e-9;

/** "1,8" / " 1.8 " → 1.8; empty, junk or negative → null. */
export function parseNumber(text) {
  const s = String(text ?? '').trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
}

/** Raw field strings → numbers, or lists of missing / bad field keys. */
export function validateInputs(raw) {
  const missing = [];
  const errors = [];
  const inputs = {};
  for (const key of FIELDS) {
    const text = String(raw[key] ?? '').trim();
    // empty, or a number still being typed ("8,") → not filled in yet
    if (text === '' || /^\d+[.,]$/.test(text)) { missing.push(key); continue; }
    const n = parseNumber(text);
    if (n === null || (WHOLE.has(key) && (!Number.isInteger(n) || n < 1))) {
      errors.push(key);
      continue;
    }
    inputs[key] = n;
  }
  if (missing.length || errors.length) return { ok: false, missing, errors };
  return { ok: true, inputs };
}

/** The lowest Mpl allowed, and what sets it: one per face, or one day's sales. */
export function minimumMpl(inputs) {
  const daySales = Math.max(0, Math.ceil(inputs.snittPerDag - EPS));
  return daySales > inputs.faces
    ? { min: daySales, reason: 'sales' }
    : { min: inputs.faces, reason: 'faces' };
}

/** What happens with a given Mpl. */
export function evaluateMpl(inputs, mpl) {
  const { forpSt, hyllstorlek, faces, snittPerDag } = inputs;
  const packs = Math.ceil((hyllstorlek - mpl) / forpSt);
  const after = mpl + packs * forpSt;
  return {
    mpl,
    packs,
    after,
    fits: after <= hyllstorlek,
    onePerFace: mpl >= faces,
    coversDay: mpl >= snittPerDag - EPS,
  };
}

/**
 * An Mpl fits exactly when the gap up to the shelf is whole packs: Mpl = Hyllstorlek − k × Förp.St.
 * ok: the lowest such Mpl at or above the minimum, plus all the others that work;
 * impossible: none is, so what shelf size or pack size would work.
 */
export function recommend(inputs) {
  const { forpSt: P, hyllstorlek: H } = inputs;
  const { min, reason } = minimumMpl(inputs);
  const kMax = Math.floor((H - min) / P);
  if (kMax < 1) {
    const packFix = H - min;
    return {
      status: 'impossible',
      minMpl: min,
      minReason: reason,
      fix: { hyllstorlek: min + P, forpSt: packFix >= 1 && packFix < P ? packFix : null },
    };
  }
  const lowest = H - kMax * P;
  const working = [];
  for (let m = lowest; m < H; m += P) working.push(m);
  return {
    status: 'ok', minMpl: min, minReason: reason, recommended: evaluateMpl(inputs, lowest), working,
  };
}

/** Verdict on the Mpl the product has today. */
export function compareCurrent(inputs, currentMpl) {
  if (!Number.isInteger(currentMpl) || currentMpl < 0 || currentMpl >= inputs.hyllstorlek) {
    return { verdict: 'invalid', evaluation: null, overBy: 0 };
  }
  const e = evaluateMpl(inputs, currentMpl);
  if (!e.fits) return { verdict: 'over', evaluation: e, overBy: e.after - inputs.hyllstorlek };
  if (!e.onePerFace) return { verdict: 'low', evaluation: e, overBy: 0 };
  if (!e.coversDay) return { verdict: 'sales', evaluation: e, overBy: 0 };
  return { verdict: 'ok', evaluation: e, overBy: 0 };
}
