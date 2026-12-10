// Swedish-style display helpers.

/** 4.6 → "4,6", 16 → "16"; anything below zero shows as "0" (empty shelf). */
export function formatNumber(n) {
  const rounded = Math.round(Math.max(0, n) * 10) / 10;
  return String(rounded === 0 ? 0 : rounded).replace('.', ',');
}

/** [10,11,12,15] → "10–12, 15" */
export function formatRanges(nums) {
  const parts = [];
  let i = 0;
  while (i < nums.length) {
    let j = i;
    while (j + 1 < nums.length && nums[j + 1] === nums[j] + 1) j++;
    parts.push(i === j ? String(nums[i]) : `${nums[i]}–${nums[j]}`);
    i = j + 1;
  }
  return parts.join(', ');
}

/** fill('Mpl {m}', {m: 6}) → "Mpl 6" */
export function fill(template, values) {
  return template.replace(/\{([^}]+)\}/g, (whole, key) =>
    (key in values ? String(values[key]) : whole));
}
