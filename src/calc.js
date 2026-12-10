// The Mpl math. Pure functions, no DOM.
//
// When stock drops to the Mpl, the auto order fills the gap up to Hyllstorlek,
// rounded UP to whole packs. While waiting for the delivery (Leveransdagar),
// about Snitt/dag × Leveransdagar is sold.

export const EPS = 1e-9;

const FIELDS = ['snittPerDag', 'leveransdagar', 'forpSt', 'hyllstorlek', 'faces'];
const WHOLE = new Set(['forpSt', 'hyllstorlek', 'faces']);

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
    // empty, or a number still being typed ("1,") → not filled in yet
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

/** What happens to the shelf with a given Mpl. */
export function evaluateMpl(inputs, mpl) {
  const { snittPerDag, leveransdagar, forpSt, hyllstorlek, faces } = inputs;
  const sold = snittPerDag * leveransdagar;
  const packs = Math.ceil((hyllstorlek - mpl) / forpSt);
  const before = mpl - sold;
  // expected after the delivery; a shelf that ran empty counts as 0, not negative
  const after = Math.max(0, before) + packs * forpSt;
  // the overstock check assumes nothing sells while waiting: a slow week must not overfill
  const worstAfter = mpl + packs * forpSt;
  return {
    mpl,
    packs,
    sold,
    before,
    after,
    worstAfter,
    fits: worstAfter <= hyllstorlek + EPS,
    onePerFace: before >= faces - EPS,
  };
}

function scan(inputs) {
  const all = [];
  for (let m = 0; m < inputs.hyllstorlek; m++) all.push(evaluateMpl(inputs, m));
  return all;
}

function isOk(inputs) {
  return scan(inputs).some((e) => e.fits && e.onePerFace);
}

/**
 * ok: lowest Mpl that fits and leaves one per face (plus every Mpl that does);
 * low: none leaves one per face, so the highest Mpl that fits, with a warning;
 * impossible: nothing fits, so what shelf size or pack size would work.
 */
export function recommend(inputs) {
  const all = scan(inputs);
  const good = all.filter((e) => e.fits && e.onePerFace);
  if (good.length) {
    return { status: 'ok', recommended: good[0], working: good.map((e) => e.mpl) };
  }
  const fitting = all.filter((e) => e.fits);
  if (fitting.length) {
    return { status: 'low', recommended: fitting[fitting.length - 1], working: [] };
  }
  const { hyllstorlek: H, forpSt: P } = inputs;
  let fixShelf = null;
  for (let h = H + 1; h <= H + 2 * P; h++) {
    if (isOk({ ...inputs, hyllstorlek: h })) { fixShelf = h; break; }
  }
  let fixPack = null;
  for (let p = P - 1; p >= 1; p--) {
    if (isOk({ ...inputs, forpSt: p })) { fixPack = p; break; }
  }
  return { status: 'impossible', fix: { hyllstorlek: fixShelf, forpSt: fixPack } };
}

/** Verdict on the Mpl the product has today. */
export function compareCurrent(inputs, currentMpl) {
  if (!Number.isInteger(currentMpl) || currentMpl < 0 || currentMpl >= inputs.hyllstorlek) {
    return { verdict: 'invalid', evaluation: null, overBy: 0 };
  }
  const e = evaluateMpl(inputs, currentMpl);
  if (!e.fits) return { verdict: 'over', evaluation: e, overBy: e.worstAfter - inputs.hyllstorlek };
  if (e.before <= EPS) return { verdict: 'empty', evaluation: e, overBy: 0 };
  if (!e.onePerFace) return { verdict: 'low', evaluation: e, overBy: 0 };
  return { verdict: 'ok', evaluation: e, overBy: 0 };
}
